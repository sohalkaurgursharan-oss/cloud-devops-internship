(function () {
  function winPrint(title, html) {
    const w = window.open('', '_blank');
    if (!w) { CC.toast('Popup blocked. Allow popups to print/download.', 'error'); return; }
    w.document.open();
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${CC.escapeHtml(title||'Document')}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:20px;background:#f3f4f6;color:#111827}
        .print-actions{margin-bottom:12px}
        .btn{display:inline-block;padding:8px 12px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer;margin-right:8px}
        .card-wrap{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
        .id-card{width:340px;height:210px;border-radius:14px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.12);background:#fff;border:1px solid #e5e7eb;position:relative}
        .id-head{background:linear-gradient(135deg,#1d4ed8,#0f766e);color:#fff;padding:10px 14px}
        .id-head h3{margin:0;font-size:16px;letter-spacing:.3px}
        .id-head p{margin:2px 0 0;font-size:11px;opacity:.95}
        .id-body{display:flex;gap:12px;padding:12px 14px}
        .avatar{width:64px;height:64px;border-radius:12px;background:#e0e7ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:22px;flex:0 0 64px}
        .meta{font-size:12px;line-height:1.35;flex:1}
        .meta .name{font-size:15px;font-weight:700;margin-bottom:4px}
        .row{margin:2px 0}.label{color:#475569;font-weight:600}
        .id-foot{position:absolute;left:0;right:0;bottom:0;padding:6px 14px;background:#f8fafc;border-top:1px solid #e5e7eb;font-size:10px;color:#334155;display:flex;justify-content:space-between}
        .letter{max-width:800px;margin:0 auto;background:#fff;padding:28px;border:1px solid #e5e7eb;border-radius:10px}
        .letter h1{margin:0 0 4px;font-size:22px}.muted{color:#475569}
        .hr{height:1px;background:#e5e7eb;margin:14px 0}
        table.kv{width:100%;border-collapse:collapse} table.kv td{padding:6px 4px;vertical-align:top} table.kv td:first-child{width:220px;color:#334155;font-weight:600}
        @media print {.print-actions{display:none} body{background:#fff;padding:0}}
      </style></head><body>
      <div class="print-actions"><button class="btn" onclick="window.print()">Print / Save as PDF</button><button class="btn" onclick="window.close()">Close</button></div>
      ${html}
      </body></html>`);
    w.document.close();
  }

  function idCardHtml(person, type) {
    const isStudent = type === 'student';
    const name = person.name || person.applicant_name || 'N/A';
    const id = person.id || person.student_id || person.teacher_id || person.employee_code || 'N/A';
    const dept = person.department || '-';
    const line2 = isStudent ? (person.course || '-') : (person.designation || person.post_applied || '-');
    const line3 = isStudent ? (`Sem: ${person.semester || '-'} • ${person.academicYear || person.academic_year || '-'}`) : (`Joining: ${CC.formatDate ? CC.formatDate(person.joining_date) : (person.joining_date || '-')}`);
    const line4 = isStudent ? (person.phone || '-') : (person.salary ? `${person.salary_currency || 'INR'} ${person.salary}` : (person.expected_salary || '-'));
    const footerLeft = isStudent ? 'Student ID Card' : 'Teacher/Staff ID Card';
    const footerRight = new Date().toLocaleDateString();
    return `<div class="id-card">
      <div class="id-head"><h3>CampusConnect College</h3><p>Official ${CC.escapeHtml(isStudent ? 'Student' : 'Faculty/Teacher')} Identity Card</p></div>
      <div class="id-body">
        <div class="avatar">${CC.escapeHtml(CC.initials ? CC.initials(name, 'ID') : 'ID')}</div>
        <div class="meta">
          <div class="name">${CC.escapeHtml(name)}</div>
          <div class="row"><span class="label">ID:</span> ${CC.escapeHtml(id)}</div>
          <div class="row"><span class="label">${isStudent ? 'Course' : 'Designation/Post'}:</span> ${CC.escapeHtml(line2)}</div>
          <div class="row"><span class="label">Department:</span> ${CC.escapeHtml(dept)}</div>
          <div class="row"><span class="label">${isStudent ? 'Session' : 'Joining'}:</span> ${CC.escapeHtml(line3)}</div>
          <div class="row"><span class="label">${isStudent ? 'Phone' : 'Salary'}:</span> ${CC.escapeHtml(String(line4))}</div>
        </div>
      </div>
      <div class="id-foot"><span>${CC.escapeHtml(footerLeft)}</span><span>Issued: ${CC.escapeHtml(footerRight)}</span></div>
    </div>`;
  }

  function printStudentIdCard(student) {
    winPrint(`Student ID Card - ${student.name || student.id}`, `<div class="card-wrap">${idCardHtml(student, 'student')}</div>`);
  }
  function printTeacherIdCard(teacher) {
    winPrint(`Teacher ID Card - ${teacher.name || teacher.id}`, `<div class="card-wrap">${idCardHtml(teacher, 'teacher')}</div>`);
  }

  function joiningLetterHtml(t, opts = {}) {
    const name = t.name || t.applicant_name || 'Teacher';
    const id = t.teacher_id || t.id || '-';
    const dept = t.department || '-';
    const post = t.post_applied || t.designation || 'Faculty/Teacher';
    const joining = CC.formatDate ? CC.formatDate(t.joining_date) : (t.joining_date || '-');
    const salary = t.salary ? `${t.salary_currency || 'INR'} ${t.salary}` : (t.expected_salary || '-');
    const ref = 'CC/JOIN/' + (id || 'NA') + '/' + new Date().getFullYear();
    return `<div class="letter">
      <h1>CampusConnect College</h1>
      <div class="muted">Official Joining / Appointment Order</div>
      <div class="hr"></div>
      <table class="kv">
        <tr><td>Reference No.</td><td>${CC.escapeHtml(ref)}</td></tr>
        <tr><td>Date</td><td>${CC.escapeHtml(new Date().toLocaleDateString())}</td></tr>
        <tr><td>Teacher/Employee Name</td><td>${CC.escapeHtml(name)}</td></tr>
        <tr><td>Teacher/Employee ID</td><td>${CC.escapeHtml(id)}</td></tr>
        <tr><td>Department</td><td>${CC.escapeHtml(dept)}</td></tr>
        <tr><td>Post / Designation</td><td>${CC.escapeHtml(post)}</td></tr>
        <tr><td>Joining Date</td><td>${CC.escapeHtml(joining)}</td></tr>
        <tr><td>Salary</td><td>${CC.escapeHtml(String(salary))}</td></tr>
      </table>
      <div class="hr"></div>
      <p>Dear ${CC.escapeHtml(name)},</p>
      <p>We are pleased to confirm your appointment at <strong>CampusConnect College</strong> for the post of <strong>${CC.escapeHtml(post)}</strong> in the <strong>${CC.escapeHtml(dept)}</strong> department. Your joining date is recorded as <strong>${CC.escapeHtml(joining)}</strong> and your salary/compensation details are <strong>${CC.escapeHtml(String(salary))}</strong> (subject to institutional policies and applicable terms).</p>
      <p>Please report to the administration/department office with required documents on or before the joining date. This order is linked to your teacher/employee ID and can be downloaded anytime from your portal.</p>
      <p style="margin-top:28px">Sincerely,<br><strong>Administration Office</strong><br>CampusConnect College</p>
      ${opts.note ? `<div class="hr"></div><p class="muted"><strong>Note:</strong> ${CC.escapeHtml(opts.note)}</p>` : ''}
    </div>`;
  }

  function printJoiningLetter(t, opts) {
    winPrint(`Joining Letter - ${t.name || t.id}`, joiningLetterHtml(t, opts));
  }

  window.CCCards = { winPrint, idCardHtml, printStudentIdCard, printTeacherIdCard, joiningLetterHtml, printJoiningLetter };
})();
