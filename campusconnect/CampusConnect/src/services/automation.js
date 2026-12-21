const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config/env');
const logger = require('../utils/logger');
const { run, get, all } = require('../../db');
const notifications = require('./notifications');
const { audit } = require('./audit');
const eventsBus = require('./eventsBus');

const runtime = {
  started: false,
  timers: [],
  lastRun: {},
  lastResult: {},
  config: {
    enabled: process.env.AUTOMATION_ENABLED !== 'false',
    autoBackup: process.env.AUTO_BACKUP_ENABLED !== 'false',
    backupIntervalMs: Math.max(15, parseInt(process.env.AUTO_BACKUP_INTERVAL_MIN || '360', 10)) * 60 * 1000,
    backupRetention: Math.max(1, parseInt(process.env.AUTO_BACKUP_RETENTION || '20', 10)),
    remindersIntervalMs: Math.max(5, parseInt(process.env.REMINDERS_INTERVAL_MIN || '60', 10)) * 60 * 1000,
    alertsIntervalMs: Math.max(10, parseInt(process.env.ALERTS_INTERVAL_MIN || '180', 10)) * 60 * 1000,
    lowAttendanceThreshold: Math.max(1, Math.min(100, parseInt(process.env.LOW_ATTENDANCE_THRESHOLD || '75', 10))),
    dueSoonDays: Math.max(0, parseInt(process.env.DUE_SOON_DAYS || '2', 10)),
    applicationDeadlineDays: Math.max(0, parseInt(process.env.APPLICATION_DEADLINE_DAYS || '3', 10)),
  },
  stats: { runs: 0, successes: 0, failures: 0 }
};

function isoDaysFromNow(days) {
  return new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().slice(0, 10);
}
function nowIso() { return new Date().toISOString(); }

