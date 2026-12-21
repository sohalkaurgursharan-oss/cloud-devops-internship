(function () {
  function calcStudentPercentage(studentId, subject) {
    let records = CCStorage.getAll("attendance").filter(a => a.studentId === studentId);
    if (subject) records = records.filter(a => a.subject === subject);
    const present = records.filter(a => a.status === "Present").length;
    return { total: records.length, present, pct: CC.percent(present, records.length) };
  }

  function renderAdmin() {
    CC.setPageTitle("Attendance Management");
    const records = CCStorage.getAll("attendance");
    const rows = records.slice(0, 100).map(a => `<tr><td>${CC.escapeHtml(a.date)}</td><td>${CC.escapeHtml(a.studentName)}</td><td>${CC.escapeHtml(a.department)}</td><td>${CC.escapeHtml(a.semester)}</td><td>${CC.escapeHtml(a.subject)}</td><td>${CC.statusBadge(a.status)}</td></tr>`).join("");
    const low = getLowAttendanceStudents();
    CC.setContent(`
      <div class="page-header"><h2>Attendance Overview</h2></div>
      <div class="grid-2 section">
        <div class="card"><div class="card-title">Summary</div>
          <p>Total records: <span class="kpi">${records.length}</span></p>
          <p>Present entries: <span class="kpi">${records.filter(r=>r.status==="Present").length}</span></p>
          <p>Students below 75%: <span class="kpi">${low.length}</span></p>
        </div>
        <div class="card"><div class="card-title">Students Below 75%</div>
          <ul class="list">${low.map(s=>`<li class="list-item"><strong>${CC.escapeHtml(s.name)}</strong> (${CC.escapeHtml(s.id)}) - ${s.pct}%</li>`).join("") || '<li class="muted">None based on current records.</li>'}</ul>
        </div>
      </div>
      <div class="card"><div class="card-header"><div class="card-title">Recent Attendance Records</div></div>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Department</th><th>Sem</th><th>Subject</th><th>Status</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6">${CC.emptyState("No attendance records")}</td></tr>`}</tbody></table></div></div>`);
  }

  function getLowAttendanceStudents() {
    const students = CCStorage.getAll("students");
    return students.map(s => {
      const p = calcStudentPercentage(s.id);
      return { ...s, pct: p.pct, total: p.total };
    }).filter(s => s.total > 0 && s.pct < 75);
  }

  function renderFacultyMark() {
    CC.setPageTitle("Mark Attendance");
    const user = CCAuth.currentUser();
    const faculty = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username));
    const departments = CCStorage.getAll("departments");
    const subjects = faculty?.subjects?.length ? faculty.subjects : ["Data Structures","Operating Systems","Web Technologies"];
    const state = { department: faculty?.department || "", semester: "", subject: subjects[0] || "", date: CC.todayISO() };

    function draw() {
      let students = CCStorage.getAll("students");
      if (state.department) students = students.filter(s => s.department === state.department);
      if (state.semester) students = students.filter(s => String(s.semester) === String(state.semester));
      CC.setContent(`
        <div class="page-header"><h2>Mark Attendance</h2></div>
        <div class="card section">
          <div class="form-grid">
            <div class="form-group"><label>Department</label><select id="att-dept"><option value="">All</option>${departments.map(d=>`<option value="${CC.escapeHtml(d.name)}" ${state.department===d.name?"selected":""}>${CC.escapeHtml(d.name)}</option>`).join("")}</select></div>
            <div class="form-group"><label>Semester</label><select id="att-sem"><option value="">All</option>${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}" ${String(state.semester)===String(n)?"selected":""}>${n}</option>`).join("")}</select></div>
            <div class="form-group"><label>Subject</label><select id="att-subject">${subjects.map(sub=>`<option value="${CC.escapeHtml(sub)}" ${state.subject===sub?"selected":""}>${CC.escapeHtml(sub)}</option>`).join("")}</select></div>
            <div class="form-group"><label>Date</label><input type="date" id="att-date" value="${state.date}"></div>
          </div>
          <div style="margin-top:12px"><button class="btn btn-primary" id="att-save" ${students.length?"":"disabled"}>Save Attendance</button></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Students</div><span class="muted">Select present students</span></div>
          ${students.length ? `<div class="table-wrap"><table><thead><tr><th>Present</th><th>ID</th><th>Name</th><th>Department</th><th>Sem</th></tr></thead>
            <tbody>${students.map(s=>`<tr><td><input type="checkbox" class="att-check" data-id="${s.id}" checked></td><td>${CC.escapeHtml(s.id)}</td><td>${CC.escapeHtml(s.name)}</td><td>${CC.escapeHtml(s.department)}</td><td>${CC.escapeHtml(s.semester)}</td></tr>`).join("")}</tbody></table></div>` : CC.emptyState("No students match filters")}
        </div>`);
      CC.byId("att-dept").onchange = e => { state.department = e.target.value; draw(); };
      CC.byId("att-sem").onchange = e => { state.semester = e.target.value; draw(); };
      CC.byId("att-subject").onchange = e => { state.subject = e.target.value; };
      CC.byId("att-date").onchange = e => { state.date = e.target.value; };
      const save = CC.byId("att-save");
      if (save) save.onclick = () => {
        if (!state.subject || !state.date) { CC.toast("Please select subject and date.", "error"); return; }
        const checks = CC.qsa(".att-check");
        const nowRecords = CCStorage.getAll("attendance");
        let added = 0;
        checks.forEach(chk => {
          const s = CCStorage.getById("students", chk.dataset.id);
          if (!s) return;
          // Avoid duplicate for same student/subject/date
          const exists = nowRecords.find(r => r.studentId === s.id && r.subject === state.subject && r.date === state.date);
          const rec = {
            id: exists ? exists.id : CC.uid("ATT"),
            studentId: s.id,
            studentName: s.name,
            department: s.department,
            semester: s.semester,
            subject: state.subject,
            date: state.date,
            status: chk.checked ? "Present" : "Absent",
            markedBy: (user.facultyId || user.ref_id || user.username)
          };
          if (exists) CCStorage.update("attendance", exists.id, rec); else CCStorage.add("attendance", rec);
          added++;
        });
        CC.toast(`Attendance saved for ${added} students.`, "success");
      };
    }
    draw();
  }

  function renderFacultyReports() {
    CC.setPageTitle("Attendance Reports");
    const user = CCAuth.currentUser();
    const faculty = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username));
    const dept = faculty?.department;
    let students = CCStorage.getAll("students");
    if (dept) students = students.filter(s => s.department === dept);
    const rows = students.map(s => {
      const p = calcStudentPercentage(s.id);
      return { ...s, ...p };
    }).filter(s => s.total > 0);
    const low = rows.filter(r => r.pct < 75);
    CC.setContent(`
      <div class="page-header"><h2>Attendance Reports</h2></div>
      <div class="card section"><p class="muted">Department: <strong>${CC.escapeHtml(dept || "All")}</strong>. Students below 75% are highlighted.</p></div>
      <div class="table-wrap"><table><thead><tr><th>Student</th><th>ID</th><th>Total</th><th>Present</th><th>Percentage</th><th>Status</th></tr></thead>
      <tbody>${rows.map(r=>`<tr><td>${CC.escapeHtml(r.name)}</td><td>${CC.escapeHtml(r.id)}</td><td>${r.total}</td><td>${r.present}</td><td>${r.pct}%</td><td>${r.pct < 75 ? CC.badge("Below 75%","danger") : CC.badge("OK","success")}</td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState("No attendance data")}</td></tr>`}</tbody></table></div>
      <div class="card section"><div class="card-title">Students Below 75%</div><ul class="list">${low.map(r=>`<li class="list-item">${CC.escapeHtml(r.name)} - ${r.pct}%</li>`).join("") || '<li class="muted">None.</li>'}</ul></div>`);
  }

  function renderFacultySubjects() {
    CC.setPageTitle("Assigned Subjects");
    const user = CCAuth.currentUser();
    const faculty = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username));
    const subjects = faculty?.subjects || [];
    CC.setContent(`<div class="page-header"><h2>Assigned Subjects</h2></div>
      <div class="grid-2">${subjects.map(sub => {
        const recs = CCStorage.getAll("attendance").filter(a => a.subject === sub && a.markedBy === (user.facultyId || user.ref_id || user.username));
        return `<div class="card"><div class="card-title">${CC.escapeHtml(sub)}</div><p class="muted">Attendance entries recorded: ${recs.length}</p></div>`;
      }).join("") || CC.emptyState("No subjects assigned")}</div>`);
  }

  function renderFacultyProfile() {
    CC.setPageTitle("My Profile");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Faculty", "My Profile"]);
    const user = CCAuth.currentUser();
    const f = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username)) || CCStorage.getById("teachers", (user.facultyId || user.ref_id || user.username));
    if (!f) { CC.setContent(CC.emptyState("Profile not found")); return; }
    const subjects = (f.subjects || []).filter(Boolean);
    const deptStudents = CCStorage.getAll('students').filter(s => f.department && s.department === f.department);
    const marked = CCStorage.getAll('attendance').filter(a => a.markedBy === f.id);
    const recent = [...marked].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,6);
    const joinUrl = f.joining_letter_file ? (CCApi.withToken ? CCApi.withToken('/api/uploads/' + encodeURIComponent(f.joining_letter_file)) : ('/api/uploads/' + encodeURIComponent(f.joining_letter_file))) : null;
    CC.setContent(`
      ${CC.profileHero({
        name: f.name, id: f.id,
        subtitle: `${CC.escapeHtml(f.designation || f.post_applied || 'Faculty')} • ${CC.escapeHtml(f.department || 'No Department')}`,
        badgesHtml: `${CC.statusBadge(f.status || 'Active')} ${CC.badge('Faculty Portal','info')} ${f.experience ? CC.badge(f.experience + ' yrs exp','muted') : ''}`,
        meta: [
          { label: 'Faculty/Teacher ID', value: f.id }, { label: 'Email', value: f.email || '-' },
          { label: 'Phone', value: f.phone || '-' }, { label: 'Department', value: f.department || '-' }
        ]
      })}
      <div class="profile-actions" style="margin:10px 0;flex-wrap:wrap">
        <button class="btn btn-primary" id="fac-print-id">Print/Download My ID Card</button>
        <button class="btn btn-outline" id="fac-print-joining">Generate Joining Letter</button>
        ${joinUrl ? `<a class="btn btn-light" href="${CC.escapeHtml(joinUrl)}" target="_blank" rel="noopener">Download Joining Letter (Uploaded)</a>` : ''}
      </div>
      <div class="profile-stats">
        ${CC.profileStat('📘', subjects.length, 'Subjects')}
        ${CC.profileStat('🎓', deptStudents.length, 'Dept Students')}
        ${CC.profileStat('🗓️', marked.length, 'Attendance Entries')}
        ${CC.profileStat('💰', (f.salary ? ((f.salary_currency||'INR') + ' ' + f.salary) : '—'), 'Salary')}
      </div>
      <div class="card section">
        <div class="tabs">
          <button class="tab-btn active" data-tab="overview">Overview</button>
          <button class="tab-btn" data-tab="teaching">Teaching & Subjects</button>
          <button class="tab-btn" data-tab="employment">Employment & Salary</button>
          <button class="tab-btn" data-tab="activity">Recent Activity</button>
        </div>
        <div id="fac-tab-overview" class="tab-panel">
          <div class="info-grid">
            <div class="info-card"><h4>👤 Personal Details</h4><div class="kv-list">
              ${CC.kv('Full Name', f.name)}${CC.kv('Faculty/Teacher ID', f.id)}${CC.kv('Email', f.email)}${CC.kv('Phone', f.phone)}${CC.kv('Status', f.status || 'Active')}
            </div></div>
            <div class="info-card"><h4>🏫 Academic Details</h4><div class="kv-list">
              ${CC.kv('Department', f.department)}${CC.kv('Designation', f.designation || f.post_applied)}${CC.kv('Experience', (f.experience ?? '-') + (f.experience ? ' years' : ''))}${CC.kv('Employee Code', f.employee_code)}
            </div></div>
          </div>
        </div>
        <div id="fac-tab-teaching" class="tab-panel hidden">
          <div class="info-card"><h4>📘 Assigned Subjects</h4>
            <div class="chip-list">${subjects.length ? subjects.map(s=>`<span class="chip">${CC.escapeHtml(s)}</span>`).join('') : '<span class="muted">No subjects assigned</span>'}</div>
            <div class="divider"></div>
            <div class="kv-list">${CC.kv('Department', f.department)}${CC.kv('Students in Department', deptStudents.length)}${CC.kv('Total Subjects', subjects.length)}</div>
          </div>
        </div>
        <div id="fac-tab-employment" class="tab-panel hidden">
          <div class="info-grid">
            <div class="info-card"><h4>💼 Employment & Salary</h4><div class="kv-list">
              ${CC.kv('Post/Designation', f.post_applied || f.designation)}${CC.kv('Joining Date', f.joining_date ? CC.formatDate(f.joining_date) : '-')}${CC.kv('Employee Code', f.employee_code)}${CC.kv('Salary', f.salary ? ((f.salary_currency||'INR') + ' ' + f.salary) : 'Not set')}
            </div></div>
            <div class="info-card"><h4>📄 Joining Letter / Orders</h4>
              <p class="muted">Your joining letter/order is linked to your Teacher ID and can be downloaded anytime.</p>
              <div class="profile-actions" style="margin-top:10px;flex-wrap:wrap">
                <button class="btn btn-sm btn-outline" id="fac-print-joining-2">Generate/Print Joining Letter</button>
                ${joinUrl ? `<a class="btn btn-sm btn-primary" href="${CC.escapeHtml(joinUrl)}" target="_blank" rel="noopener">Download Uploaded Letter</a>` : '<span class="tag">No uploaded letter file yet (admin can upload)</span>'}
              </div>
            </div>
          </div>
        </div>
        <div id="fac-tab-activity" class="tab-panel hidden">
          <div class="table-wrap"><table class="mini-table"><thead><tr><th>Date</th><th>Student</th><th>Subject</th><th>Status</th></tr></thead>
            <tbody>${recent.map(r=>`<tr><td>${CC.formatDate(r.date)}</td><td>${CC.escapeHtml(r.studentName || r.studentId || '-')}</td><td>${CC.escapeHtml(r.subject || '-')}</td><td>${CC.statusBadge(r.status)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">No recent attendance activity.</td></tr>`}</tbody></table></div>
        </div>
      </div>`);
    const printId = CC.byId('fac-print-id'); if (printId) printId.onclick = () => CCCards && CCCards.printTeacherIdCard(f);
    const pj = CC.byId('fac-print-joining'); if (pj) pj.onclick = () => CCCards && CCCards.printJoiningLetter(f);
    const pj2 = CC.byId('fac-print-joining-2'); if (pj2) pj2.onclick = () => CCCards && CCCards.printJoiningLetter(f);
    CC.qsa('.tab-btn').forEach(btn => btn.onclick = () => {
      CC.qsa('.tab-btn').forEach(b=>b.classList.toggle('active', b===btn));
      ['overview','teaching','employment','activity'].forEach(t => { const p = CC.byId('fac-tab-'+t); if (p) p.classList.toggle('hidden', btn.dataset.tab !== t); });
    });
  }

  function renderStudentView() {
    CC.setPageTitle("My Attendance");
    const user = CCAuth.currentUser();
    const records = CCStorage.getAll("attendance").filter(a => a.studentId === user.studentId);
    const overall = calcStudentPercentage(user.studentId);
    const bySubject = {};
    records.forEach(r => { bySubject[r.subject] = bySubject[r.subject] || []; bySubject[r.subject].push(r); });
    const subjRows = Object.entries(bySubject).map(([sub, recs]) => {
      const present = recs.filter(r=>r.status==="Present").length;
      const pct = CC.percent(present, recs.length);
      return { sub, total: recs.length, present, pct };
    });
    CC.setContent(`
      <div class="page-header"><h2>Attendance History</h2></div>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-icon">🗓️</div><div class="stat-info"><h3>${overall.pct}%</h3><p>Overall Attendance</p></div></div>
        <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-info"><h3>${overall.present}/${overall.total}</h3><p>Present / Total</p></div></div>
      </div>
      <div class="card section"><div class="card-title">Subject-wise Summary</div>
        <div class="table-wrap"><table><thead><tr><th>Subject</th><th>Total</th><th>Present</th><th>Percentage</th></tr></thead>
        <tbody>${subjRows.map(r=>`<tr><td>${CC.escapeHtml(r.sub)}</td><td>${r.total}</td><td>${r.present}</td><td>${r.pct}% ${r.pct<75?CC.badge("Below 75%","danger"):""}</td></tr>`).join("") || `<tr><td colspan="4">${CC.emptyState("No records")}</td></tr>`}</tbody></table></div>
      </div>
      <div class="card"><div class="card-title">Detailed Records</div>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Subject</th><th>Status</th></tr></thead>
        <tbody>${records.map(r=>`<tr><td>${CC.formatDate(r.date)}</td><td>${CC.escapeHtml(r.subject)}</td><td>${CC.statusBadge(r.status)}</td></tr>`).join("") || `<tr><td colspan="3">${CC.emptyState("No records")}</td></tr>`}</tbody></table></div>
      </div>`);
  }

  window.CCAttendance = { renderAdmin, renderFacultyMark, renderFacultyReports, renderFacultySubjects, renderFacultyProfile, renderStudentView };
})();
