// Single source of truth for role powers. Used by the API and the Admin UI.
const ROLES = {
  admin: {
    label: 'Administrator',
    icon: '🛡️',
    description: 'Complete control of the campus portal: staff, students, academics, documents and system automation.',
    powers: [
      'manage_all_staff', 'manage_students', 'manage_departments', 'manage_courses',
      'manage_attendance', 'manage_assignments', 'manage_student_assignments', 'grade_student_assignments',
      'view_student_assignments', 'manage_admissions', 'manage_recruitment',
      'manage_salary', 'manage_joining_letters', 'manage_notices', 'manage_events',
      'manage_library', 'manage_placements', 'view_all_reports', 'manage_automation',
      'manage_users', 'verify_documents',
      'manage_timetable', 'view_timetable', 'manage_exams', 'view_exams',
      'manage_exam_results', 'view_exam_results', 'review_leave', 'view_leave_requests',
      'manage_fees', 'view_fee_records', 'send_messages', 'view_messages',
      'upload_documents', 'view_document_vault', 'manage_event_attendance', 'view_event_rsvps'
    ]
  },
  hod: {
    label: 'Head of Department',
    icon: '🎓',
    description: 'Department-level oversight: view and guide department students and staff, manage attendance and assignments, review salary/joining records.',
    powers: [
      'view_department_students', 'view_department_staff', 'manage_department_attendance',
      'manage_assignments', 'manage_student_assignments', 'grade_student_assignments', 'view_student_assignments',
      'view_salary', 'view_joining_letters', 'view_department_reports',
      'manage_notices', 'view_own_profile', 'view_own_salary', 'download_own_id_card',
      'download_own_joining_letter', 'verify_documents',
      'manage_timetable', 'view_timetable', 'manage_exams', 'view_exams',
      'manage_exam_results', 'view_exam_results', 'submit_leave', 'review_leave', 'view_leave_requests',
      'send_messages', 'view_messages', 'upload_documents', 'view_document_vault',
      'manage_event_attendance', 'view_event_rsvps'
    ]
  },
  teacher: {
    label: 'Teacher',
    icon: '🧑‍🏫',
    description: 'Teaching scope: view assigned students, mark attendance, manage own subjects and download own ID card, salary and joining letter.',
    powers: [
      'view_assigned_students', 'mark_attendance', 'view_own_assignments',
      'manage_student_assignments', 'grade_student_assignments', 'view_student_assignments',
      'view_own_profile', 'view_own_salary', 'download_own_id_card',
      'download_own_joining_letter', 'view_notices', 'view_own_reports',
      'manage_timetable', 'view_timetable', 'manage_exams', 'view_exams',
      'manage_exam_results', 'view_exam_results', 'submit_leave', 'view_leave_requests',
      'send_messages', 'view_messages', 'upload_documents', 'view_document_vault',
      'manage_event_attendance', 'view_event_rsvps'
    ]
  },
  faculty: {
    label: 'Faculty (Staff)',
    icon: '👩‍🏫',
    description: 'Support staff: read-only academic visibility, own profile and employment documents. Cannot mark attendance or change student records.',
    powers: [
      'view_students', 'view_student_assignments', 'view_own_profile', 'view_own_salary', 'download_own_id_card',
      'download_own_joining_letter', 'view_notices', 'view_own_reports',
      'view_timetable', 'view_exams', 'view_exam_results', 'submit_leave',
      'send_messages', 'view_messages', 'upload_documents', 'view_document_vault',
      'manage_event_attendance', 'view_event_rsvps'
    ]
  },
  student: {
    label: 'Student',
    icon: '📚',
    description: 'Self-service: own profile, attendance and progress, library, opportunities, notices and events, plus own ID card.',
    powers: [
      'view_own_profile', 'view_own_attendance', 'view_own_progress', 'view_student_assignments', 'submit_student_assignments', 'apply_opportunities',
      'view_library', 'view_notices', 'register_events', 'download_own_id_card',
      'view_timetable', 'view_exams', 'view_own_results', 'submit_leave',
      'view_own_fees', 'send_messages', 'view_messages', 'upload_documents',
      'view_document_vault', 'view_event_rsvps'
    ]
  }
};

