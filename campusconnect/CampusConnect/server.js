const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { z } = require('zod');
const swaggerUi = require('swagger-ui-express');

const config = require('./src/config/env');
const permissions = require('./src/config/permissions');
const logger = require('./src/utils/logger');
const ApiError = require('./src/utils/apiError');
const asyncH = require('./src/utils/asyncHandler');
const requestId = require('./src/middleware/requestId');
const errorHandler = require('./src/middleware/error');
const { auth, requireRole, signAccessToken, signRefreshToken } = require('./src/middleware/auth');
const { audit } = require('./src/services/audit');
const notifications = require('./src/services/notifications');
const eventsBus = require('./src/services/eventsBus');
const storage = require('./src/services/storageProvider');
const automation = require('./src/services/automation');
const { run, get, all, init, logActivity } = require('./db');

const app = express();
app.set('trust proxy', 1);
app.use(requestId);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map(s=>s.trim()), credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim(), { source: 'http' }) } }));

const apiLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  // Login/signup are governed by their own (success-aware) auth limiter.
  // Authenticated traffic is already protected by JWT, so neither needs the global counter.
  skip: (req) => req.path.startsWith('/auth/') || !!req.user
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.authRateLimitMax,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many auth attempts, try later' }
});
app.use('/api', apiLimiter);

storage.ensureDir();
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, storage.dir()),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    }
  }),
  limits: { fileSize: config.uploadMaxBytes },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain'
    ];
    if (!allowed.includes(file.mimetype)) return cb(new ApiError(400, 'Unsupported file type'));
    cb(null, true);
  }
});

// Static frontend assets (prefer built dist when available)
const distDir = path.join(config.rootDir, 'dist');
const staticDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : config.rootDir;
app.use(express.static(staticDir));
app.use('/data', express.static(path.join(config.rootDir, 'data')));
app.use('/docs', express.static(path.join(config.rootDir, 'docs')));

