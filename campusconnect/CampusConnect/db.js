const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const config = require('./src/config/env');

const DB_PATH = config.dbPath;
const db = new sqlite3.Database(DB_PATH);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}

async function ensureColumn(table, column, def) {
  try { await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`); } catch (_) {}
}

async function init() {
  await run(`PRAGMA foreign_keys = ON`);
  await run(`PRAGMA journal_mode = WAL`);
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin','faculty','student','teacher','hod')),
    name TEXT NOT NULL,
    ref_id TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  // Migrate existing users table if it has older role CHECK constraint
  try {
    const uinfo = await get("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'");
    const usql = (uinfo && uinfo.sql) || '';
    if (usql && (!usql.includes("'teacher'") || !usql.includes("'hod'"))) {
      await run('PRAGMA foreign_keys = OFF');
      await run('BEGIN TRANSACTION');
      await run(`CREATE TABLE IF NOT EXISTS users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin','faculty','student','teacher','hod')),
        name TEXT NOT NULL,
        ref_id TEXT,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`);
      await run(`INSERT INTO users_new (id,username,password_hash,role,name,ref_id,is_active,created_at,updated_at)
        SELECT id,username,password_hash,role,name,ref_id,is_active,created_at,updated_at FROM users`);
      await run('DROP TABLE users');
      await run('ALTER TABLE users_new RENAME TO users');
      await run('COMMIT');
      await run('PRAGMA foreign_keys = ON');
    }
  } catch (_) { try { await run('ROLLBACK'); } catch(__) {} try { await run('PRAGMA foreign_keys = ON'); } catch(__) {} }
  await run(`CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, department TEXT, course TEXT,
    semester INTEGER, academicYear TEXT, admissionDate TEXT, status TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS faculty (
    id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, department TEXT, designation TEXT,
    subjects TEXT, experience INTEGER,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS departments (id TEXT PRIMARY KEY, name TEXT, code TEXT, hod TEXT, students INTEGER, deleted_at TEXT, created_at TEXT, updated_at TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, name TEXT, department TEXT, duration TEXT, semesters INTEGER, deleted_at TEXT, created_at TEXT, updated_at TEXT)`);
  await run(`CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY, studentId TEXT, studentName TEXT, department TEXT, semester INTEGER,
    subject TEXT, date TEXT, status TEXT, markedBy TEXT, session_name TEXT, correction_status TEXT, correction_note TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS books (
    id TEXT PRIMARY KEY, title TEXT, author TEXT, category TEXT, isbn TEXT, status TEXT,
    issuedTo TEXT, issueDate TEXT, dueDate TEXT, reserved_by TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS internships (
    id TEXT PRIMARY KEY, type TEXT, company TEXT, title TEXT, eligibility TEXT, skills TEXT,
    stipend TEXT, deadline TEXT, description TEXT, location TEXT, postedDate TEXT, pipeline_stage TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY, opportunityId TEXT, studentId TEXT, studentName TEXT, appliedDate TEXT, status TEXT,
    note TEXT, review_comment TEXT, interview_date TEXT, interview_mode TEXT, eligibility_status TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS notices (
    id TEXT PRIMARY KEY, title TEXT, category TEXT, important INTEGER, content TEXT, publishedDate TEXT, publishedBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY, title TEXT, type TEXT, date TEXT, time TEXT, venue TEXT, description TEXT, organizer TEXT, registrations TEXT,
    capacity INTEGER, deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS teachers (
    id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, department TEXT, designation TEXT, subjects TEXT, experience INTEGER, status TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS student_progress (
    id TEXT PRIMARY KEY, studentId TEXT, updatedBy TEXT, role TEXT, category TEXT, notes TEXT, date TEXT, attachment TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS application_documents (
    id TEXT PRIMARY KEY, applicationId TEXT, studentId TEXT, filename TEXT, originalName TEXT, mimeType TEXT, capturedFromCamera INTEGER, uploadedAt TEXT,
    verification_status TEXT, verification_note TEXT, verified_by TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS admission_applications (
    id TEXT PRIMARY KEY, applicant_name TEXT, email TEXT, phone TEXT, dob TEXT, gender TEXT, address TEXT,
    department TEXT, course TEXT, academicYear TEXT, previous_qualification TEXT, marks TEXT, guardian_name TEXT, guardian_phone TEXT,
    status TEXT DEFAULT 'Submitted', submitted_at TEXT, student_id TEXT, remarks TEXT, id_card_generated INTEGER DEFAULT 0,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS teacher_recruitment_applications (
    id TEXT PRIMARY KEY, applicant_name TEXT, email TEXT, phone TEXT, dob TEXT, gender TEXT, address TEXT,
    department TEXT, post_applied TEXT, qualification TEXT, experience_years INTEGER, subjects TEXT, expected_salary TEXT,
    status TEXT DEFAULT 'Submitted', submitted_at TEXT, teacher_id TEXT, remarks TEXT, joining_letter_file TEXT, joining_letter_name TEXT, joining_date TEXT, id_card_generated INTEGER DEFAULT 0,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS activity_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT, action TEXT, details TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);
  await run(`CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT, role TEXT, action TEXT, entity TEXT, entity_id TEXT, details TEXT, ip TEXT, request_id TEXT, created_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT, role TEXT, title TEXT, message TEXT, type TEXT, entity TEXT, entity_id TEXT,
    read INTEGER DEFAULT 0, created_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT, token_hash TEXT, expires_at TEXT, revoked INTEGER DEFAULT 0, created_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity TEXT, entity_id TEXT, old_status TEXT, new_status TEXT, changed_by TEXT, note TEXT, created_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS library_transactions (
    id TEXT PRIMARY KEY,
    book_id TEXT, student_id TEXT, action TEXT, due_date TEXT, fine_amount REAL DEFAULT 0, note TEXT, created_at TEXT, created_by TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS attendance_corrections (
    id TEXT PRIMARY KEY,
    attendance_id TEXT, student_id TEXT, requested_by TEXT, requested_status TEXT, reason TEXT, status TEXT, reviewed_by TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS teacher_assignments (
    id TEXT PRIMARY KEY,
    teacherId TEXT, teacherName TEXT, studentId TEXT, studentName TEXT,
    department TEXT, course TEXT, semester INTEGER, subject TEXT, section TEXT,
    status TEXT DEFAULT 'Active', notes TEXT, assignedBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  // Student homework/task assignments with submission and grading workflow.
  await run(`CREATE TABLE IF NOT EXISTS student_assignments (
    id TEXT PRIMARY KEY,
    title TEXT, description TEXT, subject TEXT,
    teacherId TEXT, teacherName TEXT, studentId TEXT, studentName TEXT,
    department TEXT, course TEXT, semester INTEGER, section TEXT,
    assignedDate TEXT, dueDate TEXT, maxMarks REAL DEFAULT 100,
    status TEXT DEFAULT 'Assigned',
    submission_text TEXT, submission_file TEXT, submission_file_name TEXT,
    submitted_at TEXT, late INTEGER DEFAULT 0,
    marks REAL, feedback TEXT, graded_by TEXT, graded_at TEXT,
    assignedBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  // ---- Extended academic & operations modules ----
  await run(`CREATE TABLE IF NOT EXISTS timetable_slots (
    id TEXT PRIMARY KEY, day TEXT, startTime TEXT, endTime TEXT, subject TEXT,
    teacherId TEXT, teacherName TEXT, department TEXT, course TEXT, semester INTEGER,
    section TEXT, room TEXT, academicYear TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY, title TEXT, examType TEXT, subject TEXT,
    department TEXT, course TEXT, semester INTEGER, section TEXT,
    examDate TEXT, startTime TEXT, endTime TEXT, maxMarks REAL DEFAULT 100,
    status TEXT DEFAULT 'Scheduled', published INTEGER DEFAULT 0, createdBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS exam_results (
    id TEXT PRIMARY KEY, examId TEXT, examTitle TEXT, studentId TEXT, studentName TEXT,
    marks REAL, grade TEXT, remarks TEXT, published INTEGER DEFAULT 0, publishedAt TEXT, gradedBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS leave_requests (
    id TEXT PRIMARY KEY, applicantId TEXT, applicantName TEXT, applicantRole TEXT,
    department TEXT, leaveType TEXT, fromDate TEXT, toDate TEXT, reason TEXT,
    status TEXT DEFAULT 'Pending', reviewedBy TEXT, reviewedAt TEXT, reviewNote TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS fee_records (
    id TEXT PRIMARY KEY, studentId TEXT, studentName TEXT, department TEXT,
    feeType TEXT, amount REAL DEFAULT 0, dueDate TEXT, status TEXT DEFAULT 'Pending',
    paidAmount REAL DEFAULT 0, paymentDate TEXT, paymentMode TEXT, transactionRef TEXT,
    receiptNo TEXT, recordedBy TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, senderId TEXT, senderName TEXT, senderRole TEXT,
    scope TEXT DEFAULT 'user', recipientId TEXT, recipientRole TEXT, recipientDepartment TEXT,
    subject TEXT, body TEXT, read INTEGER DEFAULT 0, readAt TEXT, parentId TEXT,
    deleted_at TEXT, created_at TEXT, updated_at TEXT
  )`);
  await run(`CREATE TABLE IF NOT EXISTS document_vault (
    id TEXT PRIMARY KEY, ownerId TEXT, ownerName TEXT, ownerRole TEXT, department TEXT,
    category TEXT, title TEXT, filename TEXT, originalName TEXT, mimeType TEXT, size INTEGER,
    description TEXT, verificationStatus TEXT DEFAULT 'Pending', verifiedBy TEXT, verifiedAt TEXT,
    uploadedBy TEXT, deleted_at TEXT, created_at TEXT, updated_at TEXT,
    UNIQUE(ownerId, category, title)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS event_rsvps (
    id TEXT PRIMARY KEY, eventId TEXT, eventTitle TEXT, userId TEXT, userName TEXT, userRole TEXT,
    status TEXT DEFAULT 'Going', checkedIn INTEGER DEFAULT 0, checkedInAt TEXT, attended INTEGER DEFAULT 0,
    deleted_at TEXT, created_at TEXT, updated_at TEXT,
    UNIQUE(eventId, userId)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    applied_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  // Backfill columns for existing DBs
  const extras = [
    ['users','is_active','INTEGER DEFAULT 1'],['users','updated_at','TEXT'],
    ['students','deleted_at','TEXT'],['students','created_at','TEXT'],['students','updated_at','TEXT'],
    ['faculty','deleted_at','TEXT'],['faculty','created_at','TEXT'],['faculty','updated_at','TEXT'],
    ['departments','deleted_at','TEXT'],['departments','created_at','TEXT'],['departments','updated_at','TEXT'],
    ['courses','deleted_at','TEXT'],['courses','created_at','TEXT'],['courses','updated_at','TEXT'],
    ['attendance','session_name','TEXT'],['attendance','correction_status','TEXT'],['attendance','correction_note','TEXT'],['attendance','deleted_at','TEXT'],['attendance','created_at','TEXT'],['attendance','updated_at','TEXT'],
    ['books','reserved_by','TEXT'],['books','deleted_at','TEXT'],['books','created_at','TEXT'],['books','updated_at','TEXT'],
    ['internships','pipeline_stage','TEXT'],['internships','deleted_at','TEXT'],['internships','created_at','TEXT'],['internships','updated_at','TEXT'],
    ['applications','note','TEXT'],['applications','review_comment','TEXT'],['applications','interview_date','TEXT'],['applications','interview_mode','TEXT'],['applications','eligibility_status','TEXT'],['applications','deleted_at','TEXT'],['applications','created_at','TEXT'],['applications','updated_at','TEXT'],
    ['notices','deleted_at','TEXT'],['notices','created_at','TEXT'],['notices','updated_at','TEXT'],
    ['events','capacity','INTEGER'],['events','deleted_at','TEXT'],['events','created_at','TEXT'],['events','updated_at','TEXT'],
    ['teachers','deleted_at','TEXT'],['teachers','created_at','TEXT'],['teachers','updated_at','TEXT'],
    ['student_progress','deleted_at','TEXT'],['student_progress','created_at','TEXT'],['student_progress','updated_at','TEXT'],
    ['application_documents','verification_status','TEXT'],['application_documents','verification_note','TEXT'],['application_documents','verified_by','TEXT'],
    ['teacher_assignments','teacherId','TEXT'],['teacher_assignments','teacherName','TEXT'],['teacher_assignments','studentId','TEXT'],['teacher_assignments','studentName','TEXT'],
    ['teacher_assignments','department','TEXT'],['teacher_assignments','course','TEXT'],['teacher_assignments','semester','INTEGER'],['teacher_assignments','subject','TEXT'],['teacher_assignments','section','TEXT'],
    ['teacher_assignments','status','TEXT DEFAULT "Active"'],['teacher_assignments','notes','TEXT'],['teacher_assignments','assignedBy','TEXT'],['teacher_assignments','deleted_at','TEXT'],['teacher_assignments','created_at','TEXT'],['teacher_assignments','updated_at','TEXT'],
    ['student_assignments','title','TEXT'],['student_assignments','description','TEXT'],['student_assignments','subject','TEXT'],
    ['student_assignments','teacherId','TEXT'],['student_assignments','teacherName','TEXT'],['student_assignments','studentId','TEXT'],['student_assignments','studentName','TEXT'],
    ['student_assignments','department','TEXT'],['student_assignments','course','TEXT'],['student_assignments','semester','INTEGER'],['student_assignments','section','TEXT'],
    ['student_assignments','assignedDate','TEXT'],['student_assignments','dueDate','TEXT'],['student_assignments','maxMarks','REAL DEFAULT 100'],
    ['student_assignments','status','TEXT DEFAULT "Assigned"'],['student_assignments','submission_text','TEXT'],['student_assignments','submission_file','TEXT'],['student_assignments','submission_file_name','TEXT'],
    ['student_assignments','submitted_at','TEXT'],['student_assignments','late','INTEGER DEFAULT 0'],['student_assignments','marks','REAL'],['student_assignments','feedback','TEXT'],['student_assignments','graded_by','TEXT'],['student_assignments','graded_at','TEXT'],['student_assignments','assignedBy','TEXT'],
    ['student_assignments','deleted_at','TEXT'],['student_assignments','created_at','TEXT'],['student_assignments','updated_at','TEXT'],
    ['teachers','salary','TEXT'],['teachers','salary_currency','TEXT'],['teachers','joining_date','TEXT'],['teachers','joining_letter_file','TEXT'],['teachers','joining_letter_name','TEXT'],['teachers','employee_code','TEXT'],['teachers','post_applied','TEXT'],
    ['faculty','salary','TEXT'],['faculty','salary_currency','TEXT'],['faculty','joining_date','TEXT'],['faculty','joining_letter_file','TEXT'],['faculty','joining_letter_name','TEXT'],['faculty','employee_code','TEXT'],['faculty','post_applied','TEXT'],['faculty','status','TEXT DEFAULT "Active"'],
    ['admission_applications','status','TEXT'],['admission_applications','student_id','TEXT'],['admission_applications','remarks','TEXT'],['admission_applications','deleted_at','TEXT'],['admission_applications','created_at','TEXT'],['admission_applications','updated_at','TEXT'],['admission_applications','submitted_at','TEXT'],['admission_applications','id_card_generated','INTEGER DEFAULT 0'],
    ['teacher_recruitment_applications','status','TEXT'],['teacher_recruitment_applications','teacher_id','TEXT'],['teacher_recruitment_applications','remarks','TEXT'],['teacher_recruitment_applications','joining_letter_file','TEXT'],['teacher_recruitment_applications','joining_letter_name','TEXT'],['teacher_recruitment_applications','joining_date','TEXT'],['teacher_recruitment_applications','deleted_at','TEXT'],['teacher_recruitment_applications','created_at','TEXT'],['teacher_recruitment_applications','updated_at','TEXT'],['teacher_recruitment_applications','submitted_at','TEXT'],['teacher_recruitment_applications','id_card_generated','INTEGER DEFAULT 0'],['teacher_recruitment_applications','subjects','TEXT'],
  ];
  for (const [t,c,d] of extras) await ensureColumn(t,c,d);

  // Indexes
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_students_dept ON students(department)',
    'CREATE INDEX IF NOT EXISTS idx_students_sem ON students(semester)',
    'CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)',
    'CREATE INDEX IF NOT EXISTS idx_attendance_subject ON attendance(subject)',
    'CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_applications_opp ON applications(opportunityId)',
    'CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status)',
    'CREATE INDEX IF NOT EXISTS idx_books_status ON books(status)',
    'CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(role, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at)',
    'CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at)',
    'CREATE INDEX IF NOT EXISTS idx_status_history_entity ON status_history(entity, entity_id)',
    'CREATE INDEX IF NOT EXISTS idx_library_tx_book ON library_transactions(book_id)',
    'CREATE INDEX IF NOT EXISTS idx_teacher_assign_teacher ON teacher_assignments(teacherId)',
    'CREATE INDEX IF NOT EXISTS idx_teacher_assign_student ON teacher_assignments(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_teacher_assign_status ON teacher_assignments(status)',
    'CREATE INDEX IF NOT EXISTS idx_student_assign_student ON student_assignments(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_student_assign_teacher ON student_assignments(teacherId)',
    'CREATE INDEX IF NOT EXISTS idx_student_assign_status ON student_assignments(status)',
    'CREATE INDEX IF NOT EXISTS idx_student_assign_due ON student_assignments(dueDate)',
    'CREATE INDEX IF NOT EXISTS idx_student_assign_dept ON student_assignments(department)',
    'CREATE INDEX IF NOT EXISTS idx_admission_email ON admission_applications(email)',
    'CREATE INDEX IF NOT EXISTS idx_admission_status ON admission_applications(status)',
    'CREATE INDEX IF NOT EXISTS idx_teacher_recruit_status ON teacher_recruitment_applications(status)',
    'CREATE INDEX IF NOT EXISTS idx_teacher_recruit_dept ON teacher_recruitment_applications(department)',
    'CREATE INDEX IF NOT EXISTS idx_timetable_dept ON timetable_slots(department, semester, day)',
    'CREATE INDEX IF NOT EXISTS idx_exams_dept ON exams(department, semester, examDate)',
    'CREATE INDEX IF NOT EXISTS idx_exam_results_exam ON exam_results(examId)',
    'CREATE INDEX IF NOT EXISTS idx_exam_results_student ON exam_results(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_leave_status ON leave_requests(status)',
    'CREATE INDEX IF NOT EXISTS idx_leave_applicant ON leave_requests(applicantId)',
    'CREATE INDEX IF NOT EXISTS idx_fees_student ON fee_records(studentId)',
    'CREATE INDEX IF NOT EXISTS idx_fees_status ON fee_records(status)',
    'CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages(recipientId, read)',
    'CREATE INDEX IF NOT EXISTS idx_messages_scope ON messages(scope, recipientRole, recipientDepartment)',
    'CREATE INDEX IF NOT EXISTS idx_vault_owner ON document_vault(ownerId, category)',
    'CREATE INDEX IF NOT EXISTS idx_rsvp_event ON event_rsvps(eventId)',
    'CREATE INDEX IF NOT EXISTS idx_rsvp_user ON event_rsvps(userId)',
  ];
  for (const s of indexes) await run(s);

  await seedIfEmpty();
  await ensureDefaultRoleUsers();
  await ensureModuleSeedData();
}

// Self-healing demo data for the extended modules. Safe to run on every startup.
async function ensureModuleSeedData() {
  const now = new Date().toISOString();
  const count = async (table) => {
    const r = await get(`SELECT COUNT(*) c FROM ${table}`);
    return r ? r.c : 0;
  };
  const student = await get(`SELECT id, name, department, course, semester FROM students WHERE deleted_at IS NULL OR deleted_at = '' ORDER BY id LIMIT 1`);
  const student2 = await get(`SELECT id, name, department, course, semester FROM students WHERE deleted_at IS NULL OR deleted_at = '' ORDER BY id LIMIT 1 OFFSET 1`);
  const teacher = await get(`SELECT id, name, department FROM teachers WHERE deleted_at IS NULL OR deleted_at = '' ORDER BY id LIMIT 1`);
  const hod = await get(`SELECT id, name, department FROM teachers WHERE id = 'HOD001'`);
  const event = await get(`SELECT id, title FROM events WHERE deleted_at IS NULL OR deleted_at = '' ORDER BY id LIMIT 1`);
  const dept = (student && student.department) || 'Computer Science';
  const course = (student && student.course) || 'B.Tech CSE';
  const sem = (student && student.semester) || 6;
  const tid = teacher ? teacher.id : 'TCH001';
  const tname = teacher ? teacher.name : 'Demo Teacher';

  try {
    if (await count('timetable_slots') === 0) {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
      const subjects = ['Data Structures', 'Database Systems', 'Operating Systems', 'Computer Networks', 'Software Engineering'];
      const rooms = ['Lab 1', 'Room A-201', 'Lab 2', 'Room B-104', 'Seminar Hall'];
      const times = [['09:00','10:30'],['10:45','12:15'],['13:30','15:00'],['15:15','16:45'],['11:00','12:30']];
      for (let i = 0; i < days.length; i++) {
        await run(`INSERT OR IGNORE INTO timetable_slots (id,day,startTime,endTime,subject,teacherId,teacherName,department,course,semester,section,room,academicYear,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          ['TS' + String(i + 1).padStart(3, '0'), days[i], times[i][0], times[i][1], subjects[i], tid, tname, dept, course, sem, 'A', rooms[i], '2024-2025', now, now]);
      }
    }
    if (await count('exams') === 0) {
      await run(`INSERT OR IGNORE INTO exams (id,title,examType,subject,department,course,semester,section,examDate,startTime,endTime,maxMarks,status,published,createdBy,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['EXM001', 'Mid Semester Examination', 'Midterm', 'Data Structures', dept, course, sem, 'A', '2024-09-20', '10:00', '12:00', 100, 'Published', 1, 'admin', now, now]);
      await run(`INSERT OR IGNORE INTO exams (id,title,examType,subject,department,course,semester,section,examDate,startTime,endTime,maxMarks,status,published,createdBy,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['EXM002', 'End Semester Examination', 'Final', 'Database Systems', dept, course, sem, 'A', '2024-12-10', '09:00', '12:00', 100, 'Scheduled', 0, 'admin', now, now]);
    }
    if (await count('exam_results') === 0 && student) {
      await run(`INSERT OR IGNORE INTO exam_results (id,examId,examTitle,studentId,studentName,marks,grade,remarks,published,publishedAt,gradedBy,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['RES001', 'EXM001', 'Mid Semester Examination', student.id, student.name, 86, 'A', 'Strong understanding of core concepts.', 1, now, tname, now, now]);
      if (student2) {
        await run(`INSERT OR IGNORE INTO exam_results (id,examId,examTitle,studentId,studentName,marks,grade,remarks,published,publishedAt,gradedBy,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          ['RES002', 'EXM001', 'Mid Semester Examination', student2.id, student2.name, 72, 'B+', 'Good work; review graph algorithms.', 1, now, tname, now, now]);
      }
    }
    if (await count('leave_requests') === 0 && student) {
      await run(`INSERT OR IGNORE INTO leave_requests (id,applicantId,applicantName,applicantRole,department,leaveType,fromDate,toDate,reason,status,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['LV001', student.id, student.name, 'student', dept, 'Medical', '2024-10-08', '2024-10-10', 'Medical appointment and recovery.', 'Pending', now, now]);
      await run(`INSERT OR IGNORE INTO leave_requests (id,applicantId,applicantName,applicantRole,department,leaveType,fromDate,toDate,reason,status,reviewedBy,reviewedAt,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['LV002', tid, tname, 'teacher', dept, 'Casual Leave', '2024-09-25', '2024-09-25', 'Personal work.', 'Approved', 'admin', now, now, now]);
    }
    if (await count('fee_records') === 0 && student) {
      await run(`INSERT OR IGNORE INTO fee_records (id,studentId,studentName,department,feeType,amount,dueDate,status,paidAmount,paymentDate,paymentMode,receiptNo,recordedBy,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['FEE001', student.id, student.name, dept, 'Semester Fee', 35000, '2024-10-31', 'Partial', 15000, '2024-09-15', 'Online', 'RCP-1001', 'admin', now, now]);
      if (student2) {
        await run(`INSERT OR IGNORE INTO fee_records (id,studentId,studentName,department,feeType,amount,dueDate,status,paidAmount,paymentDate,paymentMode,receiptNo,recordedBy,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          ['FEE002', student2.id, student2.name, dept, 'Semester Fee', 35000, '2024-10-31', 'Paid', 35000, '2024-09-10', 'Online', 'RCP-1002', 'admin', now, now]);
      }
    }
    if (await count('messages') === 0 && student) {
      await run(`INSERT OR IGNORE INTO messages (id,senderId,senderName,senderRole,scope,recipientId,recipientRole,recipientDepartment,subject,body,read,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['MSG001', 'admin', 'System Administrator', 'admin', 'user', student.id, 'student', null, 'Welcome to CampusConnect', 'Your portal is ready. Check your timetable, results and fees regularly.', 0, now, now]);
      await run(`INSERT OR IGNORE INTO messages (id,senderId,senderName,senderRole,scope,recipientId,recipientRole,recipientDepartment,subject,body,read,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        ['MSG002', tid, tname, 'teacher', 'role', 'student', 'student', dept, 'Mid-semester exam guidance', 'Revision classes will be held in Lab 1 this Friday at 4 PM.', 0, now, now]);
    }
    if (await count('document_vault') === 0 && student) {
      const uploadDir = config.uploadDir;
      try {
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
        const seedFile = 'seed-student-handbook.txt';
        fs.writeFileSync(path.join(uploadDir, seedFile), 'CampusConnect Student Handbook\nWelcome to the campus portal.\n', 'utf8');
        await run(`INSERT OR IGNORE INTO document_vault (id,ownerId,ownerName,ownerRole,department,category,title,filename,originalName,mimeType,size,description,verificationStatus,verifiedBy,verifiedAt,uploadedBy,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          ['DOC001', student.id, student.name, 'student', dept, 'Handbook', 'Student Handbook', seedFile, 'student-handbook.txt', 'text/plain', 63, 'Orientation and campus policies.', 'Verified', 'admin', now, 'admin', now, now]);
      } catch (_) {}
    }
    if (await count('event_rsvps') === 0 && event && student) {
      await run(`INSERT OR IGNORE INTO event_rsvps (id,eventId,eventTitle,userId,userName,userRole,status,checkedIn,attended,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        ['RSVP001', event.id, event.title, student.id, student.name, 'student', 'Going', 1, 1, now, now]);
    }
    if (hod && await count('leave_requests') > 0) {
      // HOD is now able to review department leaves; no extra seed needed.
    }
  } catch (e) {
    console.error(`[db] ensureModuleSeedData: ${e.message}`);
  }
}

async function ensureDefaultRoleUsers() {
  const now = new Date().toISOString();
  const step = async (label, fn) => {
    try { await fn(); } catch (e) { console.error(`[db] ensureDefaultRoleUsers: ${label} failed: ${e.message}`); }
  };

  // Self-healing demo users: corrects role/password if a stale account exists.
  const upsertRoleUser = async (username, password, role, name) => {
    const hash = bcrypt.hashSync(password, 10);
    await run(`INSERT INTO users (username,password_hash,role,name,ref_id,is_active,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)
      ON CONFLICT(username) DO UPDATE SET password_hash=excluded.password_hash, role=excluded.role, name=excluded.name, ref_id=excluded.ref_id, is_active=1, updated_at=excluded.updated_at`,
      [username, hash, role, name, username, now, now]);
  };

  // Insert a profile using only columns that actually exist (schema differs across installs).
  const ensureProfile = async (table, profile) => {
    const cols = await all(`PRAGMA table_info(${table})`);
    const has = (c) => cols.some(x => x.name === c);
    const values = { ...profile, created_at: now, updated_at: now };
    if (has('status')) values.status = values.status || 'Active';
    const keys = Object.keys(values).filter(k => has(k));
    const placeholders = keys.map(() => '?').join(',');
    await run(`INSERT OR IGNORE INTO ${table} (${keys.join(',')}) VALUES (${placeholders})`, keys.map(k => {
      const v = values[k];
      return (k === 'subjects' && Array.isArray(v)) ? JSON.stringify(v) : v;
    }));
  };

  const hodProfile = {
    id: 'HOD001', name: 'Head of Department', email: 'hod@campusconnect.edu', phone: '9000000001',
    department: 'Computer Science', designation: 'HOD', subjects: ['Administration'], experience: 10,
    employee_code: 'EMP-HOD', salary: '75000', salary_currency: 'INR', joining_date: now.slice(0, 10)
  };
  const teacherProfile = {
    id: 'TCH001', name: 'Demo Teacher', email: 'teacher@campusconnect.edu', phone: '9000000002',
    department: 'Computer Science', designation: 'Teacher', subjects: ['Data Structures'], experience: 4,
    employee_code: 'EMP-TCH', salary: '55000', salary_currency: 'INR', joining_date: now.slice(0, 10)
  };

  await step('HOD user', () => upsertRoleUser('HOD001', 'hod123', 'hod', 'Head of Department'));
  await step('HOD faculty profile', () => ensureProfile('faculty', hodProfile));
  await step('HOD teacher profile', () => ensureProfile('teachers', hodProfile));
  await step('Teacher user', () => upsertRoleUser('TCH001', 'teacher123', 'teacher', 'Demo Teacher'));
  await step('Teacher faculty profile', () => ensureProfile('faculty', teacherProfile));
  await step('Teacher teacher profile', () => ensureProfile('teachers', teacherProfile));
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'data', file), 'utf8')); } catch { return []; }
}

async function seedIfEmpty() {
  const row = await get('SELECT COUNT(*) as c FROM students');
  if (row && row.c > 0) return; // already seeded

  const students = readJson('students.json');
  for (const s of students) await run(`INSERT OR REPLACE INTO students (id,name,email,phone,department,course,semester,academicYear,admissionDate,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, [s.id,s.name,s.email,s.phone,s.department,s.course,s.semester,s.academicYear,s.admissionDate,s.status||'Active', new Date().toISOString(), new Date().toISOString()]);
  const faculty = readJson('faculty.json');
  for (const f of faculty) await run(`INSERT OR REPLACE INTO faculty (id,name,email,phone,department,designation,subjects,experience,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`, [f.id,f.name,f.email,f.phone,f.department,f.designation,JSON.stringify(f.subjects||[]),f.experience||0, new Date().toISOString(), new Date().toISOString()]);
  const depts = readJson('departments.json');
  for (const d of depts) await run(`INSERT OR REPLACE INTO departments (id,name,code,hod,students,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`, [d.id,d.name,d.code,d.hod,d.students||0, new Date().toISOString(), new Date().toISOString()]);
  const courses = readJson('courses.json');
  for (const c of courses) await run(`INSERT OR REPLACE INTO courses (id,name,department,duration,semesters,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`, [c.id,c.name,c.department,c.duration,c.semesters, new Date().toISOString(), new Date().toISOString()]);
  const attendance = readJson('attendance.json');
  for (const a of attendance) await run(`INSERT OR REPLACE INTO attendance (id,studentId,studentName,department,semester,subject,date,status,markedBy,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [a.id,a.studentId,a.studentName,a.department,a.semester,a.subject,a.date,a.status,a.markedBy, new Date().toISOString(), new Date().toISOString()]);
  const books = readJson('books.json');
  for (const b of books) await run(`INSERT OR REPLACE INTO books (id,title,author,category,isbn,status,issuedTo,issueDate,dueDate,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [b.id,b.title,b.author,b.category,b.isbn,b.status,b.issuedTo,b.issueDate,b.dueDate, new Date().toISOString(), new Date().toISOString()]);
  const internships = readJson('internships.json');
  for (const i of internships) await run(`INSERT OR REPLACE INTO internships (id,type,company,title,eligibility,skills,stipend,deadline,description,location,postedDate,pipeline_stage,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [i.id,i.type,i.company,i.title,i.eligibility,JSON.stringify(i.skills||[]),i.stipend,i.deadline,i.description,i.location,i.postedDate,'Open', new Date().toISOString(), new Date().toISOString()]);
  const apps = readJson('applications.json');
  for (const a of apps) await run(`INSERT OR REPLACE INTO applications (id,opportunityId,studentId,studentName,appliedDate,status,eligibility_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`, [a.id,a.opportunityId,a.studentId,a.studentName,a.appliedDate,a.status,'Pending', new Date().toISOString(), new Date().toISOString()]);
  const notices = readJson('notices.json');
  for (const n of notices) await run(`INSERT OR REPLACE INTO notices (id,title,category,important,content,publishedDate,publishedBy,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`, [n.id,n.title,n.category,n.important?1:0,n.content,n.publishedDate,n.publishedBy, new Date().toISOString(), new Date().toISOString()]);
  const events = readJson('events.json');
  for (const e of events) await run(`INSERT OR REPLACE INTO events (id,title,type,date,time,venue,description,organizer,registrations,capacity,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, [e.id,e.title,e.type,e.date,e.time,e.venue,e.description,e.organizer,JSON.stringify(e.registrations||[]), 0, new Date().toISOString(), new Date().toISOString()]);

  for (const f of faculty) await run(`INSERT OR REPLACE INTO teachers (id,name,email,phone,department,designation,subjects,experience,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [f.id,f.name,f.email,f.phone,f.department,f.designation,JSON.stringify(f.subjects||[]),f.experience||0,'Active', new Date().toISOString(), new Date().toISOString()]);

  const adminHash = bcrypt.hashSync('admin123', 10);
  await run(`INSERT OR IGNORE INTO users (username,password_hash,role,name,ref_id,is_active) VALUES (?,?,?,?,?,1)`, ['admin', adminHash, 'admin', 'System Administrator', null]);
  for (const f of faculty) {
    await run(`INSERT OR IGNORE INTO users (username,password_hash,role,name,ref_id,is_active) VALUES (?,?,?,?,?,1)`, [f.id, bcrypt.hashSync('faculty123',10), 'faculty', f.name, f.id]);
  }
  for (const s of students) {
    await run(`INSERT OR IGNORE INTO users (username,password_hash,role,name,ref_id,is_active) VALUES (?,?,?,?,?,1)`, [s.id, bcrypt.hashSync('student123',10), 'student', s.name, s.id]);
  }
  await run(`INSERT INTO activity_log (actor,action,details) VALUES (?,?,?)`, ['system','seed','Initial database seeded from JSON sample data']);
  await run(`INSERT OR IGNORE INTO migrations (name) VALUES (?)`, ['0001_initial']);
  console.log('Database seeded with sample data and users.');
}

async function logActivity(actor, action, details) {
  try { await run(`INSERT INTO activity_log (actor,action,details) VALUES (?,?,?)`, [actor||'system', action, details||'']); } catch(e){}
}

module.exports = { db, run, get, all, init, logActivity, DB_PATH };