const POWER_LABELS = {
  manage_all_staff: 'Create / edit / remove all staff (Teacher, HOD, Faculty)',
  manage_students: 'Create / edit / import / remove students',
  manage_departments: 'Manage departments',
  manage_courses: 'Manage courses',
  manage_attendance: 'Manage all attendance records',
  manage_assignments: 'Create and manage teacher ↔ student assignments',
  manage_student_assignments: 'Create and assign homework/tasks to students',
  grade_student_assignments: 'Grade submitted student work with marks and feedback',
  view_student_assignments: 'View student assignment list and details',
  submit_student_assignments: 'Submit own assignments with notes and files',
  manage_admissions: 'Review admission applications and issue student IDs',
  manage_recruitment: 'Review teacher recruitment, set salary and joining details',
  manage_salary: 'View / set staff salary',
  manage_joining_letters: 'Upload and link joining letters/orders',
  manage_notices: 'Publish notices',
  manage_events: 'Manage events',
  manage_library: 'Manage library and transactions',
  manage_placements: 'Manage opportunities and applications',
  view_all_reports: 'Export and view all reports',
  manage_automation: 'Configure automation and system jobs',
  manage_users: 'Create / update portal users and role assignments',
  verify_documents: 'Verify uploaded documents',
  view_department_students: 'View students of own department',
  view_department_staff: 'View teachers/faculty of own department',
  manage_department_attendance: 'Manage attendance of own department',
  view_salary: 'View staff salary',
  view_joining_letters: 'View/download joining letters',
  view_department_reports: 'View department reports',
  view_own_profile: 'View and manage own profile',
  view_own_salary: 'View own salary',
  download_own_id_card: 'Print/download own ID card',
  download_own_joining_letter: 'Download own joining letter',
  verify_department_documents: 'Verify documents in own department',
  view_assigned_students: 'View assigned students',
  mark_attendance: 'Mark attendance for own subjects',
  view_own_assignments: 'View own assignments/subjects',
  view_notices: 'Read notices',
  view_own_reports: 'View own reports',
  view_students: 'Read-only student directory',
  view_own_attendance: 'View own attendance',
  view_own_progress: 'View own progress',
  apply_opportunities: 'Apply to placement opportunities',
  view_library: 'Browse library',
  register_events: 'Register for events',
  manage_timetable: 'Create and manage class timetable slots',
  view_timetable: 'View class timetable and schedule',
  manage_exams: 'Create and manage examinations',
  view_exams: 'View examination schedule',
  manage_exam_results: 'Record and publish exam results',
  view_exam_results: 'View exam results across the campus/department',
  view_own_results: 'View own results and grade card',
  submit_leave: 'Submit and view own leave requests',
  review_leave: 'Approve or reject leave requests',
  view_leave_requests: 'View leave requests',
  manage_fees: 'Create and manage student fee records',
  view_fee_records: 'View student fee records',
  view_own_fees: 'View own fees and payment history',
  send_messages: 'Send internal messages',
  view_messages: 'View internal messages',
  upload_documents: 'Upload documents to the vault',
  view_document_vault: 'View document vault',
  manage_event_attendance: 'Check in attendees and manage event attendance',
  view_event_rsvps: 'View event RSVPs and attendance'
};

function powers(role) {
  const r = ROLES[role];
  return r ? r.powers.slice() : [];
}

function can(user, capability) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return powers(user.role).includes(capability);
}

function publicMatrix() {
  const out = {};
  for (const [key, value] of Object.entries(ROLES)) {
    out[key] = {
      label: value.label,
      icon: value.icon,
      description: value.description,
      powers: value.powers.map(p => ({ id: p, label: POWER_LABELS[p] || p }))
    };
  }
  return out;
}

module.exports = { ROLES, POWER_LABELS, powers, can, publicMatrix };