async function createBackup(trigger = 'auto', actor = 'system') {
  const job = 'auto_backup';
  runtime.lastRun[job] = nowIso();
  try {
    const backupDir = path.join(config.rootDir, 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const name = `backup-${Date.now()}-${trigger}.db`;
    fs.copyFileSync(config.dbPath, path.join(backupDir, name));
    // retention
    const files = fs.readdirSync(backupDir).filter(f => f.endsWith('.db')).map(f => ({ f, p: path.join(backupDir, f), t: fs.statSync(path.join(backupDir, f)).mtimeMs })).sort((a,b)=>b.t-a.t);
    const toDelete = files.slice(runtime.config.backupRetention);
    toDelete.forEach(x => { try { fs.unlinkSync(x.p); } catch (_) {} });
    runtime.lastResult[job] = { ok: true, file: name, deleted: toDelete.length, at: nowIso() };
    await audit(actor, 'auto-backup', 'database', name, { trigger, deleted: toDelete.length }, null);
    eventsBus.emit('automation:backup', { file: name, trigger });
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    logger.error('Auto-backup failed', { error: e.message });
    throw e;
  }
}

async function libraryDueReminders() {
  const job = 'library_due_reminders';
  runtime.lastRun[job] = nowIso();
  try {
    const soon = isoDaysFromNow(runtime.config.dueSoonDays);
    const today = isoDaysFromNow(0);
    const books = await all(`SELECT id,title,issuedTo,dueDate FROM books WHERE status='Issued' AND issuedTo IS NOT NULL AND dueDate IS NOT NULL AND dueDate <= ?`, [soon]);
    let created = 0;
    for (const b of books.slice(0, 100)) {
      const overdue = b.dueDate < today;
      await notifications.createNotification({
        userId: b.issuedTo,
        role: 'student',
        title: overdue ? 'Library Book Overdue' : 'Library Book Due Soon',
        message: `${b.title} is ${overdue ? 'overdue' : 'due'} on ${b.dueDate}. Please return/renew it.`,
        type: 'library', entity: 'books', entityId: b.id
      });
      created++;
    }
    runtime.lastResult[job] = { ok: true, checked: books.length, notified: created, at: nowIso() };
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    throw e;
  }
}

async function applicationDeadlineReminders() {
  const job = 'application_deadline_reminders';
  runtime.lastRun[job] = nowIso();
  try {
    const soon = isoDaysFromNow(runtime.config.applicationDeadlineDays);
    const today = isoDaysFromNow(0);
    const opps = await all(`SELECT id,company,title,deadline,type FROM internships WHERE deadline IS NOT NULL AND deadline >= ? AND deadline <= ?`, [today, soon]);
    let notified = 0;
    for (const o of opps) {
      await notifications.createNotification({
        role: 'student',
        title: 'Opportunity Deadline Approaching',
        message: `${o.company} - ${o.title} (${o.type || 'Opportunity'}) deadline is ${o.deadline}.`,
        type: 'placement', entity: 'internships', entityId: o.id
      });
      notified++;
    }
    runtime.lastResult[job] = { ok: true, opportunities: opps.length, notified, at: nowIso() };
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    throw e;
  }
}

async function pendingItemsReminders() {
  const job = 'pending_items_reminders';
  runtime.lastRun[job] = nowIso();
  try {
    const pendingDocs = await all(`SELECT COUNT(*) as c FROM application_documents WHERE verification_status IS NULL OR verification_status='' OR verification_status='Pending'`);
    const pendingCorrections = await all(`SELECT COUNT(*) as c FROM attendance_corrections WHERE status IS NULL OR status='' OR status='Pending'`);
    const docs = (pendingDocs[0] && pendingDocs[0].c) || 0;
    const corr = (pendingCorrections[0] && pendingCorrections[0].c) || 0;
    if (docs > 0) await notifications.createNotification({ role: 'admin', title: 'Pending Document Verifications', message: `${docs} application document(s) are pending verification.`, type: 'workflow', entity: 'application_documents' });
    if (corr > 0) await notifications.createNotification({ role: 'admin', title: 'Pending Attendance Corrections', message: `${corr} attendance correction request(s) need review.`, type: 'workflow', entity: 'attendance_corrections' });
    runtime.lastResult[job] = { ok: true, pendingDocuments: docs, pendingCorrections: corr, at: nowIso() };
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    throw e;
  }
}

async function lowAttendanceAlerts() {
  const job = 'low_attendance_alerts';
  runtime.lastRun[job] = nowIso();
  try {
    const threshold = runtime.config.lowAttendanceThreshold;
    const rows = await all(`SELECT studentId,
      SUM(CASE WHEN status='Present' THEN 1 ELSE 0 END) as present,
      COUNT(*) as total
      FROM attendance
      WHERE (deleted_at IS NULL OR deleted_at='') AND studentId IS NOT NULL AND studentId <> ''
      GROUP BY studentId
      HAVING total >= 3`);
    let alerted = 0;
    const flagged = [];
    for (const r of rows) {
      const pct = r.total ? Math.round((r.present / r.total) * 100) : 0;
      if (pct < threshold) {
        flagged.push({ studentId: r.studentId, attendance: pct, present: r.present, total: r.total });
        await notifications.createNotification({ userId: r.studentId, role: 'student', title: 'Low Attendance Alert', message: `Your attendance is ${pct}% (${r.present}/${r.total}). Minimum recommended: ${threshold}%.`, type: 'attendance', entity: 'attendance', entityId: r.studentId });
        alerted++;
      }
    }
    if (flagged.length) {
      const top = flagged.slice(0, 10).map(f => `${f.studentId}:${f.attendance}%`).join(', ');
      await notifications.createNotification({ role: 'admin', title: 'Low Attendance Summary', message: `${flagged.length} student(s) below ${threshold}% attendance. ${top}${flagged.length>10?' ...':''}`, type: 'attendance', entity: 'attendance' });
      await notifications.createNotification({ role: 'faculty', title: 'Low Attendance Summary', message: `${flagged.length} student(s) below ${threshold}% attendance. Review assigned students and plan interventions.`, type: 'attendance', entity: 'attendance' });
    }
    runtime.lastResult[job] = { ok: true, threshold, studentsChecked: rows.length, flagged: flagged.length, at: nowIso(), sample: flagged.slice(0, 20) };
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    throw e;
  }
}

async function autoAssignStudents({ mode = 'department', teacherId = null, dryRun = false, actor = 'system' } = {}) {
  const job = 'auto_assign_students';
  runtime.lastRun[job] = nowIso();
  try {
    const teachers = (await all(`SELECT * FROM teachers WHERE deleted_at IS NULL OR deleted_at=''`))
      .concat(await all(`SELECT * FROM faculty WHERE deleted_at IS NULL OR deleted_at=''`));
    const uniqTeachers = [];
    const seen = new Set();
    teachers.forEach(t => { if (t && t.id && !seen.has(t.id)) { seen.add(t.id); uniqTeachers.push(t); } });
    const students = await all(`SELECT * FROM students WHERE deleted_at IS NULL OR deleted_at=''`);
    const existing = await all(`SELECT teacherId, studentId FROM teacher_assignments WHERE deleted_at IS NULL OR deleted_at=''`);
    const existingSet = new Set(existing.map(e => `${e.teacherId}::${e.studentId}`));
    let candidates = uniqTeachers;
    if (teacherId) candidates = uniqTeachers.filter(t => t.id === teacherId);
    const created = [];
    for (const t of candidates) {
      const dept = t.department;
      const pool = students.filter(s => dept ? s.department === dept : false);
      for (const s of pool) {
        const key = `${t.id}::${s.id}`;
        if (existingSet.has(key)) continue;
        const id = 'ASN' + Date.now() + Math.floor(Math.random()*100000) + created.length;
        const payload = { id, teacherId: t.id, teacherName: t.name, studentId: s.id, studentName: s.name, department: s.department || dept || '', course: s.course || '', semester: s.semester || null, subject: (t.subjects && JSON.parseSafe ? null : null), section: '', status: 'Active', notes: 'Auto-assigned by department rule', assignedBy: actor, created_at: nowIso(), updated_at: nowIso() };
        // subjects may be stored as JSON string in teachers table; best-effort
        let subjects = [];
        try { subjects = typeof t.subjects === 'string' ? JSON.parse(t.subjects || '[]') : (t.subjects || []); } catch { subjects = []; }
        payload.subject = Array.isArray(subjects) && subjects.length ? subjects[0] : '';
        if (!dryRun) {
          await run(`INSERT INTO teacher_assignments (id,teacherId,teacherName,studentId,studentName,department,course,semester,subject,section,status,notes,assignedBy,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [payload.id,payload.teacherId,payload.teacherName,payload.studentId,payload.studentName,payload.department,payload.course,payload.semester,payload.subject,payload.section,payload.status,payload.notes,payload.assignedBy,payload.created_at,payload.updated_at]);
        }
        existingSet.add(key);
        created.push({ teacherId: t.id, studentId: s.id, department: payload.department });
      }
    }
    if (!dryRun && created.length) {
      await audit(actor, 'auto-assign', 'teacher_assignments', mode, { created: created.length, teacherId: teacherId || null }, null);
      eventsBus.emit('collection:create', { name: 'teacher_assignments', id: 'auto-assign' });
      await notifications.createNotification({ role: 'admin', title: 'Auto-Assignment Completed', message: `${created.length} teacher-student assignment(s) created using ${mode} rule.`, type: 'automation', entity: 'teacher_assignments' });
    }
    runtime.lastResult[job] = { ok: true, mode, dryRun, teacherId: teacherId || null, created: created.length, sample: created.slice(0, 20), at: nowIso() };
    runtime.stats.successes++; runtime.stats.runs++;
    return runtime.lastResult[job];
  } catch (e) {
    runtime.lastResult[job] = { ok: false, error: e.message, at: nowIso() };
    runtime.stats.failures++; runtime.stats.runs++;
    throw e;
  }
}

async function systemStatus() {
  const backupDir = path.join(config.rootDir, 'backups');
  let backupFiles = [];
  try { if (fs.existsSync(backupDir)) backupFiles = fs.readdirSync(backupDir).filter(f=>f.endsWith('.db')); } catch (_) {}
  let dbSize = null, uploadCount = 0;
  try { dbSize = fs.existsSync(config.dbPath) ? fs.statSync(config.dbPath).size : null; } catch (_) {}
  try { uploadCount = fs.existsSync(config.uploadDir) ? fs.readdirSync(config.uploadDir).length : 0; } catch (_) {}
  const counts = {};
  const tables = ['students','faculty','teachers','departments','courses','attendance','books','applications','notices','events','teacher_assignments','users','notifications','audit_log'];
  for (const t of tables) {
    try { const r = await get(`SELECT COUNT(*) as c FROM ${t}`); counts[t] = (r && r.c) || 0; } catch (_) { counts[t] = null; }
  }
  return {
    ok: true,
    now: nowIso(),
    uptimeSec: Math.round(process.uptime()),
    memory: process.memoryUsage(),
    env: config.env,
    db: { path: config.dbPath, sizeBytes: dbSize },
    uploads: { dir: config.uploadDir, files: uploadCount },
    backups: { dir: backupDir, count: backupFiles.length, latest: backupFiles.sort().reverse()[0] || null },
    counts,
    automation: {
      started: runtime.started,
      config: runtime.config,
      stats: runtime.stats,
      lastRun: runtime.lastRun,
      lastResult: runtime.lastResult
    }
  };
}

async function runJob(name, options = {}) {
  if (name === 'auto_backup') return createBackup(options.trigger || 'manual', options.actor || 'system');
  if (name === 'library_due_reminders') return libraryDueReminders();
  if (name === 'application_deadline_reminders') return applicationDeadlineReminders();
  if (name === 'pending_items_reminders') return pendingItemsReminders();
  if (name === 'low_attendance_alerts') return lowAttendanceAlerts();
  if (name === 'auto_assign_students') return autoAssignStudents(options);
  if (name === 'run_all_reminders') {
    const results = {};
    for (const j of ['library_due_reminders','application_deadline_reminders','pending_items_reminders','low_attendance_alerts']) {
      try { results[j] = await runJob(j, options); } catch (e) { results[j] = { ok:false, error: e.message }; }
    }
    return { ok: true, results, at: nowIso() };
  }
  throw new Error('Unknown automation job: ' + name);
}

function start() {
  if (runtime.started || !runtime.config.enabled) return runtime;
  runtime.started = true;
  logger.info('Automation scheduler started', { config: runtime.config });
  // initial delayed run
  setTimeout(() => { libraryDueReminders().catch(()=>{}); pendingItemsReminders().catch(()=>{}); }, 15000);
  setTimeout(() => { lowAttendanceAlerts().catch(()=>{}); applicationDeadlineReminders().catch(()=>{}); }, 45000);
  if (runtime.config.autoBackup) {
    runtime.timers.push(setInterval(() => { createBackup('scheduled').catch(()=>{}); }, runtime.config.backupIntervalMs));
  }
  runtime.timers.push(setInterval(() => { libraryDueReminders().catch(()=>{}); applicationDeadlineReminders().catch(()=>{}); pendingItemsReminders().catch(()=>{}); }, runtime.config.remindersIntervalMs));
  runtime.timers.push(setInterval(() => { lowAttendanceAlerts().catch(()=>{}); }, runtime.config.alertsIntervalMs));
  return runtime;
}

function stop() {
  runtime.timers.forEach(t => clearInterval(t));
  runtime.timers = [];
  runtime.started = false;
}

function getState() {
  return { started: runtime.started, config: runtime.config, stats: runtime.stats, lastRun: runtime.lastRun, lastResult: runtime.lastResult };
}

function updateConfig(patch = {}) {
  const allowed = ['enabled','autoBackup','backupIntervalMs','backupRetention','remindersIntervalMs','alertsIntervalMs','lowAttendanceThreshold','dueSoonDays','applicationDeadlineDays'];
  allowed.forEach(k => { if (k in patch && patch[k] !== undefined) runtime.config[k] = patch[k]; });
  return runtime.config;
}

module.exports = { start, stop, getState, updateConfig, runJob, systemStatus, createBackup, autoAssignStudents };
