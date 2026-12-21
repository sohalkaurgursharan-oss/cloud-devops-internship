# CampusConnect ERD (Logical)

## Core Identity & Access
- **users** (id PK, username UNIQUE, password_hash, role, name, ref_id, is_active, timestamps)
- **refresh_tokens** (id PK, username, token_hash, expires_at, revoked, created_at)
- **audit_log** (id PK, actor, role, action, entity, entity_id, details JSON, ip, request_id, created_at)
- **activity_log** (id PK, actor, action, details, created_at)

## Academic & Organization
- **students** (id PK, name, email, phone, department, course, semester, academicYear, admissionDate, status, soft-delete/timestamps)
- **faculty** (id PK, name, email, phone, department, designation, subjects JSON, experience, soft-delete/timestamps)
- **teachers** (id PK, name, email, phone, department, designation, subjects JSON, experience, status, soft-delete/timestamps)
- **departments** (id PK, name, code, hod, students, soft-delete/timestamps)
- **courses** (id PK, name, department, duration, semesters, soft-delete/timestamps)

## Attendance & Progress
- **attendance** (id PK, studentId, studentName, department, semester, subject, date, status, markedBy, session_name, correction fields, soft-delete/timestamps)
  - logical FK: `attendance.studentId -> students.id`
- **attendance_corrections** (id PK, attendance_id, student_id, requested_by, requested_status, reason, status, reviewed_by, timestamps)
  - logical FK: `attendance_corrections.attendance_id -> attendance.id`
- **student_progress** (id PK, studentId, updatedBy, role, category, notes, date, attachment, soft-delete/timestamps)
  - logical FK: `student_progress.studentId -> students.id`

## Library
- **books** (id PK, title, author, category, isbn, status, issuedTo, issueDate, dueDate, reserved_by, soft-delete/timestamps)
- **library_transactions** (id PK, book_id, student_id, action, due_date, fine_amount, note, created_at, created_by)
  - logical FKs: `library_transactions.book_id -> books.id`, `library_transactions.student_id -> students.id`

## Placements & Applications
- **internships** (id PK, type, company, title, eligibility, skills JSON, stipend, deadline, description, location, postedDate, pipeline_stage, soft-delete/timestamps)
- **applications** (id PK, opportunityId, studentId, studentName, appliedDate, status, note, review_comment, interview_date, interview_mode, eligibility_status, soft-delete/timestamps)
  - logical FKs: `applications.opportunityId -> internships.id`, `applications.studentId -> students.id`
- **application_documents** (id PK, applicationId, studentId, filename, originalName, mimeType, capturedFromCamera, uploadedAt, verification_status, verification_note, verified_by)
  - logical FKs: `application_documents.applicationId -> applications.id`, `application_documents.studentId -> students.id`
- **status_history** (id PK, entity, entity_id, old_status, new_status, changed_by, note, created_at)
  - polymorphic reference to workflow entities (e.g. applications)

## Communication & Engagement
- **notices** (id PK, title, category, important, content, publishedDate, publishedBy, soft-delete/timestamps)
- **events** (id PK, title, type, date, time, venue, description, organizer, registrations JSON, capacity, soft-delete/timestamps)
- **notifications** (id PK, user_id nullable, role nullable, title, message, type, entity, entity_id, read, created_at)

## Extended Academic & Operations Modules
- **timetable_slots** (id PK, day, startTime, endTime, subject, teacherId, teacherName, department, course, semester, section, room, academicYear, soft-delete/timestamps)
  - logical FK: `timetable_slots.teacherId -> teachers.id` (or faculty id for staff slots)
- **exams** (id PK, title, examType, subject, department, course, semester, section, examDate, startTime, endTime, maxMarks, status, published, createdBy, soft-delete/timestamps)
- **exam_results** (id PK, examId, examTitle, studentId, studentName, marks, grade, remarks, published, publishedAt, gradedBy, soft-delete/timestamps)
  - logical FKs: `exam_results.examId -> exams.id`, `exam_results.studentId -> students.id`
- **leave_requests** (id PK, applicantId, applicantName, applicantRole, department, leaveType, fromDate, toDate, reason, status, reviewedBy, reviewedAt, reviewNote, soft-delete/timestamps)
  - logical FK: `leave_requests.applicantId -> users.ref_id`
- **fee_records** (id PK, studentId, studentName, department, feeType, amount, dueDate, status, paidAmount, paymentDate, paymentMode, transactionRef, receiptNo, recordedBy, soft-delete/timestamps)
  - logical FK: `fee_records.studentId -> students.id`
- **messages** (id PK, senderId, senderName, senderRole, scope, recipientId, recipientRole, recipientDepartment, subject, body, read, readAt, parentId, soft-delete/timestamps)
  - logical FK: `messages.parentId -> messages.id`; `scope` controls user/role/department/all delivery
- **document_vault** (id PK, ownerId, ownerName, ownerRole, department, category, title, filename, originalName, mimeType, size, description, verificationStatus, verifiedBy, verifiedAt, uploadedBy, UNIQUE(ownerId, category, title), soft-delete/timestamps)
- **event_rsvps** (id PK, eventId, eventTitle, userId, userName, userRole, status, checkedIn, checkedInAt, attended, UNIQUE(eventId, userId), soft-delete/timestamps)
  - logical FK: `event_rsvps.eventId -> events.id`

## System
- **migrations** (id PK, name UNIQUE, applied_at)

## Notes
- SQLite enforces basic constraints and indexes; many relationships are managed as logical FKs in application logic for compatibility with existing seeded data.
- JSON fields are used for array-like attributes (`subjects`, `skills`, `registrations`) to preserve compatibility while remaining portable.
- Soft deletes (`deleted_at`) are used on core domain tables to support history/restore-oriented workflows.
