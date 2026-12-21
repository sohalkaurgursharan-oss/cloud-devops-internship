/**
 * Extended-module API smoke tests.
 * Set BASE_URL to run against a started server, e.g.:
 *   BASE_URL=http://localhost:3000 npm test -- --runInBand
 * Without BASE_URL these tests are skipped so local unit runs stay offline.
 */
const base = process.env.BASE_URL;

const credentials = {
  admin: { username: 'admin', password: 'admin123' },
  hod: { username: 'HOD001', password: 'hod123' },
  teacher: { username: 'TCH001', password: 'teacher123' },
  faculty: { username: 'FAC001', password: 'faculty123' },
  student: { username: 'STU2024001', password: 'student123' }
};

const studentId = 'STU2024001';
const newCollections = [
  'timetable_slots', 'exams', 'exam_results', 'leave_requests',
  'fee_records', 'messages', 'document_vault', 'event_rsvps'
];

async function login(role) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...credentials[role], role })
  });
  if (!res.ok) throw new Error(`Login failed for ${role}: ${res.status}`);
  const data = await res.json();
  return data.token || data.accessToken;
}

function headers(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function api(path, token, options = {}) {
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: token ? headers(token) : { 'Content-Type': 'application/json' }
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { res, body };
}

async function get(path, token) { return api(path, token, { method: 'GET' }); }
async function post(path, token, body) { return api(path, token, { method: 'POST', body: JSON.stringify(body || {}) }); }

(base ? describe : describe.skip)('CampusConnect extended modules', () => {
  let tokens;

  beforeAll(async () => {
    tokens = {};
    for (const role of Object.keys(credentials)) tokens[role] = await login(role);
  });

  test('admin can list every new collection', async () => {
    for (const name of newCollections) {
      const { res } = await get(`/api/collections/${name}`, tokens.admin);
      expect(res.status).toBe(200);
    }
  });

  test('student reads are scoped to the student', async () => {
    const timetable = await get('/api/collections/timetable_slots', tokens.student);
    expect(timetable.res.status).toBe(200);

    const exams = await get('/api/collections/exams', tokens.student);
    expect(exams.res.status).toBe(200);
    expect(exams.body.every(e => e.published === 1 || e.published === true)).toBe(true);

    const fees = await get('/api/collections/fee_records', tokens.student);
    expect(fees.res.status).toBe(200);
    expect(fees.body.every(f => f.studentId === studentId)).toBe(true);

    const docs = await get('/api/collections/document_vault', tokens.student);
    expect(docs.res.status).toBe(200);
    expect(docs.body.every(d => d.ownerId === studentId)).toBe(true);

    const summary = await get(`/api/fees/summary/${studentId}`, tokens.student);
    expect(summary.res.status).toBe(200);
    expect(summary.body.student.id).toBe(studentId);
  });

  test('role powers block unauthorized collection access', async () => {
    const teacherFees = await get('/api/collections/fee_records', tokens.teacher);
    expect(teacherFees.res.status).toBe(403);

    const studentExamCreate = await post('/api/collections/exams', tokens.student, { title: 'Nope' });
    expect(studentExamCreate.res.status).toBe(403);

    const facultyExamCreate = await post('/api/collections/exams', tokens.faculty, { title: 'Nope' });
    expect(facultyExamCreate.res.status).toBe(403);
  });

  test('grade cards work for staff and for the owning student', async () => {
    const staff = await get(`/api/results/grade-card/${studentId}`, tokens.admin);
    expect(staff.res.status).toBe(200);
    expect(staff.body.student.id).toBe(studentId);
    expect(staff.body.summary).toHaveProperty('percentage');

    const own = await get(`/api/results/grade-card/${studentId}`, tokens.student);
    expect(own.res.status).toBe(200);
  });

  test('messages can be sent, listed and marked read', async () => {
    const subject = `API smoke ${Date.now()}`;
    const sent = await post('/api/messages/send', tokens.admin, {
      scope: 'user', recipientId: studentId, recipientRole: 'student', subject, body: 'Smoke test message'
    });
    expect(sent.res.status).toBe(201);

    const inbox = await get('/api/collections/messages', tokens.student);
    expect(inbox.res.status).toBe(200);
    const message = inbox.body.find(m => m.id === sent.body.id);
    expect(message).toBeTruthy();

    const read = await post(`/api/messages/${encodeURIComponent(sent.body.id)}/read`, tokens.student, {});
    expect(read.res.status).toBe(200);

    const broadcast = await post('/api/messages/MSG002/read', tokens.student, {});
    expect(broadcast.res.status).toBe(200);
  });

  test('vault downloads require a token and respect ownership', async () => {
    const anonymous = await fetch(`${base}/api/documents/DOC001/download`);
    expect(anonymous.status).toBe(401);

    const res = await fetch(`${base}/api/documents/DOC001/download`, {
      headers: { Authorization: `Bearer ${tokens.student}` }
    });
    expect(res.ok).toBe(true);
    expect(Number(res.headers.get('content-length') || 0)).toBeGreaterThan(0);
  });

  test('event check-in can be reversed and restored', async () => {
    const rows = await get('/api/collections/event_rsvps', tokens.teacher);
    expect(rows.res.status).toBe(200);
    const target = rows.body.find(r => r.id === 'RSVP001') || rows.body[0];
    if (!target) return;

    const undo = await post(`/api/rsvps/${encodeURIComponent(target.id)}/checkin`, tokens.teacher, { checkedIn: false });
    expect(undo.res.status).toBe(200);
    expect(undo.body.checkedIn).toBe(false);

    const restore = await post(`/api/rsvps/${encodeURIComponent(target.id)}/checkin`, tokens.teacher, {
      checkedIn: !!target.checkedIn, attended: !!target.attended
    });
    expect(restore.res.status).toBe(200);
  });
});