// ---- Helpers ----
const collections = {
  students: { table: 'students', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  faculty: { table: 'faculty', json: ['subjects'], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  departments: { table: 'departments', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  courses: { table: 'courses', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  attendance: { table: 'attendance', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','teacher','hod'], update: ['admin','teacher','hod'], delete: ['admin'] } },
  books: { table: 'books', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  internships: { table: 'internships', json: ['skills'], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  applications: { table: 'applications', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','student'], update: ['admin'], delete: ['admin'] } },
  notices: { table: 'notices', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','hod'], update: ['admin','hod'], delete: ['admin'] } },
  events: { table: 'events', json: ['registrations'], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin'], update: ['admin','student'], delete: ['admin'] } },
  teachers: { table: 'teachers', json: ['subjects'], pk: 'id', roles: { read: ['admin','faculty','teacher','hod'], create: ['admin'], update: ['admin','hod'], delete: ['admin'] } },
  student_progress: { table: 'student_progress', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','teacher','hod'], update: ['admin','teacher','hod'], delete: ['admin'] } },
  teacher_assignments: { table: 'teacher_assignments', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod'], create: ['admin','hod'], update: ['admin','hod'], delete: ['admin','hod'] } },
  student_assignments: { table: 'student_assignments', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','teacher','hod'], update: ['admin','teacher','hod'], delete: ['admin','teacher','hod'] } },
  admission_applications: { table: 'admission_applications', json: [], pk: 'id', roles: { read: ['admin'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  teacher_recruitment_applications: { table: 'teacher_recruitment_applications', json: ['subjects'], pk: 'id', roles: { read: ['admin'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  timetable_slots: { table: 'timetable_slots', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','hod','teacher'], update: ['admin','hod','teacher'], delete: ['admin','hod'] } },
  exams: { table: 'exams', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','hod','teacher'], update: ['admin','hod','teacher'], delete: ['admin','hod'] } },
  exam_results: { table: 'exam_results', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','hod','teacher'], update: ['admin','hod','teacher'], delete: ['admin','hod'] } },
  leave_requests: { table: 'leave_requests', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','faculty','teacher','hod','student'], update: ['admin','hod'], delete: ['admin'] } },
  fee_records: { table: 'fee_records', json: [], pk: 'id', roles: { read: ['admin','student'], create: ['admin'], update: ['admin'], delete: ['admin'] } },
  messages: { table: 'messages', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','faculty','teacher','hod','student'], update: ['admin','faculty','teacher','hod','student'], delete: ['admin','faculty','teacher','hod','student'] } },
  document_vault: { table: 'document_vault', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','faculty','teacher','hod','student'], update: ['admin','hod'], delete: ['admin'] } },
  event_rsvps: { table: 'event_rsvps', json: [], pk: 'id', roles: { read: ['admin','faculty','teacher','hod','student'], create: ['admin','faculty','teacher','hod','student'], update: ['admin','faculty','teacher','hod','student'], delete: ['admin','faculty','teacher','hod','student'] } },
};

function parseRow(row, jsonFields = []) {
  if (!row) return row;
  const out = { ...row };
  jsonFields.forEach(f => { try { out[f] = JSON.parse(out[f] || '[]'); } catch { out[f] = []; } });
  if ('important' in out) out.important = !!out.important;
  if ('read' in out) out.read = !!out.read;
  if ('capturedFromCamera' in out) out.capturedFromCamera = !!out.capturedFromCamera;
  return out;
}
function serializeForWrite(name, body) {
  const cfg = collections[name];
  const data = { ...body };
  (cfg?.json || []).forEach(f => { if (f in data) data[f] = JSON.stringify(data[f] || []); });
  if (name === 'notices' && 'important' in data) data.important = data.important ? 1 : 0;
  data.updated_at = new Date().toISOString();
  if (!data.created_at) data.created_at = data.updated_at;
  return data;
}
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }

async function recordStatusHistory(entity, entityId, oldStatus, newStatus, changedBy, note = '') {
  if (oldStatus === newStatus) return;
  await run(`INSERT INTO status_history (entity,entity_id,old_status,new_status,changed_by,note,created_at) VALUES (?,?,?,?,?,?,?)`,
    [entity, entityId, oldStatus || null, newStatus || null, changedBy, note, new Date().toISOString()]);
}

async function staffDepartment(user) {
  if (!user || !user.ref_id) return null;
  const fromFaculty = await get('SELECT department FROM faculty WHERE id = ?', [user.ref_id]);
  if (fromFaculty && fromFaculty.department) return fromFaculty.department;
  const fromTeachers = await get('SELECT department FROM teachers WHERE id = ?', [user.ref_id]);
  return fromTeachers && fromTeachers.department ? fromTeachers.department : null;
}

function userIdentity(user) {
  if (!user) return null;
  return String(user.ref_id || user.username || '');
}

async function userProfile(user) {
  const id = userIdentity(user);
  if (!id) return null;
  const byRole = {
    student: 'SELECT * FROM students WHERE id = ?',
    faculty: 'SELECT * FROM faculty WHERE id = ?',
    teacher: 'SELECT * FROM teachers WHERE id = ?',
    hod: 'SELECT * FROM teachers WHERE id = ?'
  }[user.role];
  return byRole ? await get(byRole, [id]) : null;
}

function deriveGrade(marks, maxMarks = 100) {
  const pct = Number(maxMarks) > 0 ? (Number(marks) / Number(maxMarks)) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}

async function assertStudentAssignmentScope(req, row, action = 'read') {
  const role = req.user.role;
  if (role === 'student' && row.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  if (role === 'teacher' && action !== 'read' && row.teacherId !== req.user.ref_id) throw new ApiError(403, 'You can only change your own assignments');
  if (role === 'hod') {
    const dept = await staffDepartment(req.user);
    if (dept && row.department && row.department !== dept) throw new ApiError(403, 'Outside your department');
  }
}

async function canAccessRecord(user, name, row, action) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const can = (cap) => permissions.can(user, cap);
  const staff = can('view_students') || can('view_assigned_students') || can('view_department_students') || can('view_department_staff');
  const mayMark = can('mark_attendance') || can('manage_department_attendance') || can('manage_attendance');
  const mayManageAssignments = can('manage_assignments');

  if (name === 'students') {
    if (user.role === 'student') return row.id === user.ref_id || action === 'read';
    return staff ? action === 'read' : false;
  }
  if (name === 'student_progress') {
    if (user.role === 'student') return row.studentId === user.ref_id && action === 'read';
    if (mayMark) return ['read','create','update'].includes(action);
    return staff ? action === 'read' : false;
  }
  if (name === 'applications') {
    if (user.role === 'student') return row.studentId === user.ref_id;
    return staff ? action === 'read' : false;
  }
  if (name === 'attendance') {
    if (user.role === 'student') return action === 'read' && row.studentId === user.ref_id;
    if (mayMark) return ['read','create','update'].includes(action);
    return staff ? action === 'read' : false;
  }
  if (name === 'events' && action === 'update' && user.role === 'student') return true; // registration handled specially
  if (name === 'teachers') {
    if (mayManageAssignments) return ['read','update'].includes(action);
    return staff ? action === 'read' : false;
  }
  if (name === 'teacher_assignments') {
    if (mayManageAssignments) return true;
    if (can('view_own_assignments')) return action === 'read' && (!row || row.teacherId === user.ref_id);
    return staff ? action === 'read' : false;
  }
  if (name === 'student_assignments') {
    if (user.role === 'student') return row.studentId === user.ref_id && action === 'read';
    if (user.role === 'teacher') return row.teacherId === user.ref_id && ['read','update','delete'].includes(action);
    if (user.role === 'hod') return ['read','update','delete'].includes(action);
    if (user.role === 'faculty') return action === 'read';
  }
  const identity = userIdentity(user);
  const profile = ['timetable_slots','exams','exam_results','leave_requests','document_vault'].includes(name) ? await userProfile(user) : null;
  const dept = profile && profile.department ? profile.department : await staffDepartment(user);
  const scopeByDept = (value) => !dept || !value || value === dept;

  if (name === 'timetable_slots') {
    if (user.role === 'student') return action === 'read' && scopeByDept(row.department);
    if (user.role === 'teacher') {
      if (action === 'read') return scopeByDept(row.department) || row.teacherId === identity;
      return row.teacherId === identity && ['create','update'].includes(action);
    }
    if (user.role === 'hod') return ['read','create','update','delete'].includes(action) && scopeByDept(row.department);
    if (user.role === 'faculty') return action === 'read' && scopeByDept(row.department);
  }
  if (name === 'exams') {
    if (user.role === 'student') return action === 'read' && row.published === 1 && scopeByDept(row.department);
    if (user.role === 'teacher') {
      if (action === 'read') return scopeByDept(row.department);
      return ['create','update'].includes(action) && scopeByDept(row.department);
    }
    if (user.role === 'hod') return ['read','create','update','delete'].includes(action) && scopeByDept(row.department);
    if (user.role === 'faculty') return action === 'read' && scopeByDept(row.department);
  }
  if (name === 'exam_results') {
    if (user.role === 'student') return action === 'read' && row.studentId === identity && row.published === 1;
    if (user.role === 'teacher') return ['read','create','update'].includes(action) && (row.gradedBy === identity || row.gradedBy === user.name || action === 'create');
    if (user.role === 'hod') {
      if (!['read','create','update'].includes(action)) return false;
      const student = row.studentId ? await get('SELECT department FROM students WHERE id = ?', [row.studentId]) : null;
      return !student || scopeByDept(student.department);
    }
    if (user.role === 'faculty') return action === 'read';
  }
  if (name === 'leave_requests') {
    if (user.role === 'student') return row.applicantId === identity && action === 'read';
    if (user.role === 'hod') return scopeByDept(row.department) || (action === 'read' && row.applicantId === identity);
    if (['teacher','faculty'].includes(user.role)) return row.applicantId === identity && action === 'read';
  }
  if (name === 'fee_records') {
    if (user.role === 'student') return action === 'read' && row.studentId === identity;
  }
  if (name === 'messages') {
    const isSender = row.senderId === identity || row.senderId === user.username;
    const isRecipient = row.recipientId === identity || row.recipientId === user.username;
    const roleBroadcast = row.scope === 'role' && row.recipientRole === user.role;
    const deptBroadcast = row.scope === 'department' && row.recipientDepartment === dept;
    const allBroadcast = row.scope === 'all';
    const canView = isSender || isRecipient || roleBroadcast || deptBroadcast || allBroadcast;
    if (action === 'read') return canView;
    if (action === 'mark-read') return canView;
    if (action === 'update') return isRecipient || isSender;
    if (action === 'delete') return isSender;
  }
  if (name === 'document_vault') {
    const isOwner = row.ownerId === identity || row.ownerId === user.username;
    if (user.role === 'student') return isOwner && action === 'read';
    if (user.role === 'hod') return row.department ? scopeByDept(row.department) : isOwner;
    if (['teacher','faculty'].includes(user.role)) return isOwner && action === 'read';
  }
  if (name === 'event_rsvps') {
    if (user.role === 'student') return row.userId === identity && ['read','update','delete'].includes(action);
    return action === 'read' || row.userId === identity;
  }
  if (name === 'faculty') return staff ? action === 'read' : false;
  if (name === 'notices') return action === 'read' ? true : can('manage_notices');
  return collections[name].roles[action]?.includes(user.role);
}

// New module powers are authoritative alongside the role map. Each rule lists
// capabilities that satisfy the action for a given collection.
const collectionPowerRules = {
  timetable_slots: { read: ['view_timetable'], create: ['manage_timetable'], update: ['manage_timetable'], delete: ['manage_timetable'] },
  exams: { read: ['view_exams'], create: ['manage_exams'], update: ['manage_exams'], delete: ['manage_exams'] },
  exam_results: { read: ['view_exam_results','view_own_results'], create: ['manage_exam_results'], update: ['manage_exam_results'], delete: ['manage_exam_results'] },
  leave_requests: { read: ['view_leave_requests','submit_leave'], create: ['submit_leave'], update: ['review_leave'], delete: ['review_leave'] },
  fee_records: { read: ['view_fee_records','view_own_fees'], create: ['manage_fees'], update: ['manage_fees'], delete: ['manage_fees'] },
  messages: { read: ['view_messages'], create: ['send_messages'], update: ['send_messages'], delete: ['send_messages'] },
  document_vault: { read: ['view_document_vault'], create: ['upload_documents','verify_documents'], update: ['upload_documents','verify_documents'], delete: ['upload_documents','verify_documents'] },
  event_rsvps: { read: ['view_event_rsvps','register_events','manage_event_attendance'], create: ['register_events','manage_event_attendance'], update: ['register_events','manage_event_attendance'], delete: ['register_events','manage_event_attendance'] }
};

function hasCollectionPower(user, name, action) {
  const required = collectionPowerRules[name] && collectionPowerRules[name][action];
  if (!required || !required.length) return true;
  return required.some(power => permissions.can(user, power));
}

function canUseCollection(user, name, action) {
  const cfg = collections[name];
  if (!cfg) return false;
  return !!cfg.roles[action]?.includes(user.role) && hasCollectionPower(user, name, action);
}

// ---- Schemas ----
const loginSchema = z.object({ username: z.string().min(1), password: z.string().min(1), role: z.enum(['admin','faculty','student','teacher','hod']) });

// ---- Auth ----
app.post('/api/auth/login', authLimiter, asyncH(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid login payload', parsed.error.flatten());
  const { username, password, role } = parsed.data;
  const user = await get('SELECT * FROM users WHERE username = ? AND role = ?', [username, role]);
  if (!user || !user.is_active || !bcrypt.compareSync(password, user.password_hash)) throw new ApiError(401, 'Invalid credentials');
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  await run(`INSERT INTO refresh_tokens (username, token_hash, expires_at, revoked, created_at) VALUES (?,?,?,?,?)`,
    [user.username, hashToken(refreshToken), new Date(Date.now() + 7*24*3600*1000).toISOString(), 0, new Date().toISOString()]);
  await logActivity(user.username, 'login', `${user.role} logged in`);
  await audit(user.username, 'login', 'user', String(user.id), {}, req);
  eventsBus.emit('activity', { actor: user.username, action: 'login' });
  res.json({
    token: accessToken,
    accessToken,
    refreshToken,
    user: { username: user.username, role: user.role, name: user.name, studentId: user.role==='student'?user.ref_id:null, facultyId: ['faculty','teacher','hod'].includes(user.role)?user.ref_id:null, ref_id: user.ref_id || null }
  });
}));

app.post('/api/auth/refresh', asyncH(async (req, res) => {
  const token = (req.body && req.body.refreshToken) || '';
  if (!token) throw new ApiError(400, 'refreshToken required');
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret); } catch { throw new ApiError(401, 'Invalid refresh token'); }
  if (payload.type !== 'refresh') throw new ApiError(401, 'Invalid token type');
  const row = await get(`SELECT * FROM refresh_tokens WHERE token_hash = ? AND revoked = 0`, [hashToken(token)]);
  if (!row || new Date(row.expires_at).getTime() < Date.now()) throw new ApiError(401, 'Refresh token expired or revoked');
  const user = await get('SELECT * FROM users WHERE username = ?', [payload.username]);
  if (!user || !user.is_active) throw new ApiError(401, 'User unavailable');
  const accessToken = signAccessToken(user);
  res.json({ token: accessToken, accessToken });
}));

app.post('/api/auth/logout', auth, asyncH(async (req, res) => {
  const token = (req.body && req.body.refreshToken) || null;
  if (token) await run(`UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?`, [hashToken(token)]);
  await audit(req.user.username, 'logout', 'user', req.user.username, {}, req);
  res.json({ ok: true });
}));

app.get('/api/auth/me', auth, (req, res) => {
  const u = req.user;
  res.json({ user: { username: u.username, role: u.role, name: u.name, studentId: u.role==='student'?u.ref_id:null, facultyId: ['faculty','teacher','hod'].includes(u.role)?u.ref_id:null, ref_id: u.ref_id || null }, powers: permissions.powers(u.role) });
});

// Role power matrix (used by the Admin "Roles & Permissions" screen)
app.get('/api/auth/permissions', auth, (req, res) => {
  res.json({ roles: permissions.publicMatrix(), myRole: req.user.role, myPowers: permissions.powers(req.user.role) });
});

// ---- Health / Ready / Meta ----
app.get('/health', (_req, res) => res.json({ ok: true, status: 'healthy', uptime: process.uptime(), ts: new Date().toISOString(), automation: automation.getState().started }));
app.get('/ready', asyncH(async (_req, res) => {
  await get('SELECT 1 as ok');
  res.json({ ok: true, status: 'ready', db: 'connected', sseClients: eventsBus.clientCount(), automation: automation.getState().started });
}));

// ---- SSE real-time ----
app.get('/api/events/stream', auth, (req, res) => {
  if (!config.enableSse) return res.status(404).json({ error: 'SSE disabled' });
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders && res.flushHeaders();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, user: req.user.username })}\n\n`);
  eventsBus.addClient(res);
  const hb = setInterval(() => { try { res.write(`event: heartbeat\ndata: {"ts":"${new Date().toISOString()}"}\n\n`); } catch {} }, 25000);
  req.on('close', () => clearInterval(hb));
});

// ---- Notifications ----
app.get('/api/notifications', auth, asyncH(async (req, res) => {
  const rows = await notifications.listForUser(req.user);
  res.json(rows.map(r => ({ ...r, read: !!r.read })));
}));
app.post('/api/notifications/:id/read', auth, asyncH(async (req, res) => {
  await notifications.markRead(req.params.id, req.user);
  res.json({ ok: true });
}));

// ---- Collections (RBAC + pagination/filter/sort + ownership) ----
function allowedSortField(name, field) {
  const allowed = ['id','created_at','updated_at','date','appliedDate','publishedDate','deadline','dueDate','status','name','title','department','semester','studentId','teacherId','day','startTime','endTime','subject','course','section','room','academicYear','examType','examDate','maxMarks','published','marks','grade','fromDate','toDate','leaveType','applicantId','paymentDate','paymentMode','paidAmount','amount','transactionRef','receiptNo','scope','senderId','recipientId','recipientRole','recipientDepartment','read','ownerId','category','verificationStatus','userId','userRole','eventId','eventTitle','checkedIn','attended'];
  return allowed.includes(field) ? field : 'rowid';
}
app.get('/api/collections/:name', auth, asyncH(async (req, res) => {
  const cfg = collections[req.params.name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  if (!canUseCollection(req.user, req.params.name, 'read')) throw new ApiError(403, 'Forbidden');
  const { page = '1', limit = '0', q, status, department, studentId, sort = 'rowid', order = 'desc', includeDeleted = 'false' } = req.query;
  const where = [];
  const params = [];
  if (includeDeleted !== 'true') { /* soft-delete aware: exclude deleted if column exists */ }
  if (q) { where.push(`(CAST(id AS TEXT) LIKE ? OR IFNULL(name,'') LIKE ? OR IFNULL(title,'') LIKE ? OR IFNULL(studentName,'') LIKE ?)`); const like = `%${q}%`; params.push(like,like,like,like); }
  if (status) { where.push(`status = ?`); params.push(status); }
  if (department) { where.push(`department = ?`); params.push(department); }
  if (studentId) { where.push(`studentId = ?`); params.push(studentId); }
  // ownership filters
  const staffRole = ['faculty','teacher','hod'].includes(req.user.role);
  if (req.user.role === 'student') {
    if (req.params.name === 'student_progress' || req.params.name === 'applications' || req.params.name === 'attendance') {
      where.push(`studentId = ?`); params.push(req.user.ref_id);
    } else if (req.params.name === 'students') {
      where.push(`id = ?`); params.push(req.user.ref_id);
    }
  }
  if (staffRole && req.params.name === 'teacher_assignments') {
    if (req.user.role !== 'hod') { where.push(`teacherId = ?`); params.push(req.user.ref_id); }
  }
  if (req.params.name === 'student_assignments') {
    if (req.user.role === 'student') { where.push(`studentId = ?`); params.push(req.user.ref_id); }
    else if (req.user.role === 'teacher') { where.push(`teacherId = ?`); params.push(req.user.ref_id); }
    else if (req.user.role === 'hod') {
      const dept = await staffDepartment(req.user);
      if (dept) { where.push(`department = ?`); params.push(dept); }
    }
  }
  if (staffRole && req.params.name === 'attendance' && req.user.role !== 'hod') {
    // teachers/faculty usually see/mark own; keep broad read for now but can be refined
  }

  // Ownership and department scoping for the extended modules.
  const identity = userIdentity(req.user);
  const moduleProfile = await userProfile(req.user);
  const scopeDept = moduleProfile && moduleProfile.department ? moduleProfile.department : (staffRole ? await staffDepartment(req.user) : null);
  const tableName = req.params.name;
  if (tableName === 'timetable_slots' || tableName === 'exams') {
    if (req.user.role === 'student' && moduleProfile) {
      where.push(`department = ?`); params.push(moduleProfile.department);
      if (moduleProfile.course) { where.push(`course = ?`); params.push(moduleProfile.course); }
      if (moduleProfile.semester) { where.push(`semester = ?`); params.push(moduleProfile.semester); }
      if (tableName === 'exams') where.push(`published = 1`);
    } else if (staffRole && scopeDept) {
      where.push(`department = ?`); params.push(scopeDept);
    }
    if (tableName === 'timetable_slots' && req.user.role === 'teacher' && identity) {
      where.push(`(teacherId = ? OR teacherName = ?)`); params.push(identity, req.user.name || '');
    }
  }
  if (tableName === 'exam_results') {
    if (req.user.role === 'student') {
      where.push(`studentId = ? AND published = 1`); params.push(identity);
    } else if (scopeDept) {
      where.push(`studentId IN (SELECT id FROM students WHERE department = ?)`); params.push(scopeDept);
    }
  }
  if (tableName === 'leave_requests') {
    if (req.user.role === 'student' || req.user.role === 'teacher' || req.user.role === 'faculty') {
      where.push(`applicantId = ?`); params.push(identity);
    } else if (req.user.role === 'hod' && scopeDept) {
      where.push(`department = ?`); params.push(scopeDept);
    }
  }
  if (tableName === 'fee_records' && req.user.role === 'student') {
    where.push(`studentId = ?`); params.push(identity);
  }
  if (tableName === 'messages') {
    const clauses = [`senderId = ?`, `recipientId = ?`, `(scope = 'role' AND recipientRole = ?)`];
    const vals = [identity, identity, req.user.role];
    if (scopeDept) { clauses.push(`(scope = 'department' AND recipientDepartment = ?)`); vals.push(scopeDept); }
    clauses.push(`scope = 'all'`);
    where.push(`(${clauses.join(' OR ')})`); params.push(...vals);
  }
  if (tableName === 'document_vault') {
    if (req.user.role === 'hod' && scopeDept) {
      where.push(`(ownerId = ? OR department = ?)`); params.push(identity, scopeDept);
    } else if (req.user.role !== 'admin') {
      where.push(`ownerId = ?`); params.push(identity);
    }
  }
  if (tableName === 'event_rsvps') {
    if (req.user.role === 'student' || req.user.role === 'faculty') {
      where.push(`userId = ?`); params.push(identity);
    }
  }
  const hasDeletedCol = Object.keys(collections).includes(req.params.name);
  if (hasDeletedCol && includeDeleted !== 'true') where.push(`(deleted_at IS NULL OR deleted_at = '')`);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sortField = allowedSortField(req.params.name, String(sort));
  const sortOrder = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const lim = parseInt(limit, 10);
  const pg = Math.max(parseInt(page, 10) || 1, 1);
  let sql = `SELECT * FROM ${cfg.table} ${whereSql} ORDER BY ${sortField} ${sortOrder}`;
  if (lim > 0) { sql += ` LIMIT ? OFFSET ?`; params.push(lim, (pg - 1) * lim); }
  const rows = await all(sql, params);
  const items = rows.map(r => parseRow(r, cfg.json));
  // backward compatibility: old clients expect array; if limit not specified return array
  if (lim <= 0) return res.json(items);
  const totalRow = await get(`SELECT COUNT(*) as c FROM ${cfg.table} ${whereSql}`, params.slice(0, params.length - 2));
  res.json({ items, page: pg, limit: lim, total: totalRow ? totalRow.c : items.length });
}));

app.get('/api/collections/:name/:id', auth, asyncH(async (req, res) => {
  const cfg = collections[req.params.name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  if (!canUseCollection(req.user, req.params.name, 'read')) throw new ApiError(403, 'Forbidden');
  const row = await get(`SELECT * FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [req.params.id]);
  if (!row) throw new ApiError(404, 'Not found');
  if (!await canAccessRecord(req.user, req.params.name, row, 'read')) throw new ApiError(403, 'Forbidden');
  if (req.params.name === 'student_assignments') await assertStudentAssignmentScope(req, row, 'read');
  res.json(parseRow(row, cfg.json));
}));

app.post('/api/collections/:name', auth, asyncH(async (req, res) => {
  const name = req.params.name; const cfg = collections[name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  if (!canUseCollection(req.user, name, 'create')) throw new ApiError(403, 'Forbidden');
  let body = req.body || {};
  if (name === 'applications' && req.user.role === 'student') {
    // enforce ownership
    body.studentId = req.user.ref_id;
    body.studentName = req.user.name;
    body.appliedDate = body.appliedDate || new Date().toISOString().slice(0,10);
    body.status = body.status || 'Applied';
  }
  if (name === 'events' && req.user.role === 'student') throw new ApiError(403, 'Forbidden');
  if (name === 'student_assignments') {
    if (!body.title || !body.studentId) throw new ApiError(400, 'Title and student are required');
    if (req.user.role === 'teacher') body.teacherId = req.user.ref_id;
    const teacher = body.teacherId ? await get('SELECT name, department FROM teachers WHERE id = ?', [body.teacherId]) : null;
    const teacherAlt = teacher || (body.teacherId ? await get('SELECT name, department FROM faculty WHERE id = ?', [body.teacherId]) : null);
    const student = await get('SELECT name, department, course, semester FROM students WHERE id = ?', [body.studentId]);
    if (req.user.role === 'teacher') {
      const dept = await staffDepartment(req.user);
      if (dept && student && student.department && student.department !== dept) throw new ApiError(403, 'Student is outside your department');
    }
    body.teacherName = (teacherAlt && teacherAlt.name) || body.teacherName || body.teacherId || null;
    body.studentName = (student && student.name) || body.studentName || body.studentId;
    body.department = body.department || (student && student.department) || (teacherAlt && teacherAlt.department) || null;
    body.course = body.course || (student && student.course) || null;
    body.semester = body.semester || (student && student.semester) || null;
    body.section = body.section || null;
    body.assignedDate = body.assignedDate || new Date().toISOString().slice(0, 10);
    body.assignedBy = body.assignedBy || req.user.name || req.user.username;
    body.status = body.status || 'Assigned';
    body.maxMarks = body.maxMarks == null ? 100 : body.maxMarks;
    body.id = body.id || ('SA' + Date.now() + Math.floor(Math.random() * 1000));
  }
  // Extended module creation defaults and ownership stamping.
  const identity = userIdentity(req.user);
  const moduleProfile = await userProfile(req.user);
  const moduleDept = moduleProfile && moduleProfile.department ? moduleProfile.department : await staffDepartment(req.user);
  if (req.user.role !== 'admin' && moduleDept && body.department && body.department !== moduleDept &&
      ['timetable_slots','exams','leave_requests','document_vault'].includes(name)) {
    throw new ApiError(403, 'Outside your department');
  }
  if (name === 'timetable_slots') {
    body.id = body.id || ('TS' + Date.now() + Math.floor(Math.random() * 1000));
    body.teacherId = req.user.role === 'teacher' ? identity : (body.teacherId || identity);
    body.teacherName = req.user.role === 'teacher' ? (req.user.name || identity) : (body.teacherName || req.user.name || identity);
    body.department = body.department || moduleDept || null;
    body.course = body.course || (moduleProfile && moduleProfile.course) || null;
    body.semester = body.semester || (moduleProfile && moduleProfile.semester) || null;
  }
  if (name === 'exams') {
    body.id = body.id || ('EXM' + Date.now() + Math.floor(Math.random() * 1000));
    body.createdBy = req.user.role === 'admin' ? (body.createdBy || identity) : identity;
    body.department = body.department || moduleDept || null;
    body.course = body.course || (moduleProfile && moduleProfile.course) || null;
    body.semester = body.semester || (moduleProfile && moduleProfile.semester) || null;
    body.status = body.status || 'Scheduled';
    body.published = body.published ? 1 : 0;
  }
  if (name === 'exam_results') {
    body.id = body.id || ('RES' + Date.now() + Math.floor(Math.random() * 1000));
    body.gradedBy = body.gradedBy || req.user.name || identity;
    body.grade = body.grade || deriveGrade(body.marks, body.maxMarks || 100);
    body.published = body.published ? 1 : 0;
    if (!body.examTitle && body.examId) {
      const exam = await get('SELECT title FROM exams WHERE id = ?', [body.examId]);
      body.examTitle = exam ? exam.title : body.examId;
    }
    if (!body.studentName && body.studentId) {
      const stu = await get('SELECT name FROM students WHERE id = ?', [body.studentId]);
      body.studentName = stu ? stu.name : body.studentId;
    }
  }
  if (name === 'leave_requests') {
    body.id = body.id || ('LV' + Date.now() + Math.floor(Math.random() * 1000));
    body.applicantId = identity;
    body.applicantName = req.user.name || identity;
    body.applicantRole = req.user.role;
    body.department = body.department || moduleDept || (moduleProfile && moduleProfile.department) || null;
    body.status = 'Pending';
  }
  if (name === 'fee_records') {
    body.id = body.id || ('FEE' + Date.now() + Math.floor(Math.random() * 1000));
    body.status = body.status || 'Pending';
    body.paidAmount = body.paidAmount || 0;
    body.receiptNo = body.receiptNo || ('RCP-' + Date.now().toString().slice(-8));
    body.recordedBy = body.recordedBy || req.user.name || identity;
    if (body.studentId && !body.studentName) {
      const stu = await get('SELECT name, department FROM students WHERE id = ?', [body.studentId]);
      if (stu) { body.studentName = stu.name; body.department = body.department || stu.department; }
    }
  }
  if (name === 'messages') {
    body.id = body.id || ('MSG' + Date.now() + Math.floor(Math.random() * 1000));
    body.senderId = identity;
    body.senderName = req.user.name || identity;
    body.senderRole = req.user.role;
    body.scope = body.scope || 'user';
    body.read = 0;
  }
  if (name === 'document_vault') {
    body.id = body.id || ('DOC' + Date.now() + Math.floor(Math.random() * 1000));
    body.ownerId = identity;
    body.ownerName = req.user.name || identity;
    body.ownerRole = req.user.role;
    body.department = body.department || moduleDept || null;
    body.verificationStatus = body.verificationStatus || 'Pending';
    body.uploadedBy = identity;
  }
  if (name === 'event_rsvps') {
    body.id = body.id || ('RSVP' + Date.now() + Math.floor(Math.random() * 1000));
    body.userId = identity;
    body.userName = req.user.name || identity;
    body.userRole = req.user.role;
    body.status = body.status || 'Going';
    body.checkedIn = body.checkedIn ? 1 : 0;
    body.attended = body.attended ? 1 : 0;
    if (body.eventId && !body.eventTitle) {
      const event = await get('SELECT title FROM events WHERE id = ?', [body.eventId]);
      body.eventTitle = event ? event.title : body.eventId;
    }
  }
  const data = serializeForWrite(name, body);
  const keys = Object.keys(data); if (!keys.length) throw new ApiError(400, 'No data');
  const placeholders = keys.map(() => '?').join(',');
  await run(`INSERT INTO ${cfg.table} (${keys.join(',')}) VALUES (${placeholders})`, keys.map(k => data[k]));
  await logActivity(req.user.username, `create:${name}`, data.id || '');
  await audit(req.user.username, 'create', name, data.id, { body: data }, req);
  const row = await get(`SELECT * FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [data[cfg.pk]]);
  if (name === 'notices') {
    await notifications.createNotification({ role: null, title: 'New Notice', message: row.title, type: 'notice', entity: 'notices', entityId: row.id });
  }
  if (name === 'applications') {
    await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'Application Submitted', message: `Your application ${row.id} was submitted.`, type: 'application', entity: 'applications', entityId: row.id });
  }
  if (name === 'student_assignments') {
    await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'New Assignment', message: `${row.title} is due ${row.dueDate || 'soon'}.`, type: 'assignment', entity: 'student_assignments', entityId: row.id });
  }
  if (name === 'leave_requests') {
    await notifications.createNotification({ role: 'hod', title: 'New Leave Request', message: `${row.applicantName} requested ${row.leaveType} leave.`, type: 'leave', entity: 'leave_requests', entityId: row.id });
  }
  if (name === 'exam_results' && row.published) {
    await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'Result Published', message: `${row.examTitle}: ${row.marks}/${row.maxMarks || 100} (${row.grade}).`, type: 'result', entity: 'exam_results', entityId: row.id });
  }
  if (name === 'messages' && row.scope === 'user' && row.recipientId) {
    await notifications.createNotification({ userId: row.recipientId, role: row.recipientRole || undefined, title: row.subject || 'New Message', message: String(row.body || '').slice(0, 160), type: 'message', entity: 'messages', entityId: row.id });
  }
  eventsBus.emit('collection:create', { name, id: row[cfg.pk] });
  res.status(201).json(parseRow(row, cfg.json));
}));

app.put('/api/collections/:name/:id', auth, asyncH(async (req, res) => {
  const name = req.params.name; const cfg = collections[name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  const existing = await get(`SELECT * FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [req.params.id]);
  if (!existing) throw new ApiError(404, 'Not found');
  if (!canUseCollection(req.user, name, 'update') || !await canAccessRecord(req.user, name, existing, 'update')) throw new ApiError(403, 'Forbidden');
  if (name === 'student_assignments') await assertStudentAssignmentScope(req, existing, 'update');

  // Student event registration special case
  if (name === 'events' && req.user.role === 'student') {
    const event = parseRow(existing, cfg.json);
    let regs = Array.isArray(event.registrations) ? event.registrations : [];
    if (!regs.includes(req.user.ref_id)) regs.push(req.user.ref_id);
    await run(`UPDATE events SET registrations = ?, updated_at = ? WHERE id = ?`, [JSON.stringify(regs), new Date().toISOString(), event.id]);
    const row = await get(`SELECT * FROM events WHERE id = ?`, [event.id]);
    await notifications.createNotification({ userId: req.user.ref_id, role: 'student', title: 'Event Registration', message: `Registered for ${event.title}`, type: 'event', entity: 'events', entityId: event.id });
    eventsBus.emit('collection:update', { name, id: event.id });
    return res.json(parseRow(row, cfg.json));
  }

  const updateProfile = await userProfile(req.user);
  const updateDept = updateProfile && updateProfile.department ? updateProfile.department : await staffDepartment(req.user);
  const updateBody = req.body || {};
  if (req.user.role !== 'admin' && updateDept && updateBody.department && updateBody.department !== updateDept &&
      ['timetable_slots','exams','exam_results','leave_requests','document_vault'].includes(name)) {
    throw new ApiError(403, 'Outside your department');
  }
  if (req.user.role !== 'admin' && name === 'exam_results' && updateBody.studentId) {
    const targetStudent = await get('SELECT department FROM students WHERE id = ?', [updateBody.studentId]);
    if (targetStudent && updateDept && targetStudent.department !== updateDept) throw new ApiError(403, 'Student is outside your department');
  }
  const data = serializeForWrite(name, { ...parseRow(existing, cfg.json), ...updateBody, [cfg.pk]: req.params.id });
  const keys = Object.keys(data).filter(k => k !== cfg.pk);
  const setSql = keys.map(k => `${k} = ?`).join(', ');
  await run(`UPDATE ${cfg.table} SET ${setSql} WHERE ${cfg.pk} = ?`, [...keys.map(k => data[k]), req.params.id]);
  if (name === 'applications' && existing.status !== data.status) {
    await recordStatusHistory('applications', req.params.id, existing.status, data.status, req.user.username, data.review_comment || '');
    await notifications.createNotification({ userId: data.studentId || existing.studentId, role: 'student', title: 'Application Status Updated', message: `Status changed to ${data.status}`, type: 'application', entity: 'applications', entityId: req.params.id });
  }
  if (name === 'books' && existing.status !== data.status) {
    await run(`INSERT INTO library_transactions (id,book_id,student_id,action,due_date,note,created_at,created_by) VALUES (?,?,?,?,?,?,?,?)`,
      ['LTX'+Date.now(), req.params.id, data.issuedTo || existing.issuedTo || null, data.status, data.dueDate || null, 'Book status update', new Date().toISOString(), req.user.username]);
  }
  if (name === 'leave_requests' && existing.status !== data.status) {
    await recordStatusHistory('leave_requests', req.params.id, existing.status, data.status, req.user.username, data.reviewNote || '');
    data.reviewedBy = req.user.name || req.user.username;
    data.reviewedAt = new Date().toISOString();
    await run(`UPDATE leave_requests SET reviewedBy = ?, reviewedAt = ?, updated_at = ? WHERE id = ?`, [data.reviewedBy, data.reviewedAt, data.updated_at, req.params.id]);
    await notifications.createNotification({ userId: existing.applicantId, role: existing.applicantRole || undefined, title: 'Leave Request Updated', message: `Your leave request ${req.params.id} is now ${data.status}.`, type: 'leave', entity: 'leave_requests', entityId: req.params.id });
  }
  if (name === 'fee_records' && existing.status !== data.status) {
    await recordStatusHistory('fee_records', req.params.id, existing.status, data.status, req.user.username, 'Fee status update');
    await notifications.createNotification({ userId: existing.studentId, role: 'student', title: 'Fee Status Updated', message: `Fee record ${req.params.id} is now ${data.status}.`, type: 'fee', entity: 'fee_records', entityId: req.params.id });
  }
  if (name === 'exams' && Number(existing.published) !== Number(data.published)) {
    data.status = Number(data.published) ? 'Published' : 'Scheduled';
    await run(`UPDATE exams SET status = ?, updated_at = ? WHERE id = ?`, [data.status, data.updated_at, req.params.id]);
  }
  if (name === 'exam_results' && String(existing.marks) !== String(data.marks)) {
    data.grade = data.grade || deriveGrade(data.marks, data.maxMarks || 100);
    await run(`UPDATE exam_results SET grade = ?, updated_at = ? WHERE id = ?`, [data.grade, data.updated_at, req.params.id]);
  }
  if (name === 'document_vault' && existing.verificationStatus !== data.verificationStatus) {
    data.verifiedBy = req.user.name || req.user.username;
    data.verifiedAt = new Date().toISOString();
    await run(`UPDATE document_vault SET verifiedBy = ?, verifiedAt = ?, updated_at = ? WHERE id = ?`, [data.verifiedBy, data.verifiedAt, data.updated_at, req.params.id]);
    await notifications.createNotification({ userId: existing.ownerId, role: existing.ownerRole || undefined, title: 'Document Verification', message: `${existing.title} is now ${data.verificationStatus}.`, type: 'document', entity: 'document_vault', entityId: req.params.id });
  }
  await logActivity(req.user.username, `update:${name}`, req.params.id);
  await audit(req.user.username, 'update', name, req.params.id, { changes: req.body || {} }, req);
  const row = await get(`SELECT * FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [req.params.id]);
  eventsBus.emit('collection:update', { name, id: req.params.id, status: row.status || null });
  res.json(parseRow(row, cfg.json));
}));

app.delete('/api/collections/:name/:id', auth, asyncH(async (req, res) => {
  const name = req.params.name; const cfg = collections[name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  if (!canUseCollection(req.user, name, 'delete')) throw new ApiError(403, 'Forbidden');
  const target = await get(`SELECT * FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [req.params.id]);
  if (!target) throw new ApiError(404, 'Not found');
  if (!await canAccessRecord(req.user, name, target, 'delete')) throw new ApiError(403, 'Forbidden');
  if (name === 'student_assignments') await assertStudentAssignmentScope(req, target, 'delete');
  // soft delete if column exists
  const softTables = new Set(Object.keys(collections));
  if (softTables.has(name)) {
    await run(`UPDATE ${cfg.table} SET deleted_at = ?, updated_at = ? WHERE ${cfg.pk} = ?`, [new Date().toISOString(), new Date().toISOString(), req.params.id]);
  } else {
    await run(`DELETE FROM ${cfg.table} WHERE ${cfg.pk} = ?`, [req.params.id]);
  }
  await logActivity(req.user.username, `delete:${name}`, req.params.id);
  await audit(req.user.username, 'soft-delete', name, req.params.id, {}, req);
  eventsBus.emit('collection:delete', { name, id: req.params.id });
  res.json({ ok: true });
}));

// ---- Extended module workflows ----
function numeric(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

app.post('/api/exams/:id/results', auth, requireRole('admin','hod','teacher'), asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'manage_exam_results')) throw new ApiError(403, 'Forbidden');
  const schema = z.object({
    results: z.array(z.object({
      studentId: z.string().min(1),
      marks: z.union([z.number(), z.string()]),
      remarks: z.string().optional(),
      published: z.union([z.boolean(), z.number(), z.string()]).optional()
    })).min(1).max(500),
    publish: z.union([z.boolean(), z.number(), z.string()]).optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid result payload', parsed.error.flatten());
  const exam = await get('SELECT * FROM exams WHERE id = ? AND (deleted_at IS NULL OR deleted_at = \'\')', [req.params.id]);
  if (!exam) throw new ApiError(404, 'Exam not found');
  const identity = userIdentity(req.user);
  const dept = exam.department || await userProfile(req.user).then(p => p && p.department) || await staffDepartment(req.user);
  if (req.user.role === 'hod' && dept && exam.department && exam.department !== dept) throw new ApiError(403, 'Outside your department');
  if (req.user.role === 'teacher' && exam.createdBy !== identity && exam.createdBy !== req.user.name) {
    const ownDept = await staffDepartment(req.user);
    if (!ownDept || exam.department !== ownDept) throw new ApiError(403, 'You can only grade exams you created or in your department');
  }
  const created = [];
  for (const item of parsed.data.results) {
    const student = await get('SELECT id, name, department FROM students WHERE id = ?', [item.studentId]);
    if (!student) throw new ApiError(400, `Unknown student ${item.studentId}`);
    if (req.user.role !== 'admin') {
      const scopeDept = exam.department || await staffDepartment(req.user);
      if (scopeDept && student.department && student.department !== scopeDept) throw new ApiError(403, `Student ${item.studentId} is outside your department`);
    }
    const marks = numeric(item.marks);
    const published = item.published === undefined ? !!parsed.data.publish : !!item.published;
    const existing = await get('SELECT * FROM exam_results WHERE examId = ? AND studentId = ?', [exam.id, student.id]);
    const now = new Date().toISOString();
    if (existing) {
      await run(`UPDATE exam_results SET marks=?, grade=?, remarks=?, published=?, publishedAt=?, gradedBy=?, updated_at=? WHERE id=?`,
        [marks, deriveGrade(marks, exam.maxMarks), item.remarks || existing.remarks || null, published ? 1 : 0,
         published ? (existing.publishedAt || now) : null, req.user.name || identity, now, existing.id]);
      created.push(existing.id);
    } else {
      const id = 'RES' + Date.now() + Math.floor(Math.random() * 1000);
      await run(`INSERT INTO exam_results (id,examId,examTitle,studentId,studentName,marks,grade,remarks,published,publishedAt,gradedBy,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [id, exam.id, exam.title, student.id, student.name, marks, deriveGrade(marks, exam.maxMarks),
         item.remarks || null, published ? 1 : 0, published ? now : null, req.user.name || identity, now, now]);
      created.push(id);
    }
    if (published) {
      await notifications.createNotification({ userId: student.id, role: 'student', title: 'Result Published',
        message: `${exam.title}: ${marks}/${exam.maxMarks} (${deriveGrade(marks, exam.maxMarks)}).`, type: 'result', entity: 'exam_results', entityId: existing ? existing.id : created[created.length - 1] });
    }
  }
  await audit(req.user.username, 'bulk-grade', 'exams', exam.id, { count: created.length, publish: !!parsed.data.publish }, req);
  eventsBus.emit('collection:update', { name: 'exam_results', id: exam.id });
  res.json({ ok: true, examId: exam.id, resultIds: created });
}));

app.get('/api/results/grade-card/:studentId', auth, asyncH(async (req, res) => {
  const student = await get('SELECT id, name, department, course, semester FROM students WHERE id = ?', [req.params.studentId]);
  if (!student) throw new ApiError(404, 'Student not found');
  const identity = userIdentity(req.user);
  if (req.user.role === 'student' && identity !== student.id) throw new ApiError(403, 'Forbidden');
  const staff = ['admin','hod','teacher','faculty'].includes(req.user.role);
  if (!staff && req.user.role !== 'student') throw new ApiError(403, 'Forbidden');
  if (!permissions.can(req.user, staff ? 'view_exam_results' : 'view_own_results')) throw new ApiError(403, 'Forbidden');
  if (req.user.role !== 'admin') {
    const scopeDept = await staffDepartment(req.user);
    if (scopeDept && student.department && student.department !== scopeDept) throw new ApiError(403, 'Outside your department');
  }
  const publishedOnly = req.user.role === 'student' ? 'AND r.published = 1' : '';
  const rows = await all(`SELECT r.*, e.subject, e.examType, e.examDate, e.maxMarks
    FROM exam_results r LEFT JOIN exams e ON e.id = r.examId
    WHERE r.studentId = ? AND (r.deleted_at IS NULL OR r.deleted_at = '') ${publishedOnly}
    ORDER BY e.examDate DESC, r.created_at DESC`, [student.id]);
  const obtained = rows.reduce((sum, r) => sum + numeric(r.marks), 0);
  const maximum = rows.reduce((sum, r) => sum + numeric(r.maxMarks, 100), 0);
  const percentage = maximum ? Math.round((obtained / maximum) * 1000) / 10 : 0;
  res.json({ student, results: rows, summary: { obtained, maximum, percentage, grade: deriveGrade(obtained, maximum || 100) } });
}));

app.post('/api/results/:id/publish', auth, requireRole('admin','hod','teacher'), asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'manage_exam_results')) throw new ApiError(403, 'Forbidden');
  const schema = z.object({ published: z.union([z.boolean(), z.number(), z.string()]).default(true) });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid publish payload', parsed.error.flatten());
  const row = await get('SELECT * FROM exam_results WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Result not found');
  if (!await canAccessRecord(req.user, 'exam_results', row, 'update')) throw new ApiError(403, 'Forbidden');
  const published = !!parsed.data.published;
  const now = new Date().toISOString();
  await run('UPDATE exam_results SET published=?, publishedAt=?, updated_at=? WHERE id=?', [published ? 1 : 0, published ? now : null, now, req.params.id]);
  await audit(req.user.username, published ? 'publish-result' : 'unpublish-result', 'exam_results', req.params.id, {}, req);
  if (published) {
    await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'Result Published',
      message: `${row.examTitle}: ${row.marks} (${row.grade}).`, type: 'result', entity: 'exam_results', entityId: row.id });
  }
  eventsBus.emit('collection:update', { name: 'exam_results', id: row.id });
  res.json({ ok: true, published: !!published });
}));

app.post('/api/leave/:id/review', auth, requireRole('admin','hod'), asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'review_leave')) throw new ApiError(403, 'Forbidden');
  const schema = z.object({ status: z.enum(['Approved','Rejected']), reviewNote: z.string().optional() });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid review payload', parsed.error.flatten());
  const row = await get('SELECT * FROM leave_requests WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Leave request not found');
  if (req.user.role === 'hod') {
    const dept = await staffDepartment(req.user);
    if (dept && row.department && row.department !== dept) throw new ApiError(403, 'Outside your department');
  }
  const now = new Date().toISOString();
  await run(`UPDATE leave_requests SET status=?, reviewNote=?, reviewedBy=?, reviewedAt=?, updated_at=? WHERE id=?`,
    [parsed.data.status, parsed.data.reviewNote || null, req.user.name || req.user.username, now, now, req.params.id]);
  await recordStatusHistory('leave_requests', row.id, row.status, parsed.data.status, req.user.username, parsed.data.reviewNote || '');
  await audit(req.user.username, 'review-leave', 'leave_requests', row.id, { status: parsed.data.status }, req);
  await notifications.createNotification({ userId: row.applicantId, role: row.applicantRole || undefined,
    title: `Leave ${parsed.data.status}`, message: `Your leave request ${row.id} was ${parsed.data.status.toLowerCase()}.`, type: 'leave', entity: 'leave_requests', entityId: row.id });
  eventsBus.emit('collection:update', { name: 'leave_requests', id: row.id, status: parsed.data.status });
  res.json({ ok: true, status: parsed.data.status });
}));

app.post('/api/fees/:id/pay', auth, asyncH(async (req, res) => {
  const schema = z.object({
    amount: z.union([z.number(), z.string()]).min(0.01),
    paymentMode: z.string().optional(),
    transactionRef: z.string().optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid payment payload', parsed.error.flatten());
  const row = await get('SELECT * FROM fee_records WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Fee record not found');
  const identity = userIdentity(req.user);
  if (req.user.role === 'student') {
    if (!permissions.can(req.user, 'view_own_fees') || row.studentId !== identity) throw new ApiError(403, 'Forbidden');
  } else if (!permissions.can(req.user, 'manage_fees')) {
    throw new ApiError(403, 'Forbidden');
  }
  const amount = numeric(parsed.data.amount);
  const paid = numeric(row.paidAmount) + amount;
  const status = paid >= numeric(row.amount) ? 'Paid' : 'Partial';
  const now = new Date().toISOString();
  const receipt = row.receiptNo || ('RCP-' + Date.now().toString().slice(-8));
  await run(`UPDATE fee_records SET paidAmount=?, paymentDate=?, paymentMode=?, transactionRef=?, receiptNo=?, status=?, updated_at=? WHERE id=?`,
    [paid, now.slice(0, 10), parsed.data.paymentMode || 'Online', parsed.data.transactionRef || null, receipt, status, now, req.params.id]);
  await recordStatusHistory('fee_records', row.id, row.status, status, req.user.username, `Payment of ${amount}`);
  await audit(req.user.username, 'fee-payment', 'fee_records', row.id, { amount, status }, req);
  await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'Payment Recorded',
    message: `${amount} recorded against ${row.feeType}. Status: ${status}.`, type: 'fee', entity: 'fee_records', entityId: row.id });
  eventsBus.emit('collection:update', { name: 'fee_records', id: row.id, status });
  res.json({ ok: true, paidAmount: paid, status, receiptNo: receipt });
}));

app.get('/api/fees/summary/:studentId', auth, asyncH(async (req, res) => {
  const identity = userIdentity(req.user);
  if (req.user.role === 'student') {
    if (!permissions.can(req.user, 'view_own_fees') || identity !== req.params.studentId) throw new ApiError(403, 'Forbidden');
  } else if (!permissions.can(req.user, 'view_fee_records')) {
    throw new ApiError(403, 'Forbidden');
  }
  const student = await get('SELECT id, name, department, course FROM students WHERE id = ?', [req.params.studentId]);
  if (!student) throw new ApiError(404, 'Student not found');
  const rows = await all(`SELECT * FROM fee_records WHERE studentId = ? AND (deleted_at IS NULL OR deleted_at='') ORDER BY dueDate DESC`, [student.id]);
  const total = rows.reduce((s, r) => s + numeric(r.amount), 0);
  const paid = rows.reduce((s, r) => s + numeric(r.paidAmount), 0);
  res.json({ student, records: rows, summary: { total, paid, balance: Math.max(total - paid, 0) } });
}));

app.post('/api/messages/send', auth, asyncH(async (req, res) => {
  const schema = z.object({
    scope: z.enum(['user','role','department','all']).default('user'),
    recipientId: z.string().optional(), recipientRole: z.string().optional(), recipientDepartment: z.string().optional(),
    subject: z.string().min(1), body: z.string().min(1), parentId: z.string().optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid message payload', parsed.error.flatten());
  const p = parsed.data;
  if (p.scope === 'user' && !p.recipientId) throw new ApiError(400, 'Recipient is required');
  if (p.scope === 'role' && !p.recipientRole) throw new ApiError(400, 'Recipient role is required');
  if (p.scope === 'department' && !p.recipientDepartment) throw new ApiError(400, 'Recipient department is required');
  if (!permissions.can(req.user, 'send_messages')) throw new ApiError(403, 'Forbidden');
  if (p.scope === 'role' && !permissions.ROLES[p.recipientRole]) throw new ApiError(400, 'Unknown recipient role');
  if (p.scope === 'department') {
    const dept = await get('SELECT id FROM departments WHERE id = ? OR name = ?', [p.recipientDepartment, p.recipientDepartment]);
    if (!dept) throw new ApiError(400, 'Unknown recipient department');
    if (req.user.role !== 'admin') {
      const ownProfile = await userProfile(req.user);
      const ownDept = ownProfile && ownProfile.department ? ownProfile.department : await staffDepartment(req.user);
      if (ownDept && ownDept !== p.recipientDepartment) throw new ApiError(403, 'Outside your department');
    }
  }
  const identity = userIdentity(req.user);
  const id = 'MSG' + Date.now() + Math.floor(Math.random() * 1000);
  const now = new Date().toISOString();
  await run(`INSERT INTO messages (id,senderId,senderName,senderRole,scope,recipientId,recipientRole,recipientDepartment,subject,body,read,parentId,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,0,?,?,?)`,
    [id, identity, req.user.name || identity, req.user.role, p.scope, p.recipientId || null, p.recipientRole || null,
     p.recipientDepartment || null, p.subject, p.body, p.parentId || null, now, now]);
  const notify = { title: p.subject, message: String(p.body).slice(0, 160), type: 'message', entity: 'messages', entityId: id };
  if (p.scope === 'user') await notifications.createNotification({ ...notify, userId: p.recipientId, role: p.recipientRole || undefined });
  else if (p.scope === 'role') await notifications.createNotification({ ...notify, role: p.recipientRole });
  else await notifications.createNotification(notify);
  await audit(req.user.username, 'send-message', 'messages', id, { scope: p.scope, subject: p.subject }, req);
  eventsBus.emit('collection:create', { name: 'messages', id });
  res.status(201).json({ ok: true, id });
}));

app.post('/api/messages/:id/read', auth, asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'view_messages')) throw new ApiError(403, 'Forbidden');
  const row = await get('SELECT * FROM messages WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Message not found');
  if (!await canAccessRecord(req.user, 'messages', row, 'mark-read')) throw new ApiError(403, 'Forbidden');
  await run('UPDATE messages SET read=1, readAt=?, updated_at=? WHERE id=?', [new Date().toISOString(), new Date().toISOString(), row.id]);
  eventsBus.emit('collection:update', { name: 'messages', id: row.id });
  res.json({ ok: true });
}));

app.post('/api/documents', auth, upload.single('document'), asyncH(async (req, res) => {
  const schema = z.object({
    title: z.string().min(1), category: z.string().min(1), description: z.string().optional(),
    ownerId: z.string().optional(), ownerRole: z.string().optional(), department: z.string().optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid document payload', parsed.error.flatten());
  if (!req.file) throw new ApiError(400, 'Please choose a file');
  if (!permissions.can(req.user, 'upload_documents')) throw new ApiError(403, 'Forbidden');
  const p = parsed.data;
  const identity = userIdentity(req.user);
  const ownerId = p.ownerId && ['admin','hod'].includes(req.user.role) ? p.ownerId : identity;
  if (ownerId !== identity && req.user.role === 'hod') {
    const ownerStudent = await get('SELECT department FROM students WHERE id = ?', [ownerId]);
    const ownDept = await staffDepartment(req.user);
    if (!ownerStudent || (ownDept && ownerStudent.department !== ownDept)) throw new ApiError(403, 'Outside your department');
  }
  const ownerRole = p.ownerRole || (ownerId === identity ? req.user.role : 'student');
  const profile = ownerId === identity ? await userProfile(req.user) : await get('SELECT name, department FROM students WHERE id = ?', [ownerId]);
  const existing = await get('SELECT * FROM document_vault WHERE ownerId=? AND category=? AND title=?', [ownerId, p.category, p.title]);
  const now = new Date().toISOString();
  let id;
  if (existing) {
    id = existing.id;
    await run(`UPDATE document_vault SET filename=?, originalName=?, mimeType=?, size=?, description=?, verificationStatus='Pending', verifiedBy=NULL, verifiedAt=NULL, uploadedBy=?, updated_at=? WHERE id=?`,
      [req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, p.description || null, identity, now, id]);
  } else {
    id = 'DOC' + Date.now() + Math.floor(Math.random() * 1000);
    await run(`INSERT INTO document_vault (id,ownerId,ownerName,ownerRole,department,category,title,filename,originalName,mimeType,size,description,verificationStatus,uploadedBy,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, ownerId, (profile && profile.name) || req.user.name || identity, ownerRole,
       p.department || (profile && profile.department) || null, p.category, p.title, req.file.filename,
       req.file.originalname, req.file.mimetype, req.file.size, p.description || null, 'Pending', identity, now, now]);
  }
  await audit(req.user.username, 'document-upload', 'document_vault', id, { title: p.title, category: p.category }, req);
  eventsBus.emit('collection:create', { name: 'document_vault', id });
  res.status(201).json({ ok: true, id });
}));

app.get('/api/documents/:id/download', auth, asyncH(async (req, res) => {
  const row = await get('SELECT * FROM document_vault WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Document not found');
  if (!permissions.can(req.user, 'view_document_vault')) throw new ApiError(403, 'Forbidden');
  if (!await canAccessRecord(req.user, 'document_vault', row, 'read')) throw new ApiError(403, 'Forbidden');
  const filePath = storage.resolve(row.filename);
  if (!fs.existsSync(filePath)) throw new ApiError(404, 'File is missing');
  await audit(req.user.username, 'document-download', 'document_vault', row.id, {}, req);
  res.download(filePath, row.originalName || row.filename);
}));

app.post('/api/documents/:id/verify', auth, requireRole('admin','hod'), asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'verify_documents')) throw new ApiError(403, 'Forbidden');
  const schema = z.object({ status: z.enum(['Verified','Rejected']), note: z.string().optional() });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid verification payload', parsed.error.flatten());
  const row = await get('SELECT * FROM document_vault WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Document not found');
  if (req.user.role === 'hod') {
    const dept = await staffDepartment(req.user);
    if (dept && row.department && row.department !== dept) throw new ApiError(403, 'Outside your department');
  }
  const now = new Date().toISOString();
  await run('UPDATE document_vault SET verificationStatus=?, verifiedBy=?, verifiedAt=?, updated_at=? WHERE id=?',
    [parsed.data.status, req.user.name || req.user.username, now, now, row.id]);
  await audit(req.user.username, 'verify-document', 'document_vault', row.id, { status: parsed.data.status, note: parsed.data.note }, req);
  await notifications.createNotification({ userId: row.ownerId, role: row.ownerRole || undefined, title: 'Document Verification',
    message: `${row.title} was ${parsed.data.status.toLowerCase()}.`, type: 'document', entity: 'document_vault', entityId: row.id });
  eventsBus.emit('collection:update', { name: 'document_vault', id: row.id, status: parsed.data.status });
  res.json({ ok: true, status: parsed.data.status });
}));

app.delete('/api/documents/:id', auth, asyncH(async (req, res) => {
  const row = await get('SELECT * FROM document_vault WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Document not found');
  const identity = userIdentity(req.user);
  if (!permissions.can(req.user, 'upload_documents')) throw new ApiError(403, 'Forbidden');
  if (!['admin','hod'].includes(req.user.role) && row.ownerId !== identity) throw new ApiError(403, 'Forbidden');
  if (req.user.role === 'hod' && row.ownerId !== identity) {
    const dept = await staffDepartment(req.user);
    if (dept && row.department && row.department !== dept) throw new ApiError(403, 'Outside your department');
  }
  await run('UPDATE document_vault SET deleted_at=?, updated_at=? WHERE id=?', [new Date().toISOString(), new Date().toISOString(), row.id]);
  await audit(req.user.username, 'soft-delete', 'document_vault', row.id, {}, req);
  eventsBus.emit('collection:delete', { name: 'document_vault', id: row.id });
  res.json({ ok: true });
}));

app.post('/api/events/:id/rsvp', auth, asyncH(async (req, res) => {
  const schema = z.object({ status: z.enum(['Going','Maybe','Not Going']).default('Going') });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid RSVP payload', parsed.error.flatten());
  const event = await get('SELECT * FROM events WHERE id = ?', [req.params.id]);
  if (!event) throw new ApiError(404, 'Event not found');
  if (!permissions.can(req.user, 'register_events') && !permissions.can(req.user, 'manage_event_attendance')) throw new ApiError(403, 'Forbidden');
  const identity = userIdentity(req.user);
  const existing = await get('SELECT * FROM event_rsvps WHERE eventId=? AND userId=?', [event.id, identity]);
  const now = new Date().toISOString();
  let id;
  if (existing) {
    id = existing.id;
    await run('UPDATE event_rsvps SET status=?, eventTitle=?, userName=?, userRole=?, updated_at=? WHERE id=?',
      [parsed.data.status, event.title, req.user.name || identity, req.user.role, now, id]);
  } else {
    id = 'RSVP' + Date.now() + Math.floor(Math.random() * 1000);
    await run(`INSERT INTO event_rsvps (id,eventId,eventTitle,userId,userName,userRole,status,checkedIn,attended,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,0,0,?,?)`, [id, event.id, event.title, identity, req.user.name || identity, req.user.role, parsed.data.status, now, now]);
  }
  if (parsed.data.status === 'Going') {
    const regs = parseRow(event, ['registrations']).registrations;
    if (!regs.includes(identity)) {
      regs.push(identity);
      await run('UPDATE events SET registrations=?, updated_at=? WHERE id=?', [JSON.stringify(regs), now, event.id]);
    }
  }
  await audit(req.user.username, 'event-rsvp', 'event_rsvps', id, { status: parsed.data.status }, req);
  await notifications.createNotification({ userId: identity, role: req.user.role, title: 'RSVP Recorded',
    message: `You are marked as ${parsed.data.status} for ${event.title}.`, type: 'event', entity: 'event_rsvps', entityId: id });
  eventsBus.emit('collection:create', { name: 'event_rsvps', id });
  res.json({ ok: true, id, status: parsed.data.status });
}));

app.post('/api/rsvps/:id/checkin', auth, requireRole('admin','hod','teacher','faculty'), asyncH(async (req, res) => {
  if (!permissions.can(req.user, 'manage_event_attendance')) throw new ApiError(403, 'Forbidden');
  const schema = z.object({
    attended: z.union([z.boolean(), z.number(), z.string()]).optional(),
    checkedIn: z.union([z.boolean(), z.number(), z.string()]).optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid check-in payload', parsed.error.flatten());
  const row = await get('SELECT * FROM event_rsvps WHERE id = ?', [req.params.id]);
  if (!row) throw new ApiError(404, 'RSVP not found');
  const now = new Date().toISOString();
  const truthy = (v) => v === true || v === 1 || String(v).toLowerCase() === 'true' || String(v) === '1';
  const undo = parsed.data.checkedIn !== undefined ? !truthy(parsed.data.checkedIn)
    : (parsed.data.attended !== undefined && !truthy(parsed.data.attended));
  const attended = undo ? 0 : (parsed.data.attended === undefined ? 1 : (truthy(parsed.data.attended) ? 1 : 0));
  await run('UPDATE event_rsvps SET checkedIn=?, checkedInAt=?, attended=?, updated_at=? WHERE id=?',
    [undo ? 0 : 1, undo ? null : now, attended, now, row.id]);
  await audit(req.user.username, undo ? 'event-checkin-undo' : 'event-checkin', 'event_rsvps', row.id, { checkedIn: !undo, attended: !!attended }, req);
  if (!undo) {
    await notifications.createNotification({ userId: row.userId, role: row.userRole || undefined, title: 'Event Check-in',
      message: `You were checked in for ${row.eventTitle}.`, type: 'event', entity: 'event_rsvps', entityId: row.id });
  }
  eventsBus.emit('collection:update', { name: 'event_rsvps', id: row.id });
  res.json({ ok: true, checkedIn: !undo, attended: !!attended });
}));

// ---- Dashboard/stats ----
app.get('/api/dashboard/stats', auth, asyncH(async (req, res) => {
  const students = (await get(`SELECT COUNT(*) c FROM students WHERE deleted_at IS NULL OR deleted_at=''`)).c;
  const faculty = (await get(`SELECT COUNT(*) c FROM faculty WHERE deleted_at IS NULL OR deleted_at=''`)).c;
  const books = await all(`SELECT status, dueDate FROM books WHERE deleted_at IS NULL OR deleted_at=''`);
  const internships = (await get(`SELECT COUNT(*) c FROM internships WHERE deleted_at IS NULL OR deleted_at=''`)).c;
  const applications = await all(`SELECT status, studentId FROM applications WHERE deleted_at IS NULL OR deleted_at=''`);
  const attendance = await all(`SELECT status, studentId FROM attendance WHERE deleted_at IS NULL OR deleted_at=''`);
  const filteredApps = req.user.role === 'student' ? applications.filter(a=>a.studentId===req.user.ref_id) : applications;
  const filteredAtt = req.user.role === 'student' ? attendance.filter(a=>a.studentId===req.user.ref_id) : attendance;
  const present = filteredAtt.filter(a=>a.status==='Present').length;
  const availableBooks = books.filter(b=>b.status==='Available').length;
  const selected = filteredApps.filter(a=>a.status==='Selected').length;
  res.json({
    students, faculty, internships,
    attendancePct: filteredAtt.length ? Math.round(present/filteredAtt.length*100) : 0,
    availableBooks, selected,
    applicationsByStatus: filteredApps.reduce((acc,a)=>{acc[a.status]=(acc[a.status]||0)+1; return acc;},{}),
    realtime: { sseClients: eventsBus.clientCount() }
  });
}));

app.get('/api/activity', auth, requireRole('admin'), asyncH(async (req, res) => {
  const rows = await all('SELECT * FROM activity_log ORDER BY id DESC LIMIT 50');
  res.json(rows);
}));
app.get('/api/audit-log', auth, requireRole('admin'), asyncH(async (req, res) => {
  const rows = await all('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200');
  res.json(rows.map(r => ({...r, details: (()=>{try{return JSON.parse(r.details||'{}')}catch{return r.details}})()})));
}));

// ---- Users/admin ----
app.post('/api/users', auth, requireRole('admin'), asyncH(async (req, res) => {
  const schema = z.object({ username: z.string().min(1), password: z.string().min(6), role: z.enum(['admin','faculty','student','teacher','hod']), name: z.string().min(1), ref_id: z.string().optional().nullable() });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid user payload', parsed.error.flatten());
  const { username, password, role, name, ref_id } = parsed.data;
  const hash = bcrypt.hashSync(password, 10);
  await run(`INSERT INTO users (username,password_hash,role,name,ref_id,is_active,updated_at) VALUES (?,?,?,?,?,1,?)
    ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash, role=excluded.role, name=excluded.name, ref_id=excluded.ref_id, is_active=1, updated_at=excluded.updated_at`, [username, hash, role, name, ref_id || username, new Date().toISOString()]);
  await audit(req.user.username, 'user-upsert', 'user', username, { role }, req);
  res.json({ ok: true, username, role, name, ref_id: ref_id || username });
}));

function parseCsvText(text) {
  const rows = [];
  let cur = '', row = [], inQuotes = false;
  const s = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], next = s[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => String(c || '').trim() !== ''));
}

app.post('/api/admin/students/import-csv', auth, requireRole('admin'), upload.single('file'), asyncH(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'CSV file is required (field name: file)');
  const csvPath = req.file.path;
  let text = '';
  try { text = fs.readFileSync(csvPath, 'utf8'); } catch (e) { throw new ApiError(400, 'Unable to read uploaded CSV file'); }
  const rows = parseCsvText(text);
  if (rows.length < 2) throw new ApiError(400, 'CSV must include a header row and at least one data row');
  const headers = rows[0].map(h => String(h || '').trim());
  const idx = (name) => headers.findIndex(h => h.toLowerCase() === name.toLowerCase());
  const getVal = (r, name) => { const i = idx(name); return i >= 0 ? String(r[i] ?? '').trim() : ''; };
  const createAccounts = req.body.createAccounts === 'true' || req.body.createAccounts === '1' || req.body.createAccounts === true;
  const defaultPassword = String(req.body.defaultPassword || 'student123');
  const result = { total: 0, created: 0, updated: 0, failed: 0, errors: [] };
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; if (!r || r.every(c => !String(c||'').trim())) continue; result.total++;
    try {
      const id = getVal(r, 'id') || ('STU' + Date.now() + i);
      const name = getVal(r, 'name');
      const email = getVal(r, 'email');
      const phone = getVal(r, 'phone');
      const department = getVal(r, 'department');
      const course = getVal(r, 'course');
      const semesterRaw = getVal(r, 'semester');
      const academicYear = getVal(r, 'academicYear');
      const admissionDate = getVal(r, 'admissionDate');
      const status = getVal(r, 'status') || 'Active';
      const password = getVal(r, 'password') || defaultPassword;
      if (!name || !email || !phone || !department || !course || !semesterRaw || !academicYear || !admissionDate) {
        throw new Error('Missing required fields (name,email,phone,department,course,semester,academicYear,admissionDate)');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Invalid email');
      if (!/^\d{10}$/.test(phone)) throw new Error('Phone must be 10 digits');
      const semester = parseInt(semesterRaw, 10);
      if (!Number.isFinite(semester)) throw new Error('Invalid semester');
      const now = new Date().toISOString();
      const existing = await get('SELECT id FROM students WHERE id = ?', [id]);
      if (existing) {
        await run(`UPDATE students SET name=?,email=?,phone=?,department=?,course=?,semester=?,academicYear=?,admissionDate=?,status=?,updated_at=?,deleted_at=NULL WHERE id=?`,
          [name,email,phone,department,course,semester,academicYear,admissionDate,status,now,id]);
        result.updated++;
      } else {
        await run(`INSERT INTO students (id,name,email,phone,department,course,semester,academicYear,admissionDate,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          [id,name,email,phone,department,course,semester,academicYear,admissionDate,status,now,now]);
        result.created++;
      }
      if (createAccounts || getVal(r, 'password')) {
        const hash = bcrypt.hashSync(password || defaultPassword, 10);
        await run(`INSERT INTO users (username,password_hash,role,name,ref_id,is_active,updated_at) VALUES (?,?,?,?,?,1,?)
          ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash, role='student', name=excluded.name, ref_id=excluded.ref_id, is_active=1, updated_at=excluded.updated_at`,
          [id, hash, 'student', name, id, now]);
      }
    } catch (e) {
      result.failed++;
      if (result.errors.length < 20) result.errors.push({ row: i + 1, error: e.message });
    }
  }
  try { fs.unlinkSync(csvPath); } catch (_) {}
  await audit(req.user.username, 'bulk-import', 'students', 'csv', result, req);
  eventsBus.emit('collection:create', { name: 'students', id: 'bulk-import' });
  res.json({ ok: true, result });
}));

// ---- Uploads (protected access) ----
app.post('/api/applications/:id/documents', auth, upload.single('document'), asyncH(async (req, res) => {
  const applicationId = req.params.id;
  const appRow = await get('SELECT * FROM applications WHERE id = ?', [applicationId]);
  if (!appRow) throw new ApiError(404, 'Application not found');
  if (req.user.role === 'student' && appRow.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  if (!req.file) throw new ApiError(400, 'No document uploaded');
  const docId = 'DOC' + Date.now() + Math.floor(Math.random()*1000);
  const captured = req.body.capturedFromCamera === 'true' || req.body.capturedFromCamera === '1' ? 1 : 0;
  await run(`INSERT INTO application_documents (id,applicationId,studentId,filename,originalName,mimeType,capturedFromCamera,uploadedAt,verification_status) VALUES (?,?,?,?,?,?,?,?,?)`,
    [docId, applicationId, appRow.studentId, req.file.filename, req.file.originalname, req.file.mimetype, captured, new Date().toISOString(), 'Pending']);
  await audit(req.user.username, 'upload', 'application_document', docId, { applicationId }, req);
  eventsBus.emit('document:uploaded', { applicationId, docId });
  res.status(201).json({ id: docId, applicationId, filename: req.file.filename, originalName: req.file.originalname, url: storage.url(req.file.filename), capturedFromCamera: !!captured, verification_status: 'Pending' });
}));

app.get('/api/applications/:id/documents', auth, asyncH(async (req, res) => {
  const applicationId = req.params.id;
  const appRow = await get('SELECT * FROM applications WHERE id = ?', [applicationId]);
  if (!appRow) throw new ApiError(404, 'Application not found');
  if (req.user.role === 'student' && appRow.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  const docs = await all('SELECT * FROM application_documents WHERE applicationId = ? ORDER BY uploadedAt DESC', [applicationId]);
  res.json(docs.map(d => ({...parseRow(d), url: storage.url(d.filename)})));
}));

app.patch('/api/application-documents/:id/verify', auth, requireRole('admin','hod'), asyncH(async (req, res) => {
  const doc = await get('SELECT * FROM application_documents WHERE id = ?', [req.params.id]);
  if (!doc) throw new ApiError(404, 'Document not found');
  const status = req.body?.verification_status || 'Verified';
  const note = req.body?.verification_note || '';
  await run(`UPDATE application_documents SET verification_status=?, verification_note=?, verified_by=? WHERE id=?`, [status, note, req.user.username, req.params.id]);
  await audit(req.user.username, 'verify', 'application_document', req.params.id, { status, note }, req);
  res.json({ ok: true });
}));

app.get('/api/uploads/:filename', auth, asyncH(async (req, res) => {
  const filename = path.basename(req.params.filename);
  const doc = await get('SELECT * FROM application_documents WHERE filename = ?', [filename]);
  if (!doc) throw new ApiError(404, 'File not found');
  if (req.user.role === 'student' && doc.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  const full = storage.resolve(filename);
  if (!fs.existsSync(full)) throw new ApiError(404, 'File missing');
  res.sendFile(full);
}));

// ---- Student progress ----
app.post('/api/student-progress', auth, requireRole('admin','teacher','hod'), asyncH(async (req, res) => {
  const schema = z.object({ id: z.string().optional(), studentId: z.string().min(1), notes: z.string().min(1), category: z.string().optional(), date: z.string().optional(), attachment: z.string().optional().nullable() });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid progress payload', parsed.error.flatten());
  const p = parsed.data;
  const id = p.id || ('PRG' + Date.now() + Math.floor(Math.random()*1000));
  const record = { id, studentId: p.studentId, updatedBy: req.user.name || req.user.username, role: req.user.role, category: p.category || 'General', notes: p.notes, date: p.date || new Date().toISOString().slice(0,10), attachment: p.attachment || null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const existing = await get('SELECT id FROM student_progress WHERE id = ?', [id]);
  if (existing) await run('UPDATE student_progress SET studentId=?,updatedBy=?,role=?,category=?,notes=?,date=?,attachment=?,updated_at=? WHERE id=?',[record.studentId,record.updatedBy,record.role,record.category,record.notes,record.date,record.attachment,record.updated_at,id]);
  else await run('INSERT INTO student_progress (id,studentId,updatedBy,role,category,notes,date,attachment,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)',[record.id,record.studentId,record.updatedBy,record.role,record.category,record.notes,record.date,record.attachment,record.created_at,record.updated_at]);
  await notifications.createNotification({ userId: record.studentId, role: 'student', title: 'Progress Updated', message: `${record.category}: ${record.notes.slice(0,80)}`, type: 'progress', entity: 'student_progress', entityId: id });
  await audit(req.user.username, 'progress-update', 'student', record.studentId, { id }, req);
  eventsBus.emit('student:progress', { studentId: record.studentId, id });
  res.json(record);
}));

app.get('/api/students/:id/progress', auth, asyncH(async (req, res) => {
  if (req.user.role === 'student' && req.user.ref_id !== req.params.id) throw new ApiError(403, 'Forbidden');
  const rows = await all('SELECT * FROM student_progress WHERE studentId = ? AND (deleted_at IS NULL OR deleted_at = "") ORDER BY date DESC, rowid DESC', [req.params.id]);
  res.json(rows);
}));

// ---- Student assignments (homework / tasks) ----
async function loadStudentAssignment(id) {
  const row = await get('SELECT * FROM student_assignments WHERE id = ?', [id]);
  if (!row || row.deleted_at) throw new ApiError(404, 'Assignment not found');
  return row;
}

app.post('/api/student-assignments/bulk', auth, requireRole('admin','teacher','hod'), asyncH(async (req, res) => {
  const schema = z.object({
    title: z.string().min(1), description: z.string().optional(), subject: z.string().optional(),
    teacherId: z.string().optional(),
    studentIds: z.array(z.string()).optional(),
    department: z.string().optional(), course: z.string().optional(),
    semester: z.union([z.number(), z.string()]).optional(), section: z.string().optional(),
    dueDate: z.string().optional(), assignedDate: z.string().optional(),
    maxMarks: z.union([z.number(), z.string()]).optional()
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) throw new ApiError(400, 'Invalid assignment payload', parsed.error.flatten());
  const p = parsed.data;
  let teacherId = req.user.role === 'teacher' ? req.user.ref_id : (p.teacherId || req.user.ref_id || null);
  let teacherName = req.user.name || req.user.username;
  if (teacherId) {
    const t = await get('SELECT name FROM teachers WHERE id = ?', [teacherId]) || await get('SELECT name FROM faculty WHERE id = ?', [teacherId]);
    if (t && t.name) teacherName = t.name;
  }
  let students = [];
  if (Array.isArray(p.studentIds) && p.studentIds.length) {
    for (const sid of p.studentIds) {
      const s = await get('SELECT id, name, department, course, semester FROM students WHERE id = ?', [sid]);
      if (s && !s.deleted_at) students.push(s);
    }
  } else {
    const where = [`(deleted_at IS NULL OR deleted_at = '')`];
    const params = [];
    if (p.department) { where.push('department = ?'); params.push(p.department); }
    if (p.course) { where.push('course = ?'); params.push(p.course); }
    if (p.semester !== undefined && p.semester !== '') { where.push('semester = ?'); params.push(Number(p.semester)); }
    if (p.section) { where.push('section = ?'); params.push(p.section); }
    students = await all(`SELECT id, name, department, course, semester FROM students WHERE ${where.join(' AND ')}`, params);
  }
  if (!students.length) throw new ApiError(400, 'No students matched. Select students or adjust the filters.');
  if (students.length > 500) throw new ApiError(400, 'Too many students matched (limit 500). Narrow the filters.');
  if (['teacher','hod'].includes(req.user.role)) {
    const dept = await staffDepartment(req.user);
    if (dept && students.some(s => s.department && s.department !== dept)) throw new ApiError(403, 'Students must be in your department');
  }
  const now = new Date().toISOString();
  const created = [];
  for (const s of students) {
    const id = 'SA' + Date.now() + Math.floor(Math.random() * 100000) + created.length;
    const item = {
      id, title: p.title, description: p.description || '', subject: p.subject || '',
      teacherId, teacherName, studentId: s.id, studentName: s.name || s.id,
      department: p.department || s.department || null, course: p.course || s.course || null,
      semester: p.semester !== undefined && p.semester !== '' ? Number(p.semester) : (s.semester || null),
      section: p.section || null,
      assignedDate: p.assignedDate || now.slice(0, 10), dueDate: p.dueDate || null,
      maxMarks: p.maxMarks == null ? 100 : Number(p.maxMarks),
      status: 'Assigned', submission_text: null, submission_file: null, submission_file_name: null,
      submitted_at: null, late: 0, marks: null, feedback: null, graded_by: null, graded_at: null,
      assignedBy: req.user.name || req.user.username,
      created_at: now, updated_at: now
    };
    const keys = Object.keys(item);
    await run(`INSERT INTO student_assignments (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map(k => item[k]));
    await notifications.createNotification({ userId: s.id, role: 'student', title: 'New Assignment', message: `${p.title} is due ${p.dueDate || 'soon'}.`, type: 'assignment', entity: 'student_assignments', entityId: id });
    created.push(item);
  }
  await logActivity(req.user.username, 'bulk-create:student_assignments', `${created.length} assignments`);
  await audit(req.user.username, 'create', 'student_assignments', 'bulk', { count: created.length, title: p.title }, req);
  eventsBus.emit('collection:create', { name: 'student_assignments', id: created[0].id });
  res.status(201).json({ ok: true, created: created.length, items: created });
}));

app.post('/api/student-assignments/:id/submit', auth, requireRole('student'), asyncH(async (req, res) => {
  const row = await loadStudentAssignment(req.params.id);
  if (row.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  if (row.status === 'Graded') throw new ApiError(400, 'This assignment has already been graded');
  const text = String(req.body?.submissionText || '').trim();
  if (!text && !row.submission_file) throw new ApiError(400, 'Add a submission note or attach a file before submitting');
  const now = new Date().toISOString();
  const due = row.dueDate ? new Date(String(row.dueDate).slice(0, 10) + 'T23:59:59') : null;
  const late = due && new Date(now) > due ? 1 : 0;
  await run(`UPDATE student_assignments SET status='Submitted', submission_text=?, submitted_at=?, late=?, updated_at=? WHERE id=?`, [text || null, now, late, now, row.id]);
  await recordStatusHistory('student_assignments', row.id, row.status, 'Submitted', req.user.username, late ? 'Submitted after due date' : '');
  if (row.teacherId) await notifications.createNotification({ userId: row.teacherId, role: 'teacher', title: 'Assignment Submitted', message: `${row.studentName || row.studentId}: ${row.title}`, type: 'assignment', entity: 'student_assignments', entityId: row.id });
  await audit(req.user.username, 'submit', 'student_assignments', row.id, { late: !!late }, req);
  eventsBus.emit('collection:update', { name: 'student_assignments', id: row.id, status: 'Submitted' });
  res.json(parseRow(await loadStudentAssignment(row.id)));
}));

app.post('/api/student-assignments/:id/file', auth, requireRole('student'), upload.single('document'), asyncH(async (req, res) => {
  const row = await loadStudentAssignment(req.params.id);
  if (row.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  if (!req.file) throw new ApiError(400, 'Choose a file to upload');
  if (row.submission_file) {
    try { const old = storage.resolve(row.submission_file); if (fs.existsSync(old)) fs.unlinkSync(old); } catch (_) {}
  }
  const now = new Date().toISOString();
  await run(`UPDATE student_assignments SET submission_file=?, submission_file_name=?, updated_at=? WHERE id=?`, [req.file.filename, req.file.originalname, now, row.id]);
  await audit(req.user.username, 'upload', 'student_assignments', row.id, { filename: req.file.originalname }, req);
  eventsBus.emit('document:uploaded', { assignmentId: row.id });
  res.json({ ok: true, filename: req.file.filename, originalName: req.file.originalname });
}));

app.get('/api/student-assignments/:id/file', auth, asyncH(async (req, res) => {
  const row = await loadStudentAssignment(req.params.id);
  await assertStudentAssignmentScope(req, row, 'read');
  if (!row.submission_file) throw new ApiError(404, 'No submitted file');
  const full = storage.resolve(row.submission_file);
  if (!fs.existsSync(full)) throw new ApiError(404, 'File missing');
  res.download(full, row.submission_file_name || path.basename(full));
}));

app.post('/api/student-assignments/:id/grade', auth, requireRole('admin','teacher','hod'), asyncH(async (req, res) => {
  const row = await loadStudentAssignment(req.params.id);
  await assertStudentAssignmentScope(req, row, 'update');
  const marksRaw = req.body?.marks;
  if (marksRaw === '' || marksRaw == null) throw new ApiError(400, 'Marks are required');
  const marks = Number(marksRaw);
  const max = Number(row.maxMarks || 100);
  if (!Number.isFinite(marks) || marks < 0 || marks > max) throw new ApiError(400, `Marks must be between 0 and ${max}`);
  const feedback = String(req.body?.feedback || '').trim();
  const now = new Date().toISOString();
  await run(`UPDATE student_assignments SET marks=?, feedback=?, graded_by=?, graded_at=?, status='Graded', updated_at=? WHERE id=?`,
    [marks, feedback || null, req.user.name || req.user.username, now, now, row.id]);
  await recordStatusHistory('student_assignments', row.id, row.status, 'Graded', req.user.username, feedback.slice(0, 200));
  await notifications.createNotification({ userId: row.studentId, role: 'student', title: 'Assignment Graded', message: `${row.title}: ${marks}/${max}`, type: 'assignment', entity: 'student_assignments', entityId: row.id });
  await audit(req.user.username, 'grade', 'student_assignments', row.id, { marks, feedback }, req);
  eventsBus.emit('collection:update', { name: 'student_assignments', id: row.id, status: 'Graded' });
  res.json(parseRow(await loadStudentAssignment(row.id)));
}));

// ---- Workflow extras ----
app.get('/api/applications/:id/history', auth, asyncH(async (req, res) => {
  const appRow = await get('SELECT * FROM applications WHERE id=?', [req.params.id]);
  if (!appRow) throw new ApiError(404, 'Not found');
  if (req.user.role === 'student' && appRow.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  const rows = await all('SELECT * FROM status_history WHERE entity=? AND entity_id=? ORDER BY id DESC', ['applications', req.params.id]);
  res.json(rows);
}));

app.get('/api/library/transactions', auth, requireRole('admin','teacher','hod'), asyncH(async (_req, res) => {
  res.json(await all('SELECT * FROM library_transactions ORDER BY created_at DESC LIMIT 200'));
}));

app.post('/api/library/transactions', auth, requireRole('admin'), asyncH(async (req, res) => {
  const schema = z.object({ book_id: z.string(), student_id: z.string().optional().nullable(), action: z.string(), due_date: z.string().optional().nullable(), fine_amount: z.number().optional(), note: z.string().optional() });
  const p = schema.parse(req.body || {});
  const id = 'LTX' + Date.now();
  await run(`INSERT INTO library_transactions (id,book_id,student_id,action,due_date,fine_amount,note,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?)`, [id,p.book_id,p.student_id||null,p.action,p.due_date||null,p.fine_amount||0,p.note||'',new Date().toISOString(),req.user.username]);
  res.status(201).json({ id, ...p });
}));

app.post('/api/attendance/corrections', auth, asyncH(async (req, res) => {
  const schema = z.object({ attendance_id: z.string(), requested_status: z.string(), reason: z.string().min(3) });
  const p = schema.parse(req.body || {});
  const att = await get('SELECT * FROM attendance WHERE id=?', [p.attendance_id]);
  if (!att) throw new ApiError(404, 'Attendance record not found');
  if (req.user.role === 'student' && att.studentId !== req.user.ref_id) throw new ApiError(403, 'Forbidden');
  const id = 'ATC' + Date.now();
  await run(`INSERT INTO attendance_corrections (id,attendance_id,student_id,requested_by,requested_status,reason,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`,
    [id,p.attendance_id,att.studentId,req.user.username,p.requested_status,p.reason,'Pending',new Date().toISOString(),new Date().toISOString()]);
  await notifications.createNotification({ role: 'admin', title: 'Attendance Correction Requested', message: `Correction requested for ${att.studentId}`, type: 'attendance', entity: 'attendance_corrections', entityId: id });
  res.status(201).json({ id, status: 'Pending' });
}));

app.get('/api/attendance/corrections', auth, requireRole('admin','teacher','hod'), asyncH(async (_req, res) => {
  res.json(await all('SELECT * FROM attendance_corrections ORDER BY created_at DESC LIMIT 200'));
}));

app.patch('/api/attendance/corrections/:id', auth, requireRole('admin','teacher','hod'), asyncH(async (req, res) => {
  const row = await get('SELECT * FROM attendance_corrections WHERE id=?', [req.params.id]);
  if (!row) throw new ApiError(404, 'Not found');
  const status = req.body?.status || 'Reviewed';
  await run(`UPDATE attendance_corrections SET status=?, reviewed_by=?, updated_at=? WHERE id=?`, [status, req.user.username, new Date().toISOString(), req.params.id]);
  if (status === 'Approved' && row.requested_status) {
    await run(`UPDATE attendance SET status=?, updated_at=? WHERE id=?`, [row.requested_status, new Date().toISOString(), row.attendance_id]);
  }
  await notifications.createNotification({ userId: row.student_id, role: 'student', title: 'Attendance Correction Update', message: `Request ${status}`, type: 'attendance', entity: 'attendance_corrections', entityId: req.params.id });
  res.json({ ok: true });
}));

// ---- Reports / exports / backup ----
function toCsv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
  return [cols.join(','), ...rows.map(r => cols.map(c => esc(Array.isArray(r[c]) ? r[c].join(';') : r[c])).join(','))].join('\n');
}
app.get('/api/reports/export/:name', auth, requireRole('admin','teacher','hod'), asyncH(async (req, res) => {
  const cfg = collections[req.params.name];
  if (!cfg) throw new ApiError(404, 'Unknown collection');
  const rows = (await all(`SELECT * FROM ${cfg.table} WHERE deleted_at IS NULL OR deleted_at='' ORDER BY rowid DESC LIMIT 5000`)).map(r=>parseRow(r,cfg.json));
  const format = (req.query.format || 'csv').toString();
  if (format === 'json') return res.json(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${req.params.name}.csv"`);
  res.send(toCsv(rows));
}));

app.post('/api/admin/backup', auth, requireRole('admin'), asyncH(async (req, res) => {
  const backupDir = path.join(config.rootDir, 'backups');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const name = `backup-${Date.now()}.db`;
  fs.copyFileSync(config.dbPath, path.join(backupDir, name));
  await audit(req.user.username, 'backup', 'database', name, {}, req);
  res.json({ ok: true, file: name, path: path.join('backups', name) });
}));

app.get('/api/admin/backups', auth, requireRole('admin'), asyncH(async (_req, res) => {
  const backupDir = path.join(config.rootDir, 'backups');
  if (!fs.existsSync(backupDir)) return res.json([]);
  const files = fs.readdirSync(backupDir).filter(f=>f.endsWith('.db')).sort().reverse();
  res.json(files);
}));

// ---- Public admissions / teacher recruitment submissions ----
app.post('/api/public/admissions/apply', asyncH(async (req, res) => {
  const b = req.body || {};
  if (!b.applicant_name || !b.email || !b.phone || !b.department || !b.course) throw new ApiError(400, 'applicant_name, email, phone, department and course are required');
  const id = 'ADM' + Date.now() + Math.floor(Math.random()*1000);
  const now = new Date().toISOString();
  await run(`INSERT INTO admission_applications (id,applicant_name,email,phone,dob,gender,address,department,course,academicYear,previous_qualification,marks,guardian_name,guardian_phone,status,submitted_at,student_id,remarks,id_card_generated,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, b.applicant_name, b.email, b.phone, b.dob||'', b.gender||'', b.address||'', b.department, b.course, b.academicYear||'', b.previous_qualification||'', b.marks||'', b.guardian_name||'', b.guardian_phone||'', 'Submitted', now, b.student_id||null, b.remarks||'', 1, now, now]);
  await notifications.createNotification({ role: 'admin', title: 'New Admission Application', message: `${b.applicant_name} applied for ${b.course} (${b.department}).`, type: 'admission', entity: 'admission_applications', entityId: id });
  eventsBus.emit('collection:create', { name: 'admission_applications', id });
  res.status(201).json({ ok: true, id, application: await get('SELECT * FROM admission_applications WHERE id=?',[id]) });
}));

app.post('/api/public/recruitment/apply', asyncH(async (req, res) => {
  const b = req.body || {};
  if (!b.applicant_name || !b.email || !b.phone || !b.department || !b.post_applied) throw new ApiError(400, 'applicant_name, email, phone, department and post_applied are required');
  const id = 'TR' + Date.now() + Math.floor(Math.random()*1000);
  const now = new Date().toISOString();
  const subjects = Array.isArray(b.subjects) ? JSON.stringify(b.subjects) : JSON.stringify(String(b.subjects||'').split(',').map(s=>s.trim()).filter(Boolean));
  await run(`INSERT INTO teacher_recruitment_applications (id,applicant_name,email,phone,dob,gender,address,department,post_applied,qualification,experience_years,subjects,expected_salary,status,submitted_at,teacher_id,remarks,joining_letter_file,joining_letter_name,joining_date,id_card_generated,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [id, b.applicant_name, b.email, b.phone, b.dob||'', b.gender||'', b.address||'', b.department, b.post_applied, b.qualification||'', Number(b.experience_years||0), subjects, b.expected_salary||'', 'Submitted', now, b.teacher_id||null, b.remarks||'', null, null, b.joining_date||null, 1, now, now]);
  await notifications.createNotification({ role: 'admin', title: 'New Teacher Recruitment Application', message: `${b.applicant_name} applied for ${b.post_applied} (${b.department}).`, type: 'recruitment', entity: 'teacher_recruitment_applications', entityId: id });
  eventsBus.emit('collection:create', { name: 'teacher_recruitment_applications', id });
  res.status(201).json({ ok: true, id, application: await get('SELECT * FROM teacher_recruitment_applications WHERE id=?',[id]) });
}));

app.post('/api/admin/teachers/:id/joining-letter', auth, requireRole('admin'), upload.single('document'), asyncH(async (req, res) => {
  const id = req.params.id;
  if (!req.file) throw new ApiError(400, 'Joining letter file required');
  const t = await get('SELECT id FROM teachers WHERE id=?', [id]);
  const f = await get('SELECT id FROM faculty WHERE id=?', [id]);
  if (!t && !f) throw new ApiError(404, 'Teacher/Faculty not found');
  const file = req.file.filename; const original = req.file.originalname;
  const now = new Date().toISOString();
  if (t) await run(`UPDATE teachers SET joining_letter_file=?, joining_letter_name=?, updated_at=? WHERE id=?`, [file, original, now, id]);
  if (f) await run(`UPDATE faculty SET joining_letter_file=?, joining_letter_name=?, updated_at=? WHERE id=?`, [file, original, now, id]);
  // also update any recruitment record linked
  await run(`UPDATE teacher_recruitment_applications SET joining_letter_file=?, joining_letter_name=?, teacher_id=?, updated_at=? WHERE teacher_id=? OR id=?`, [file, original, id, now, id, req.body?.applicationId || '']);
  await audit(req.user.username, 'upload-joining-letter', 'teacher', id, { file, original }, req);
  eventsBus.emit('collection:update', { name: t ? 'teachers' : 'faculty', id });
  res.json({ ok: true, id, file, original, url: storage.url(file) });
}));

app.post('/api/reset-demo', auth, requireRole('admin'), asyncH(async (req, res) => {
  await audit(req.user.username, 'reset-demo-request', 'system', 'db', {}, req);
  res.json({ ok: true, message: 'To fully reseed from original JSON, stop the server, delete campusconnect.db, and start again. Use /api/admin/backup before reset.' });
}));

// ---- Automation / System / Jobs ----
app.get('/api/admin/system-status', auth, requireRole('admin'), asyncH(async (_req, res) => {
  res.json(await automation.systemStatus());
}));
app.get('/api/admin/automation', auth, requireRole('admin'), asyncH(async (_req, res) => {
  res.json(automation.getState());
}));
app.post('/api/admin/automation/run', auth, requireRole('admin'), asyncH(async (req, res) => {
  const job = String(req.body?.job || '').trim();
  if (!job) throw new ApiError(400, 'job is required');
  const result = await automation.runJob(job, { ...(req.body || {}), actor: req.user.username });
  await audit(req.user.username, 'automation-run', 'automation', job, { ok: !!result?.ok }, req);
  res.json({ ok: true, job, result });
}));
app.post('/api/admin/automation/config', auth, requireRole('admin'), asyncH(async (req, res) => {
  const cfg = automation.updateConfig(req.body || {});
  await audit(req.user.username, 'automation-config', 'automation', 'config', req.body || {}, req);
  res.json({ ok: true, config: cfg });
}));
app.post('/api/admin/auto-assign', auth, requireRole('admin'), asyncH(async (req, res) => {
  const result = await automation.autoAssignStudents({
    mode: req.body?.mode || 'department',
    teacherId: req.body?.teacherId || null,
    dryRun: !!req.body?.dryRun,
    actor: req.user.username
  });
  res.json({ ok: true, result });
}));

// ---- Swagger (spec kept in docs/openapi.json so runtime docs stay in sync) ----
const openApiSpec = require('./docs/openapi.json');
if (config.enableSwagger) app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// SPA fallback
app.use((req, res, next) => {
  if (req.path.startsWith('/api/') || req.path === '/health' || req.path === '/ready' || req.path.startsWith('/api-docs')) return next();
  if (req.method !== 'GET') return next();
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.use(errorHandler);

init().then(() => {
  // Start automation scheduler (backups, reminders, alerts, etc.)
  try { automation.start(); } catch (e) { logger.error('Automation start failed', { error: e.message }); }

  app.listen(config.port, config.host, () => {
    logger.info(`CampusConnect server running on http://${config.host}:${config.port}`);
    console.log(`CampusConnect server running on http://localhost:${config.port}`);
  });
}).catch(err => {
  logger.error('Failed to initialize database', { error: err.message, stack: err.stack });
  console.error('Failed to initialize database', err);
  process.exit(1);
});
