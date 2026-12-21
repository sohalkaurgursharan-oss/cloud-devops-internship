(function () {
  function deptOptions(selected) {
    const depts = CCStorage.getAll("departments");
    return `<option value="">Select department</option>` + depts.map(d => `<option value="${CC.escapeHtml(d.name)}" ${selected===d.name?"selected":""}>${CC.escapeHtml(d.name)}</option>`).join("");
  }
  function courseOptions(selected) {
    const courses = CCStorage.getAll("courses");
    return `<option value="">Select course</option>` + courses.map(c => `<option value="${CC.escapeHtml(c.name)}" ${selected===c.name?"selected":""}>${CC.escapeHtml(c.name)}</option>`).join("");
  }

  async function createOrUpdateUser({ username, password, role, name, ref_id }) {
    if (!password) return;
    await CCApi.post('/api/users', { username, password, role, name, ref_id });
  }

  function render() {
    if (!CCAuth.requireRole(["admin"])) return;
    CC.setPageTitle("Student Management");
    const state = { query: "", department: "" };
    function draw() {
      let students = CCStorage.getAll("students");
      if (state.query) {
        const q = state.query.toLowerCase();
        students = students.filter(s => [s.id,s.name,s.email,s.course,s.department].some(v => String(v).toLowerCase().includes(q)));
      }
      if (state.department) students = students.filter(s => s.department === state.department);
      const rows = students.map(s => `
        <tr>
          <td>${CC.escapeHtml(s.id)}</td>
          <td>${CC.escapeHtml(s.name)}</td>
          <td>${CC.escapeHtml(s.department)}</td>
          <td>${CC.escapeHtml(s.course)}</td>
          <td>${CC.escapeHtml(s.semester)}</td>
          <td>${CC.statusBadge(s.status || "Active")}</td>
          <td class="table-actions">
            <button class="btn btn-sm btn-light" data-action="view" data-id="${s.id}">View</button>
            <button class="btn btn-sm btn-primary" data-action="progress" data-id="${s.id}">Progress</button>
            <button class="btn btn-sm btn-outline" data-action="edit" data-id="${s.id}">Edit</button>
            <button class="btn btn-sm btn-danger" data-action="delete" data-id="${s.id}">Delete</button>
          </td>
        </tr>`).join("");
      CC.setContent(`
        <div class="page-header">
          <h2>Students</h2>
          <div class="quick-actions">
            <button class="btn btn-outline" id="import-students-btn">⬆ Bulk Import CSV</button>
            <button class="btn btn-primary" id="add-student-btn">+ Add Student</button>
          </div>
        </div>
        <div class="card section">
          <div class="toolbar">
            <input type="text" id="student-search" placeholder="Search by name, ID, email..." value="${CC.escapeHtml(state.query)}">
            <select id="student-dept-filter"><option value="">All Departments</option>${CCStorage.getAll("departments").map(d=>`<option value="${CC.escapeHtml(d.name)}" ${state.department===d.name?"selected":""}>${CC.escapeHtml(d.name)}</option>`).join("")}</select>
          </div>
          <div class="table-wrap">
            <table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Course</th><th>Sem</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="7">${CC.emptyState("No students found", "Add a student or adjust filters.")}</td></tr>`}</tbody></table>
          </div>
        </div>
        <div class="card"><div class="card-title">Student Statistics</div>
          <p class="muted" style="margin-top:8px">Total students: <span class="kpi">${CCStorage.getAll("students").length}</span> | Showing: <span class="kpi">${students.length}</span></p>
        </div>
      `);
      const searchInput = CC.byId("student-search");
      searchInput.addEventListener("input", e => {
        const pos = e.target.selectionStart;
        state.query = e.target.value;
        draw();
        const s2 = CC.byId("student-search");
        if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (_) {} }
      });
      CC.byId("student-dept-filter").addEventListener("change", e => { state.department = e.target.value; draw(); });
      CC.byId("add-student-btn").addEventListener("click", () => openStudentForm());
      const importBtn = CC.byId("import-students-btn"); if (importBtn) importBtn.addEventListener("click", () => openStudentImport(draw));
      CC.qsa('[data-action="view"]').forEach(b => b.onclick = () => viewStudent(b.dataset.id));
      CC.qsa('[data-action="progress"]').forEach(b => b.onclick = () => openProgressForm(b.dataset.progress, draw));
      CC.qsa('[data-action="edit"]').forEach(b => b.onclick = () => openStudentForm(b.dataset.id));
      CC.qsa('[data-action="delete"]').forEach(b => b.onclick = () => deleteStudent(b.dataset.id));
    }

    function openStudentForm(id) {
      const existing = id ? CCStorage.getById("students", id) : null;
      const title = existing ? "Edit Student" : "Register Student";
      const s = existing || {};
      const suggestedId = existing ? s.id : (CC.nextId ? CC.nextId('students', 'STU', 3, { inferPrefix: true, start: 1 }) : (CC.uid ? CC.uid('STU') : ('STU' + Date.now())));
      CC.openModal({
        title,
        bodyHtml: `
          <form id="student-form" class="form">
            <div class="form-grid">
              <div class="form-group"><label>Student ID *</label><input name="id" value="${CC.escapeHtml(s.id||suggestedId)}" ${existing?"readonly":""} required></div>
              <div class="form-group"><label>Full Name *</label><input name="name" value="${CC.escapeHtml(s.name||"")}" required></div>
              <div class="form-group"><label>Email *</label><input type="email" name="email" value="${CC.escapeHtml(s.email||"")}" required></div>
              <div class="form-group"><label>Phone *</label><input name="phone" value="${CC.escapeHtml(s.phone||"")}" required pattern="[0-9]{10}"></div>
              <div class="form-group"><label>Department *</label><select name="department" required>${deptOptions(s.department)}</select></div>
              <div class="form-group"><label>Course *</label><select name="course" required>${courseOptions(s.course)}</select></div>
              <div class="form-group"><label>Semester *</label><select name="semester" required>${[1,2,3,4,5,6,7,8].map(n=>`<option value="${n}" ${String(s.semester)==String(n)?"selected":""}>${n}</option>`).join("")}</select></div>
              <div class="form-group"><label>Academic Year *</label><input name="academicYear" placeholder="2023-2024" value="${CC.escapeHtml(s.academicYear||"")}" required></div>
              <div class="form-group"><label>Admission Date *</label><input type="date" name="admissionDate" value="${CC.escapeHtml(s.admissionDate||"")}" required></div>
              <div class="form-group"><label>Status</label><select name="status"><option ${s.status==="Active"?"selected":""}>Active</option><option ${s.status==="Inactive"?"selected":""}>Inactive</option></select></div>
              <div class="form-group"><label>Portal Password ${existing?"(leave blank to keep current)": "*"}</label><div class="password-wrap"><input type="password" id="student-pw" name="password" value="${existing?"":"student123"}" ${existing?"":"required"}><button type="button" class="password-toggle" data-target="student-pw" aria-label="Show password" title="Show password">👁</button></div></div>
            </div>
            <p class="small-note">Admin can create/edit student portal accounts (student ID as username).</p>
            <div id="student-form-error" class="form-error"></div>
          </form>`,
        footerHtml: `<button class="btn btn-outline" id="student-cancel">Cancel</button><button class="btn btn-primary" id="student-save">Save</button>`,
        onMount: (close, root) => {
          root.querySelector("#student-cancel").onclick = close;
          root.querySelector("#student-save").onclick = async () => {
            const form = root.querySelector("#student-form");
            const fd = new FormData(form);
            const data = Object.fromEntries(fd.entries());
            const password = data.password; delete data.password;
            const err = root.querySelector("#student-form-error");
            if (!data.id || !data.name || !data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || !/^\d{10}$/.test(data.phone) || !data.department || !data.course || !data.semester || !data.academicYear || !data.admissionDate) {
              err.textContent = "Please provide valid values for all required fields (valid email and 10-digit phone).";
              return;
            }
            data.semester = Number(data.semester);
            try {
              if (existing) CCStorage.update("students", existing.id, data); else CCStorage.add("students", data);
              await createOrUpdateUser({ username: data.id, password, role: 'student', name: data.name, ref_id: data.id });
              CC.toast(existing ? "Student updated." : "Student registered with portal access.", "success");
              close(); draw();
            } catch (e) { err.textContent = e.message || "Failed to save student."; }
          };
        }
      });
    }

    async function viewStudent(id) {
      const s = CCStorage.getById("students", id);
      if (!s) return;
      let progress = [];
      try { progress = await CCApi.get(`/api/students/${encodeURIComponent(id)}/progress`); } catch {}
      try { if (CCStorage.refresh) await CCStorage.refresh('applications'); } catch {}
      const apps = CCStorage.getAll('applications').filter(a => a.studentId === s.id);
      const att = CCStorage.getAll('attendance').filter(a => a.studentId === s.id);
      const present = att.filter(a => a.status === 'Present').length;
      const attPct = att.length ? Math.round((present / att.length) * 100) : 0;
      const hero = CC.profileHero({
        name: s.name, id: s.id,
        subtitle: `${CC.escapeHtml(s.department || '-')} • ${CC.escapeHtml(s.course || '-')} • Sem ${CC.escapeHtml(String(s.semester || '-'))}`,
        badgesHtml: `${CC.statusBadge(s.status || 'Active')} ${CC.badge('Student','info')}`,
        meta: [
          { label: 'Student ID', value: s.id },
          { label: 'Email', value: s.email || '-' },
          { label: 'Phone', value: s.phone || '-' },
          { label: 'Academic Year', value: s.academicYear || '-' }
        ]
      });
      const body = `
        ${hero}
        <div class="profile-actions" style="margin:10px 0;flex-wrap:wrap">
          <button class="btn btn-primary" id="stu-print-id-card">Print/Download Student ID Card</button>
        </div>
        <div class="profile-stats">
          ${CC.profileStat('📈', progress.length, 'Progress Updates')}
          ${CC.profileStat('🗓️', attPct + '%', 'Attendance')}
          ${CC.profileStat('💼', apps.length, 'Applications')}
          ${CC.profileStat('✅', present + '/' + att.length, 'Present / Total')}
        </div>
        <div class="tabs">
          <button class="tab-btn active" data-vtab="overview">Overview</button>
          <button class="tab-btn" data-vtab="progress">Progress</button>
          <button class="tab-btn" data-vtab="applications">Applications</button>
        </div>
        <div class="tab-panel" data-vpanel="overview">
          <div class="info-grid">
            <div class="info-card"><h4>👤 Personal Information</h4><div class="kv-list">
              ${CC.kv('Full Name', s.name)}${CC.kv('Student ID', s.id)}${CC.kv('Email', s.email)}${CC.kv('Phone', s.phone)}${CC.kv('Status', s.status || 'Active')}
            </div></div>
            <div class="info-card"><h4>🎓 Academic Information</h4><div class="kv-list">
              ${CC.kv('Department', s.department)}${CC.kv('Course', s.course)}${CC.kv('Semester', s.semester)}${CC.kv('Academic Year', s.academicYear)}${CC.kv('Admission Date', CC.formatDate(s.admissionDate))}
            </div></div>
          </div>
        </div>
        <div class="tab-panel hidden" data-vpanel="progress">
          <div class="timeline">${(progress||[]).map(p=>`<div class="timeline-item"><strong>${CC.escapeHtml(p.category||'General')}</strong> <span class="tag">${CC.formatDate(p.date)} • ${CC.escapeHtml(p.updatedBy||'')}</span><p>${CC.escapeHtml(p.notes||'')}</p></div>`).join('') || '<p class="muted">No progress updates yet.</p>'}</div>
        </div>
        <div class="tab-panel hidden" data-vpanel="applications">
          <div class="table-wrap"><table class="mini-table"><thead><tr><th>Opportunity</th><th>Applied</th><th>Status</th></tr></thead><tbody>${apps.map(a=>`<tr><td>${CC.escapeHtml(a.opportunityId)}</td><td>${CC.formatDate(a.appliedDate)}</td><td>${CC.statusBadge(a.status)}</td></tr>`).join('') || `<tr><td colspan="3" class="muted">No applications yet.</td></tr>`}</tbody></table></div>
        </div>`;
      CC.openModal({ title: `Student Profile - ${s.name}`, bodyHtml: body, onMount: (_close, root) => {
        root.querySelectorAll('[data-vtab]').forEach(btn => btn.onclick = () => {
          root.querySelectorAll('[data-vtab]').forEach(b=>b.classList.toggle('active', b===btn));
          root.querySelectorAll('[data-vpanel]').forEach(p=>p.classList.toggle('hidden', p.dataset.vpanel !== btn.dataset.vtab));
        });
        const idBtn = root.querySelector('#stu-print-id-card'); if (idBtn) idBtn.onclick = () => CCCards && CCCards.printStudentIdCard(s);
      }});
    }

    async function deleteStudent(id) {
      const ok = await CC.confirmDialog("Delete this student record? Associated portal login may remain until manually managed.");
      if (!ok) return;
      CCStorage.remove("students", id);
      CC.toast("Student deleted.", "success");
      draw();
    }

    function openStudentImport(refresh) {
      const template = 'id,name,email,phone,department,course,semester,academicYear,admissionDate,status,password\nSTU2024099,Sample Student,sample@student.edu,9876543210,Computer Science,B.Tech CSE,3,2024-2025,2024-07-15,Active,student123';
      CC.openModal({
        title: 'Bulk Import Students (CSV)',
        bodyHtml: `
          <form id="import-students-form" class="form">
            <div class="alert info">Upload a CSV file to create/update students in bulk. Required columns: <code>name,email,phone,department,course,semester,academicYear,admissionDate</code>. Optional: <code>id,status,password</code>. Existing IDs will be updated.</div>
            <div class="form-grid">
              <div class="form-group" style="grid-column:1/-1"><label>CSV File *</label><input type="file" id="import-csv-file" name="file" accept=".csv,text/csv" required></div>
              <div class="form-group"><label>Default Portal Password</label><input type="text" id="import-default-pw" name="defaultPassword" value="student123"></div>
              <div class="form-group"><label>Create/Update Portal Accounts</label><select id="import-create-accounts" name="createAccounts"><option value="true" selected>Yes</option><option value="false">No (only if password column provided)</option></select></div>
            </div>
            <div class="profile-actions" style="margin-top:8px"><button type="button" class="btn btn-sm btn-light" id="download-csv-template">Download CSV Template</button></div>
            <div id="import-result" class="card" style="margin-top:12px;display:none"></div>
            <div id="import-err" class="form-error"></div>
          </form>`,
        footerHtml: `<button class="btn btn-outline" id="import-cancel">Close</button><button class="btn btn-primary" id="import-submit">Upload & Import</button>`,
        onMount: (close, root) => {
          root.querySelector('#import-cancel').onclick = close;
          root.querySelector('#download-csv-template').onclick = () => { if (CC.downloadBlob) CC.downloadBlob('students-import-template.csv', template, 'text/csv'); };
          root.querySelector('#import-submit').onclick = async () => {
            const err = root.querySelector('#import-err'); const resBox = root.querySelector('#import-result');
            err.textContent = ''; resBox.style.display = 'none'; resBox.innerHTML = '';
            const fileInput = root.querySelector('#import-csv-file');
            const file = fileInput.files && fileInput.files[0];
            if (!file) { err.textContent = 'Please select a CSV file.'; return; }
            const fd = new FormData();
            fd.append('file', file);
            fd.append('defaultPassword', root.querySelector('#import-default-pw').value || 'student123');
            fd.append('createAccounts', root.querySelector('#import-create-accounts').value);
            const btn = root.querySelector('#import-submit');
            const old = btn.textContent; btn.disabled = true; btn.textContent = 'Importing...';
            try {
              const token = CCApi.getToken();
              const resp = await fetch('/api/admin/students/import-csv', { method: 'POST', headers: token ? { 'Authorization': 'Bearer ' + token } : {}, body: fd });
              const data = await resp.json().catch(() => ({}));
              if (!resp.ok) throw new Error(data.error || data.message || 'Import failed');
              const r = data.result || {};
              resBox.style.display = 'block';
              resBox.innerHTML = `<div class="card-title">Import Summary</div>
                <div class="profile-stats" style="margin:10px 0 0">
                  ${CC.profileStat('📄', r.total || 0, 'Rows Processed')}
                  ${CC.profileStat('✅', r.created || 0, 'Created')}
                  ${CC.profileStat('🔄', r.updated || 0, 'Updated')}
                  ${CC.profileStat('⚠️', r.failed || 0, 'Failed')}
                </div>
                ${(r.errors && r.errors.length) ? `<div class="alert warn" style="margin-top:10px"><strong>Errors (first ${r.errors.length}):</strong><ul style="margin:6px 0 0 18px">${r.errors.map(e=>`<li>Row ${e.row}: ${CC.escapeHtml(e.error)}</li>`).join('')}</ul></div>` : `<div class="alert info" style="margin-top:10px">Import completed. Student records and portal accounts (if selected) were processed.</div>`}`;
              if (CCStorage.refresh) await CCStorage.refresh('students');
              CC.toast('CSV import completed.', 'success');
              if (refresh) refresh();
            } catch (e) { err.textContent = e.message || 'Import failed.'; }
            finally { btn.disabled = false; btn.textContent = old; }
          };
        }
      });
    }

    draw();
  }

  function renderTeachersAdmin() {
    if (!CCAuth.requireRole(["admin"])) return;
    CC.setPageTitle("Teachers Management");
    function draw() {
      const teachers = CCStorage.getAll("teachers");
      CC.setContent(`
        <div class="page-header"><h2>Teachers</h2><button class="btn btn-primary" id="add-teacher-btn">+ Add Teacher</button></div>
        <div class="card section"><p class="muted">Admin can create teacher records with different IDs and designations, and assign portal login credentials.</p></div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Designation/Post</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${teachers.map(t=>`<tr><td>${CC.escapeHtml(t.id)}</td><td>${CC.escapeHtml(t.name)}</td><td>${CC.escapeHtml(t.department||'-')}</td><td>${CC.escapeHtml(t.designation||t.post_applied||'-')}</td><td>${CC.escapeHtml(t.salary ? ((t.salary_currency||'INR')+' '+t.salary) : '-')}</td><td>${CC.statusBadge(t.status||'Active')}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${t.id}">View</button><button class="btn btn-sm btn-outline" data-card="${t.id}">ID Card</button><button class="btn btn-sm btn-primary" data-edit="${t.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${t.id}">Delete</button></td></tr>`).join('') || `<tr><td colspan="7">${CC.emptyState('No teachers found')}</td></tr>`}</tbody></table></div>`);
      CC.byId("add-teacher-btn").onclick = () => openTeacherForm();
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewPersonProfile('teachers', b.dataset.view, 'Teacher'));
      CC.qsa('[data-card]').forEach(b=>b.onclick=()=>{ const t=CCStorage.getById('teachers',b.dataset.card); if(t&&CCCards) CCCards.printTeacherIdCard(t); });
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openTeacherForm(b.dataset.edit));
      CC.qsa('[data-del]').forEach(b=>b.onclick=()=>deleteTeacher(b.dataset.del));
    }
    function openTeacherForm(id) {
      const t = id ? CCStorage.getById('teachers', id) : null;
      const suggestedId = t ? t.id : (CC.nextId ? CC.nextId('teachers', 'TCH', 3, { start: 1 }) : (CC.uid ? CC.uid('TCH') : ('TCH' + Date.now())));
      CC.openModal({
        title: t ? 'Edit Teacher' : 'Add Teacher',
        bodyHtml: `<form id="teacher-form" class="form"><div class="form-grid">
          <div class="form-group"><label>Teacher ID *</label><input name="id" id="teacher-id-input" value="${CC.escapeHtml(t?.id||suggestedId)}" ${t?'readonly':''} required placeholder="Enter Teacher/Faculty ID to auto-fill"></div>
          <div class="form-group"><label>Name *</label><input name="name" value="${CC.escapeHtml(t?.name||'')}" required></div>
          <div class="form-group"><label>Email</label><input type="email" name="email" value="${CC.escapeHtml(t?.email||'')}"></div>
          <div class="form-group"><label>Phone</label><input name="phone" value="${CC.escapeHtml(t?.phone||'')}"></div>
          <div class="form-group"><label>Department</label><select name="department">${deptOptions(t?.department||'')}</select></div>
          <div class="form-group"><label>Designation *</label><input name="designation" value="${CC.escapeHtml(t?.designation||'')}" placeholder="e.g. Assistant Professor" required></div>
          <div class="form-group" style="grid-column:1/-1"><label>Subjects (comma separated)</label><input name="subjects" value="${CC.escapeHtml((t?.subjects||[]).join(', '))}"></div>
          <div class="form-group"><label>Experience (years)</label><input type="number" name="experience" min="0" value="${CC.escapeHtml(t?.experience??0)}"></div>
          <div class="form-group"><label>Status</label><select name="status"><option ${t?.status!=="Inactive"?"selected":""}>Active</option><option ${t?.status==="Inactive"?"selected":""}>Inactive</option></select></div>
          <div class="form-group"><label>Portal Password ${t?'(leave blank to keep current)':'*'}</label><div class="password-wrap"><input type="password" id="teacher-pw" name="password" value="${t?'':'teacher123'}" ${t?'':'required'}><button type="button" class="password-toggle" data-target="teacher-pw" aria-label="Show password" title="Show password">👁</button></div></div>
        </div><p class="small-note" id="teacher-id-hint">Tip: Enter an existing Teacher/Faculty ID to auto-fill details (no manual re-entry).</p><div id="teacher-err" class="form-error"></div></form>`,
        footerHtml: `<button class="btn btn-outline" id="t-cancel">Cancel</button><button class="btn btn-primary" id="t-save">Save</button>`,
        onMount: (close, root) => {
          root.querySelector('#t-cancel').onclick = close;
          const form = root.querySelector('#teacher-form');
          const idInput = root.querySelector('#teacher-id-input');
          const hint = root.querySelector('#teacher-id-hint');
          function fillTeacherById(idVal, silent) {
            const val = String(idVal || '').trim(); if (!val) return;
            const source = CCStorage.getById('teachers', val) || CCStorage.getById('faculty', val);
            if (!source) { if (!silent && hint) hint.textContent = 'No existing teacher/faculty found for this ID. You can create a new record.'; return; }
            const set = (name, v) => { const el = form.querySelector(`[name="${name}"]`); if (!el) return; if (name === 'subjects') el.value = (Array.isArray(v)?v.join(', '):(v||'')); else el.value = (v ?? ''); };
            ['name','email','phone','department','designation','experience','status'].forEach(k => set(k, source[k]));
            set('subjects', source.subjects || []);
            if (hint) hint.textContent = `Auto-filled details from existing record: ${source.name || val}.`;
            if (!silent) CC.toast('Teacher/Faculty details auto-filled.', 'info');
          }
          if (idInput && !t) {
            idInput.addEventListener('change', () => fillTeacherById(idInput.value));
            idInput.addEventListener('blur', () => fillTeacherById(idInput.value, true));
          }
          root.querySelector('#t-save').onclick = async () => {
            const fd = new FormData(root.querySelector('#teacher-form'));
            const data = Object.fromEntries(fd.entries());
            const password = data.password; delete data.password;
            if (!data.id || !data.name || !data.designation) { root.querySelector('#teacher-err').textContent = 'ID, name and designation are required.'; return; }
            data.subjects = data.subjects ? data.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [];
            data.experience = Number(data.experience || 0);
            try {
              if (t) CCStorage.update('teachers', t.id, data); else CCStorage.add('teachers', data);
              // create faculty user access using teacher id
              await createOrUpdateUser({ username: data.id, password, role: 'teacher', name: data.name, ref_id: data.id });
              CC.toast(t ? 'Teacher updated.' : 'Teacher added with portal access.', 'success');
              close(); draw();
            } catch (e) { root.querySelector('#teacher-err').textContent = e.message || 'Failed to save.'; }
          };
        }
      });
    }
    async function deleteTeacher(id) {
      const ok = await CC.confirmDialog('Delete this teacher record?'); if (!ok) return;
      CCStorage.remove('teachers', id); CC.toast('Teacher deleted.', 'success'); draw();
    }
    draw();
  }

  function renderHodsAdmin() {
    if (!CCAuth.requireRole(["admin"])) return;
    CC.setPageTitle("HOD Management");
    function hods() {
      const map = new Map();
      const isHod = (p) => /hod|head of|department head|^head$/i.test(String(p.designation || p.post_applied || p.role || ''));
      [...CCStorage.getAll("teachers"), ...CCStorage.getAll("faculty")].forEach(p => {
        if (p && isHod(p) && !map.has(p.id)) map.set(p.id, p);
      });
      return [...map.values()];
    }
    function draw() {
      const list = hods();
      CC.setContent(`
        <div class="page-header"><h2>Heads of Department (HOD)</h2><button class="btn btn-primary" id="add-hod-btn">+ Add HOD</button></div>
        <div class="card section"><p class="muted">HODs are shown here separately from Teachers and Faculty. An HOD can oversee department students/staff, manage attendance and assignments, and view salary and joining records.</p></div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Designation</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${list.map(h=>`<tr><td>${CC.escapeHtml(h.id)}</td><td>${CC.escapeHtml(h.name)}</td><td>${CC.escapeHtml(h.department||'-')}</td><td>${CC.escapeHtml(h.designation||'HOD')}</td><td>${CC.escapeHtml(h.salary ? ((h.salary_currency||'INR')+' '+h.salary) : '-')}</td><td>${CC.statusBadge(h.status||'Active')}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${h.id}">View</button><button class="btn btn-sm btn-outline" data-card="${h.id}">ID Card</button><button class="btn btn-sm btn-primary" data-edit="${h.id}">Edit</button></td></tr>`).join('') || `<tr><td colspan="7">${CC.emptyState('No HODs found','Add an HOD to assign department oversight.')}</td></tr>`}</tbody></table></div>`);
      CC.byId("add-hod-btn").onclick = () => openHodForm();
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewPersonProfile('teachers', b.dataset.view, 'HOD'));
      CC.qsa('[data-card]').forEach(b=>b.onclick=()=>{ const h=CCStorage.getById('teachers',b.dataset.card)||CCStorage.getById('faculty',b.dataset.card); if(h&&CCCards) CCCards.printTeacherIdCard(h); });
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openHodForm(b.dataset.edit));
    }
    function openHodForm(id) {
      const h = id ? (CCStorage.getById('teachers', id) || CCStorage.getById('faculty', id)) : null;
      const suggestedId = h ? h.id : (CC.nextId ? CC.nextId('teachers', 'HOD', 3, { start: 1 }) : (CC.uid ? CC.uid('HOD') : ('HOD' + Date.now())));
      CC.openModal({
        title: h ? 'Edit HOD' : 'Add HOD',
        bodyHtml: `<form id="hod-form" class="form"><div class="form-grid">
          <div class="form-group"><label>HOD ID *</label><input name="id" id="hod-id-input" value="${CC.escapeHtml(h?.id||suggestedId)}" ${h?'readonly':''} required></div>
          <div class="form-group"><label>Name *</label><input name="name" value="${CC.escapeHtml(h?.name||'')}" required></div>
          <div class="form-group"><label>Email</label><input type="email" name="email" value="${CC.escapeHtml(h?.email||'')}"></div>
          <div class="form-group"><label>Phone</label><input name="phone" value="${CC.escapeHtml(h?.phone||'')}"></div>
          <div class="form-group"><label>Department</label><select name="department">${deptOptions(h?.department||'')}</select></div>
          <div class="form-group"><label>Designation</label><input name="designation" value="${CC.escapeHtml(h?.designation||'HOD')}"></div>
          <div class="form-group"><label>Salary (monthly)</label><input name="salary" value="${CC.escapeHtml(h?.salary||'')}" placeholder="e.g. 75000"></div>
          <div class="form-group"><label>Salary Currency</label><input name="salary_currency" value="${CC.escapeHtml(h?.salary_currency||'INR')}"></div>
          <div class="form-group"><label>Joining Date</label><input type="date" name="joining_date" value="${CC.escapeHtml(h?.joining_date||'')}"></div>
          <div class="form-group"><label>Employee Code</label><input name="employee_code" value="${CC.escapeHtml(h?.employee_code||'')}"></div>
          <div class="form-group" style="grid-column:1/-1"><label>Subjects (comma separated)</label><input name="subjects" value="${CC.escapeHtml((h?.subjects||[]).join(', '))}"></div>
          <div class="form-group"><label>Status</label><select name="status"><option ${h?.status!=="Inactive"?"selected":""}>Active</option><option ${h?.status==="Inactive"?"selected":""}>Inactive</option></select></div>
          <div class="form-group"><label>Portal Password ${h?'(leave blank to keep current)':'*'}</label><div class="password-wrap"><input type="password" id="hod-pw" name="password" value="${h?'':'hod123'}" ${h?'':'required'}><button type="button" class="password-toggle" data-target="hod-pw" aria-label="Show password" title="Show password">👁</button></div></div>
        </div><div id="hod-err" class="form-error"></div></form>`,
        footerHtml: `<button class="btn btn-outline" id="hd-c">Cancel</button><button class="btn btn-primary" id="hd-s">Save HOD</button>`,
        onMount: (close, root) => {
          root.querySelector('#hd-c').onclick = close;
          root.querySelector('#hd-s').onclick = async () => {
            const fd = new FormData(root.querySelector('#hod-form'));
            const data = Object.fromEntries(fd.entries());
            const password = data.password; delete data.password;
            if (!data.id || !data.name) { root.querySelector('#hod-err').textContent = 'ID and name are required.'; return; }
            data.designation = data.designation || 'HOD';
            data.subjects = data.subjects ? data.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [];
            data.role = 'hod';
            data.status = data.status || 'Active';
            try {
              const teacherRec = CCStorage.getById('teachers', data.id);
              const facultyRec = CCStorage.getById('faculty', data.id);
              if (teacherRec) CCStorage.update('teachers', data.id, data); else CCStorage.add('teachers', data);
              if (facultyRec) CCStorage.update('faculty', data.id, data); else CCStorage.add('faculty', data);
              await createOrUpdateUser({ username: data.id, password, role: 'hod', name: data.name, ref_id: data.id });
              CC.toast(h ? 'HOD updated.' : 'HOD added with portal access.', 'success');
              close(); draw();
            } catch (e) { root.querySelector('#hod-err').textContent = e.message || 'Failed to save.'; }
          };
        }
      });
    }
    draw();
  }

  function renderAdminProfile() {
    if (!CCAuth.requireRole(["admin"])) return;
    CC.setPageTitle("My Profile");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Admin", "My Profile"]);
    const user = CCAuth.currentUser() || {};
    const hods = CCStorage.getAll("teachers").filter(p=>/hod|head of|department head/i.test(String(p.designation||p.role||'')));
    const students = CCStorage.getAll("students");
    const teachers = CCStorage.getAll("teachers");
    const faculty = CCStorage.getAll("faculty");
    CC.setContent(`
      <div class="page-header"><h2>Administrator Profile</h2><button class="btn btn-outline" id="admin-roles-btn">View Role Powers</button></div>
      ${CC.profileHero({
        name: user.name || 'System Administrator', id: user.username || 'admin',
        subtitle: 'Full campus-wide access',
        badgesHtml: `${CC.badge('Administrator','info')} ${CC.badge('All Powers','success')}`,
        meta: [ { label:'Username', value: user.username||'admin' }, { label:'Role', value:'Admin' }, { label:'Access', value:'All modules' } ]
      })}
      <div class="profile-stats">
        ${CC.profileStat('🎓', students.length, 'Students')}
        ${CC.profileStat('🧑‍🏫', teachers.filter(t=>!/hod|head of/i.test(String(t.designation||''))).length, 'Teachers')}
        ${CC.profileStat('🏛️', hods.length, 'HODs')}
        ${CC.profileStat('👩‍🏫', faculty.filter(f=>!/hod|head of/i.test(String(f.designation||''))).length, 'Faculty')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>👤 Account Details</h4><div class="kv-list">
          ${CC.kv('Name', user.name||'System Administrator')}${CC.kv('Username', user.username||'admin')}${CC.kv('Role', 'Admin')}${CC.kv('Scope', 'Entire campus')}${CC.kv('Status', 'Active')}
        </div></div>
        <div class="info-card"><h4>🛡️ Powers & Responsibilities</h4><p class="muted">The administrator can manage every role, all academic records, admissions, recruitment, salary, joining letters, documents and automation. Use the role matrix to review the exact powers granted to Admin, HOD, Teacher, Faculty and Student.</p>
          <div class="chip-list" style="margin-top:10px"><span class="chip">Staff Management</span><span class="chip">Admissions</span><span class="chip">Recruitment</span><span class="chip">Salary</span><span class="chip">Joining Letters</span><span class="chip">Automation</span></div>
        </div>
        <div class="info-card"><h4>⚡ Quick Actions</h4><div class="profile-actions" style="flex-wrap:wrap">
          <button class="btn btn-sm btn-light" id="ap-go-teachers">Teachers</button>
          <button class="btn btn-sm btn-light" id="ap-go-hods">HODs</button>
          <button class="btn btn-sm btn-light" id="ap-go-faculty">Faculty</button>
          <button class="btn btn-sm btn-light" id="ap-go-students">Students</button>
        </div></div>
      </div>`);
    const go = (id, route) => { const b = CC.byId(id); if (b) b.onclick = () => CCApp.navigate(route); };
    go('admin-roles-btn','permissions'); go('ap-go-teachers','teachers'); go('ap-go-hods','hods'); go('ap-go-faculty','faculty'); go('ap-go-students','students');
  }

  function viewPersonProfile(collection, id, roleLabel) {
    const p = CCStorage.getById(collection, id); if (!p) return;
    const subjects = (p.subjects || []).filter(Boolean);
    const studentsCount = CCStorage.getAll('students').filter(s => p.department && s.department === p.department).length;
    const attendanceMarked = CCStorage.getAll('attendance').filter(a => a.markedBy === p.id).length;
    const joinUrl = p.joining_letter_file ? (CCApi.withToken ? CCApi.withToken('/api/uploads/' + encodeURIComponent(p.joining_letter_file)) : ('/api/uploads/' + encodeURIComponent(p.joining_letter_file))) : null;
    const isTeacherLike = (collection === 'teachers' || collection === 'faculty' || roleLabel === 'Teacher' || roleLabel === 'Faculty');
    const actions = isTeacherLike ? `
      <div class="profile-actions" style="margin:10px 0;flex-wrap:wrap">
        <button class="btn btn-primary" id="vp-idcard">Print/Download ID Card</button>
        <button class="btn btn-outline" id="vp-join">Generate/Print Joining Letter</button>
        ${joinUrl ? `<a class="btn btn-light" href="${CC.escapeHtml(joinUrl)}" target="_blank" rel="noopener">Download Uploaded Joining Letter</a>` : ''}
        <button class="btn btn-sm btn-outline" id="vp-upload-join">Upload Joining Letter</button>
      </div>` : '';
    const body = `
      ${CC.profileHero({
        name: p.name, id: p.id,
        subtitle: `${CC.escapeHtml(p.designation || p.post_applied || roleLabel)} • ${CC.escapeHtml(p.department || 'No Department')}`,
        badgesHtml: `${CC.statusBadge(p.status || 'Active')} ${CC.badge(roleLabel, 'info')} ${p.experience ? CC.badge(p.experience + ' yrs exp', 'muted') : ''}`,
        meta: [
          { label: 'ID', value: p.id }, { label: 'Email', value: p.email || '-' },
          { label: 'Phone', value: p.phone || '-' }, { label: 'Department', value: p.department || '-' }
        ]
      })}
      ${actions}
      <div class="profile-stats">
        ${CC.profileStat('🏢', p.department || '-', 'Department')}
        ${CC.profileStat('📘', subjects.length, 'Subjects')}
        ${CC.profileStat('💰', p.salary ? ((p.salary_currency||'INR')+' '+p.salary) : '—', 'Salary')}
        ${CC.profileStat('🗓️', attendanceMarked, 'Attendance Entries')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>👤 Profile Details</h4><div class="kv-list">
          ${CC.kv('Full Name', p.name)}${CC.kv('Role', roleLabel)}${CC.kv('Designation/Post', p.designation || p.post_applied)}${CC.kv('Employee Code', p.employee_code)}${CC.kv('Experience', (p.experience ?? '-') + (p.experience ? ' years' : ''))}${CC.kv('Status', p.status || 'Active')}
        </div></div>
        <div class="info-card"><h4>📞 Contact & Assignment</h4><div class="kv-list">
          ${CC.kv('Email', p.email)}${CC.kv('Phone', p.phone)}${CC.kv('Department', p.department)}
        </div><div class="section-title" style="margin-top:12px">Subjects</div><div class="chip-list">${subjects.length ? subjects.map(s=>`<span class="chip">${CC.escapeHtml(s)}</span>`).join('') : '<span class="muted">No subjects assigned</span>'}</div></div>
        ${isTeacherLike ? `<div class="info-card"><h4>💼 Employment & Salary</h4><div class="kv-list">${CC.kv('Joining Date', p.joining_date ? CC.formatDate(p.joining_date) : '-')}${CC.kv('Salary', p.salary ? ((p.salary_currency||'INR')+' '+p.salary) : 'Not set')}${CC.kv('Joining Letter', p.joining_letter_file ? (p.joining_letter_name || p.joining_letter_file) : 'Not uploaded')}</div></div>` : ''}
      </div>`;
    CC.openModal({ title: `${roleLabel} Profile - ${p.name}`, bodyHtml: body, onMount: (close, root) => {
      if (!isTeacherLike) return;
      const idc = root.querySelector('#vp-idcard'); if (idc) idc.onclick = () => CCCards && CCCards.printTeacherIdCard(p);
      const jl = root.querySelector('#vp-join'); if (jl) jl.onclick = () => CCCards && CCCards.printJoiningLetter(p);
      const up = root.querySelector('#vp-upload-join'); if (up) up.onclick = () => openJoiningLetterUpload(p, close);
    }});
  }

  function renderFaculty() {
    CC.setPageTitle("Faculty Management");
    if (CCAuth.requireRole(["admin"])) {
      renderFacultyAdmin(); return;
    }
    const faculty = CCStorage.getAll("faculty");
    CC.setContent(`
      <div class="page-header"><h2>Faculty</h2></div>
      <div class="card section"><div class="card-title">Faculty Directory</div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Designation</th><th>Subjects</th><th>Experience</th><th>Action</th></tr></thead>
        <tbody>${faculty.map(f => `<tr><td>${CC.escapeHtml(f.id)}</td><td>${CC.escapeHtml(f.name)}</td><td>${CC.escapeHtml(f.department||'-')}</td><td>${CC.escapeHtml(f.designation||'-')}</td><td>${CC.escapeHtml((f.subjects||[]).join(", "))}</td><td>${CC.escapeHtml(f.experience)} yrs</td><td><button class="btn btn-sm btn-light" data-view="${f.id}">View</button></td></tr>`).join("") || `<tr><td colspan="7">${CC.emptyState('No faculty found')}</td></tr>`}</tbody>
      </table></div>`);
    CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewPersonProfile('faculty', b.dataset.view, 'Faculty'));
  }

  async function openJoiningLetterUpload(person, closeProfile) {
    CC.openModal({
      title: `Upload Joining Letter - ${person.name || person.id}`,
      bodyHtml: `<form id="jl-form" class="form"><div class="form-group"><label>Joining Letter File (PDF/Image) *</label><input type="file" id="jl-file" accept=".pdf,image/*,.doc,.docx" required></div><p class="small-note">This joins the letter/order to Teacher/Faculty ID <strong>${CC.escapeHtml(person.id)}</strong> so it can be downloaded anytime from admin and teacher portal.</p><div id="jl-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="jl-c">Cancel</button><button class="btn btn-primary" id="jl-s">Upload</button>`,
      onMount: (close, root) => {
        root.querySelector('#jl-c').onclick = close;
        root.querySelector('#jl-s').onclick = async () => {
          const f = root.querySelector('#jl-file').files && root.querySelector('#jl-file').files[0];
          if (!f) { root.querySelector('#jl-err').textContent = 'Please choose a file.'; return; }
          const fd = new FormData(); fd.append('document', f);
          try {
            const token = CCApi.getToken ? CCApi.getToken() : null;
            const resp = await fetch('/api/admin/teachers/' + encodeURIComponent(person.id) + '/joining-letter', { method:'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body: fd });
            const data = await resp.json().catch(()=>({}));
            if (!resp.ok) throw new Error(data.error || data.message || 'Upload failed');
            if (CCStorage.refresh) { await CCStorage.refresh('teachers'); await CCStorage.refresh('faculty'); }
            CC.toast('Joining letter uploaded and linked to ID.', 'success'); close(); if (closeProfile) closeProfile();
          } catch (e) { root.querySelector('#jl-err').textContent = e.message || 'Upload failed.'; }
        };
      }
    });
  }

  function renderFacultyAdmin() {
    function draw() {
      const faculty = CCStorage.getAll("faculty");
      CC.setContent(`
        <div class="page-header"><h2>Faculty</h2><button class="btn btn-primary" id="add-fac">+ Add Faculty</button></div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Designation</th><th>Subjects</th><th>Actions</th></tr></thead>
          <tbody>${faculty.map(f=>`<tr><td>${CC.escapeHtml(f.id)}</td><td>${CC.escapeHtml(f.name)}</td><td>${CC.escapeHtml(f.department||'-')}</td><td>${CC.escapeHtml(f.designation||'-')}</td><td>${CC.escapeHtml((f.subjects||[]).join(', '))}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${f.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${f.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${f.id}">Delete</button></td></tr>`).join('') || `<tr><td colspan="6">${CC.emptyState('No faculty found')}</td></tr>`}</tbody></table></div>`);
      CC.byId('add-fac').onclick = () => openFacultyForm();
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewPersonProfile('faculty', b.dataset.view, 'Faculty'));
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openFacultyForm(b.dataset.edit));
      CC.qsa('[data-del]').forEach(b=>b.onclick=async()=>{const ok=await CC.confirmDialog('Delete faculty?'); if(!ok)return; CCStorage.remove('faculty',b.dataset.del); CC.toast('Deleted','success'); draw();});
    }
    function openFacultyForm(id) {
      const f = id ? CCStorage.getById('faculty', id) : null;
      const suggestedId = f ? f.id : (CC.nextId ? CC.nextId('faculty', 'FAC', 3, { start: 1 }) : (CC.uid ? CC.uid('FAC') : ('FAC' + Date.now())));
      CC.openModal({
        title: f ? 'Edit Faculty' : 'Add Faculty',
        bodyHtml: `<form id="fac-form" class="form"><div class="form-grid">
          <div class="form-group"><label>Faculty/Teacher ID *</label><input name="id" id="faculty-id-input" value="${CC.escapeHtml(f?.id||suggestedId)}" ${f?'readonly':''} required placeholder="Enter Faculty/Teacher ID to auto-fill"></div>
          <div class="form-group"><label>Name *</label><input name="name" value="${CC.escapeHtml(f?.name||'')}" required></div>
          <div class="form-group"><label>Email</label><input name="email" value="${CC.escapeHtml(f?.email||'')}"></div>
          <div class="form-group"><label>Phone</label><input name="phone" value="${CC.escapeHtml(f?.phone||'')}"></div>
          <div class="form-group"><label>Department</label><select name="department">${deptOptions(f?.department||'')}</select></div>
          <div class="form-group"><label>Designation</label><input name="designation" value="${CC.escapeHtml(f?.designation||'')}"></div>
          <div class="form-group" style="grid-column:1/-1"><label>Subjects (comma separated)</label><input name="subjects" value="${CC.escapeHtml((f?.subjects||[]).join(', '))}"></div>
          <div class="form-group"><label>Experience</label><input type="number" name="experience" value="${CC.escapeHtml(f?.experience??0)}"></div>
          <div class="form-group"><label>Portal Password ${f?'(leave blank to keep)':'*'}</label><div class="password-wrap"><input type="password" id="faculty-pw" name="password" ${f?'':'required'}><button type="button" class="password-toggle" data-target="faculty-pw" aria-label="Show password" title="Show password">👁</button></div></div>
        </div><p class="small-note" id="faculty-id-hint">Tip: Enter an existing Faculty/Teacher ID to auto-fill details (no manual re-entry).</p><div id="fac-err" class="form-error"></div></form>`,
        footerHtml: `<button class="btn btn-outline" id="fc">Cancel</button><button class="btn btn-primary" id="fs">Save</button>`,
        onMount: (close, root) => {
          root.querySelector('#fc').onclick = close;
          const form = root.querySelector('#fac-form');
          const idInput = root.querySelector('#faculty-id-input');
          const hint = root.querySelector('#faculty-id-hint');
          function fillFacultyById(idVal, silent) {
            const val = String(idVal || '').trim(); if (!val) return;
            const source = CCStorage.getById('faculty', val) || CCStorage.getById('teachers', val);
            if (!source) { if (!silent && hint) hint.textContent = 'No existing faculty/teacher found for this ID. You can create a new record.'; return; }
            const set = (name, v) => { const el = form.querySelector(`[name="${name}"]`); if (!el) return; if (name === 'subjects') el.value = (Array.isArray(v)?v.join(', '):(v||'')); else el.value = (v ?? ''); };
            ['name','email','phone','department','designation','experience','status'].forEach(k => set(k, source[k]));
            set('subjects', source.subjects || []);
            if (hint) hint.textContent = `Auto-filled details from existing record: ${source.name || val}.`;
            if (!silent) CC.toast('Faculty/Teacher details auto-filled.', 'info');
          }
          if (idInput && !f) {
            idInput.addEventListener('change', () => fillFacultyById(idInput.value));
            idInput.addEventListener('blur', () => fillFacultyById(idInput.value, true));
          }
          root.querySelector('#fs').onclick = async () => {
            const fd = new FormData(root.querySelector('#fac-form')); const data = Object.fromEntries(fd.entries()); const pw = data.password; delete data.password;
            if(!data.id||!data.name){root.querySelector('#fac-err').textContent='ID and name required'; return;}
            data.subjects = data.subjects ? data.subjects.split(',').map(s=>s.trim()).filter(Boolean):[];
            data.experience = Number(data.experience||0);
            try { if(f) CCStorage.update('faculty',f.id,data); else CCStorage.add('faculty',data); await createOrUpdateUser({username:data.id,password:pw,role:'faculty',name:data.name,ref_id:data.id}); CC.toast('Saved','success'); close(); draw(); }
            catch(e){ root.querySelector('#fac-err').textContent=e.message; }
          };
        }
      });
    }
    draw();
  }

  function renderDepartments() {
    CC.setPageTitle("Department Management");
    if (!CCAuth.requireRole(["admin"])) return renderDepartmentsReadOnly();
    function draw() {
      const depts = CCStorage.getAll("departments");
      CC.setContent(`<div class="page-header"><h2>Departments</h2><button class="btn btn-primary" id="add-dept">+ Add Department</button></div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Code</th><th>HOD</th><th>Students</th><th>Actions</th></tr></thead>
        <tbody>${depts.map(d=>`<tr><td>${CC.escapeHtml(d.id)}</td><td>${CC.escapeHtml(d.name)}</td><td>${CC.escapeHtml(d.code)}</td><td>${CC.escapeHtml(d.hod)}</td><td>${CC.escapeHtml(d.students)}</td>
        <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${d.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${d.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${d.id}">Delete</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState('No departments')}</td></tr>`}</tbody></table></div>`);
      CC.byId('add-dept').onclick=()=>openDeptForm();
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewDepartment(b.dataset.view));
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openDeptForm(b.dataset.edit));
      CC.qsa('[data-del]').forEach(b=>b.onclick=async()=>{const ok=await CC.confirmDialog('Delete department?'); if(!ok)return; CCStorage.remove('departments',b.dataset.del); CC.toast('Deleted','success'); draw();});
    }
    function openDeptForm(id){ const d=id?CCStorage.getById('departments',id):null; const sid=d?d.id:(CC.nextId?CC.nextId('departments','DEPT',2,{start:1}):(CC.uid?CC.uid('DEPT'):('DEPT'+Date.now()))); CC.openModal({title:d?'Edit Department':'Add Department', bodyHtml:`<form id="df" class="form"><div class="form-grid">
      <div class="form-group"><label>ID *</label><input name="id" value="${CC.escapeHtml(d?.id||sid)}" ${d?'readonly':''} required></div>
      <div class="form-group"><label>Name *</label><input name="name" value="${CC.escapeHtml(d?.name||'')}" required></div>
      <div class="form-group"><label>Code *</label><input name="code" value="${CC.escapeHtml(d?.code||'')}" required></div>
      <div class="form-group"><label>HOD</label><input name="hod" value="${CC.escapeHtml(d?.hod||'')}"></div>
      <div class="form-group"><label>Students</label><input type="number" name="students" value="${CC.escapeHtml(d?.students??0)}"></div>
    </div><div id="de" class="form-error"></div></form>`, footerHtml:`<button class="btn btn-outline" id="dc">Cancel</button><button class="btn btn-primary" id="ds">Save</button>`, onMount:(close,root)=>{root.querySelector('#dc').onclick=close; root.querySelector('#ds').onclick=()=>{const fd=new FormData(root.querySelector('#df')); const data=Object.fromEntries(fd.entries()); if(!data.id||!data.name||!data.code){root.querySelector('#de').textContent='ID, name, code required';return;} data.students=Number(data.students||0); if(d) CCStorage.update('departments',d.id,data); else CCStorage.add('departments',data); CC.toast('Saved','success'); close(); draw();};}});
    }
    draw();
  }
  function renderDepartmentsReadOnly(){ const depts=CCStorage.getAll('departments'); CC.setContent(`<div class="page-header"><h2>Departments</h2></div><div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Code</th><th>HOD</th><th>Students</th><th>Action</th></tr></thead><tbody>${depts.map(d=>`<tr><td>${CC.escapeHtml(d.id)}</td><td>${CC.escapeHtml(d.name)}</td><td>${CC.escapeHtml(d.code)}</td><td>${CC.escapeHtml(d.hod)}</td><td>${CC.escapeHtml(d.students)}</td><td><button class="btn btn-sm btn-light" data-view="${d.id}">View</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState('No departments')}</td></tr>`}</tbody></table></div>`); CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewDepartment(b.dataset.view)); }

  function renderCourses() {
    CC.setPageTitle("Course Management");
    if (!CCAuth.requireRole(["admin"])) return renderCoursesReadOnly();
    function draw() {
      const courses = CCStorage.getAll("courses");
      CC.setContent(`<div class="page-header"><h2>Courses</h2><button class="btn btn-primary" id="add-course">+ Add Course</button></div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Duration</th><th>Semesters</th><th>Actions</th></tr></thead>
        <tbody>${courses.map(c=>`<tr><td>${CC.escapeHtml(c.id)}</td><td>${CC.escapeHtml(c.name)}</td><td>${CC.escapeHtml(c.department)}</td><td>${CC.escapeHtml(c.duration)}</td><td>${CC.escapeHtml(c.semesters)}</td>
        <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${c.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${c.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${c.id}">Delete</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState('No courses')}</td></tr>`}</tbody></table></div>`);
      CC.byId('add-course').onclick=()=>openCourseForm();
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewCourse(b.dataset.view));
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openCourseForm(b.dataset.edit));
      CC.qsa('[data-del]').forEach(b=>b.onclick=async()=>{const ok=await CC.confirmDialog('Delete course?'); if(!ok)return; CCStorage.remove('courses',b.dataset.del); CC.toast('Deleted','success'); draw();});
    }
    function openCourseForm(id){ const c=id?CCStorage.getById('courses',id):null; const sid=c?c.id:(CC.nextId?CC.nextId('courses','CRS',2,{start:1}):(CC.uid?CC.uid('CRS'):('CRS'+Date.now()))); CC.openModal({title:c?'Edit Course':'Add Course', bodyHtml:`<form id="cf" class="form"><div class="form-grid">
      <div class="form-group"><label>ID *</label><input name="id" value="${CC.escapeHtml(c?.id||sid)}" ${c?'readonly':''} required></div>
      <div class="form-group"><label>Name *</label><input name="name" value="${CC.escapeHtml(c?.name||'')}" required></div>
      <div class="form-group"><label>Department *</label><select name="department" required>${deptOptions(c?.department||'')}</select></div>
      <div class="form-group"><label>Duration</label><input name="duration" value="${CC.escapeHtml(c?.duration||'4 Years')}"></div>
      <div class="form-group"><label>Semesters</label><input type="number" name="semesters" value="${CC.escapeHtml(c?.semesters??8)}"></div>
    </div><div id="ce" class="form-error"></div></form>`, footerHtml:`<button class="btn btn-outline" id="cc">Cancel</button><button class="btn btn-primary" id="cs">Save</button>`, onMount:(close,root)=>{root.querySelector('#cc').onclick=close; root.querySelector('#cs').onclick=()=>{const fd=new FormData(root.querySelector('#cf')); const data=Object.fromEntries(fd.entries()); if(!data.id||!data.name||!data.department){root.querySelector('#ce').textContent='Required fields missing';return;} data.semesters=Number(data.semesters||8); if(c) CCStorage.update('courses',c.id,data); else CCStorage.add('courses',data); CC.toast('Saved','success'); close(); draw();};}});
    }
    draw();
  }
  function renderCoursesReadOnly(){ const courses=CCStorage.getAll('courses'); CC.setContent(`<div class="page-header"><h2>Courses</h2></div><div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Department</th><th>Duration</th><th>Semesters</th><th>Action</th></tr></thead><tbody>${courses.map(c=>`<tr><td>${CC.escapeHtml(c.id)}</td><td>${CC.escapeHtml(c.name)}</td><td>${CC.escapeHtml(c.department)}</td><td>${CC.escapeHtml(c.duration)}</td><td>${CC.escapeHtml(c.semesters)}</td><td><button class="btn btn-sm btn-light" data-view="${c.id}">View</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState('No courses')}</td></tr>`}</tbody></table></div>`); CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewCourse(b.dataset.view)); }

  function renderFacultyView() {
    CC.setPageTitle("Assigned Students");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Faculty", "Assigned Students"]);
    const user = CCAuth.currentUser();
    const faculty = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username)) || CCStorage.getById("teachers", (user.facultyId || user.ref_id || user.username));
    function draw() {
      const allStudents = CCStorage.getAll("students");
      const assignments = CCStorage.getAll("teacher_assignments").filter(a => a.teacherId === (user.facultyId || user.ref_id || user.username) && (a.status || 'Active') !== 'Inactive' && !a.deleted_at);
      let rows = [];
      let sourceLabel = '';
      if (assignments.length) {
        const map = new Map();
        assignments.forEach(a => {
          const s = allStudents.find(x => x.id === a.studentId) || { id: a.studentId, name: a.studentName, department: a.department, course: a.course, semester: a.semester, email: '' };
          if (!map.has(s.id)) map.set(s.id, { student: s, subjects: new Set(), sections: new Set(), count: 0 });
          const item = map.get(s.id);
          item.count++;
          if (a.subject) item.subjects.add(a.subject);
          if (a.section) item.sections.add(a.section);
        });
        rows = Array.from(map.values());
        sourceLabel = `Showing ${rows.length} student(s) explicitly assigned to you by admin (${assignments.length} assignment record${assignments.length>1?'s':''}).`;
      } else {
        const students = allStudents.filter(s => !faculty || s.department === faculty.department);
        rows = students.map(s => ({ student: s, subjects: new Set(), sections: new Set(), count: 0 }));
        sourceLabel = `No explicit assignments found. Showing students from ${faculty?.department || "all departments"} (department-based fallback).`;
      }
      CC.setContent(`<div class="page-header"><h2>Assigned Students</h2></div>
        <div class="card section"><div class="card-title">Assignment Scope</div><p class="muted">${CC.escapeHtml(sourceLabel)}</p>${assignments.length ? `<div class="chip-list" style="margin-top:8px"><span class="chip">Managed by Admin Assignments</span><span class="chip">Teacher: ${CC.escapeHtml(faculty?.name || user.name || (user.facultyId || user.ref_id || user.username))}</span></div>` : `<div class="alert info" style="margin-top:10px">Admin can assign specific students to you from <strong>Assignments</strong> for precise mapping.</div>`}</div>
        <div class="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Course</th><th>Sem</th><th>Subject/Section</th><th>Email</th><th>Actions</th></tr></thead>
        <tbody>${rows.map(r=>{ const s=r.student; const meta=[...r.subjects].join(', '); const sec=[...r.sections].join(', '); return `<tr><td>${CC.escapeHtml(s.id)}</td><td>${CC.escapeHtml(s.name||'-')}</td><td>${CC.escapeHtml(s.course||'-')}</td><td>${CC.escapeHtml(String(s.semester||'-'))}</td><td>${CC.escapeHtml([meta,sec].filter(Boolean).join(' • ')|| (r.count?`${r.count} mapping(s)`: 'Department based'))}</td><td>${CC.escapeHtml(s.email||'-')}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${s.id}">Profile</button><button class="btn btn-sm btn-primary" data-progress="${s.id}">Update Progress</button></td></tr>`; }).join("") || `<tr><td colspan="7">${CC.emptyState("No students found")}</td></tr>`}</tbody></table></div>`);
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewStudentForFaculty(b.dataset.view));
      CC.qsa('[data-progress]').forEach(b=>b.onclick=()=>openProgressForm(b.dataset.progress, draw));
    }
    draw();
  }

  async function viewStudentForFaculty(id) {
    const s = CCStorage.getById('students', id); if(!s) return;
    let progress=[]; try{ progress = await CCApi.get(`/api/students/${encodeURIComponent(id)}/progress`);}catch{}
    const att = CCStorage.getAll('attendance').filter(a => a.studentId === s.id);
    const present = att.filter(a => a.status === 'Present').length;
    const attPct = att.length ? Math.round((present / att.length) * 100) : 0;
    const body = `
      ${CC.profileHero({
        name: s.name, id: s.id,
        subtitle: `${CC.escapeHtml(s.department||'-')} • ${CC.escapeHtml(s.course||'-')} • Sem ${CC.escapeHtml(String(s.semester||'-'))}`,
        badgesHtml: `${CC.statusBadge(s.status || 'Active')} ${att.length ? CC.badge(attPct + '% Attendance', attPct < 75 ? 'danger' : 'success') : ''}`,
        meta: [
          { label: 'Student ID', value: s.id }, { label: 'Email', value: s.email || '-' },
          { label: 'Phone', value: s.phone || '-' }, { label: 'Academic Year', value: s.academicYear || '-' }
        ]
      })}
      <div class="profile-stats">
        ${CC.profileStat('🗓️', attPct + '%', 'Attendance')}
        ${CC.profileStat('✅', present + '/' + att.length, 'Present / Total')}
        ${CC.profileStat('📈', progress.length, 'Progress Updates')}
        ${CC.profileStat('🎓', s.semester || '-', 'Semester')}
      </div>
      <div class="info-grid section">
        <div class="info-card"><h4>👤 Personal</h4><div class="kv-list">${CC.kv('Name', s.name)}${CC.kv('Student ID', s.id)}${CC.kv('Email', s.email)}${CC.kv('Phone', s.phone)}</div></div>
        <div class="info-card"><h4>🎓 Academic</h4><div class="kv-list">${CC.kv('Department', s.department)}${CC.kv('Course', s.course)}${CC.kv('Semester', s.semester)}${CC.kv('Admission', CC.formatDate(s.admissionDate))}</div></div>
      </div>
      <div class="card"><div class="card-title">Progress Timeline</div>
        <div class="timeline" style="margin-top:10px">${progress.map(p=>`<div class="timeline-item"><strong>${CC.escapeHtml(p.category||'General')}</strong> <span class="tag">${CC.formatDate(p.date)} • ${CC.escapeHtml(p.updatedBy||'')}</span><p>${CC.escapeHtml(p.notes||'')}</p></div>`).join('') || '<p class="muted">No progress updates yet.</p>'}</div>
      </div>`;
    CC.openModal({ title: `Student Profile - ${s.name}`, bodyHtml: body });
  }

  function openProgressForm(studentId, refresh) {
    const s = CCStorage.getById('students', studentId);
    CC.openModal({
      title: `Update Progress - ${s ? s.name : studentId}`,
      bodyHtml: `<form id="prog-form" class="form">
        <div class="form-grid">
          <div class="form-group"><label>Category</label><select name="category">
            <option>Academic</option><option>Attendance</option><option>Project</option><option>Placement</option><option>Behavior</option><option>General</option>
          </select></div>
          <div class="form-group"><label>Progress Status</label><select name="progress_status">
            <option>On Track</option><option>Needs Attention</option><option>At Risk</option><option>Improving</option><option>Completed</option>
          </select></div>
          <div class="form-group"><label>Performance Level</label><select name="performance_level">
            <option>Excellent</option><option>Good</option><option selected>Average</option><option>Poor</option>
          </select></div>
          <div class="form-group"><label>Term / Semester</label><select name="term">
            <option value="">Current</option><option>Semester 1</option><option>Semester 2</option><option>Semester 3</option><option>Semester 4</option><option>Semester 5</option><option>Semester 6</option><option>Semester 7</option><option>Semester 8</option>
          </select></div>
          <div class="form-group"><label>Subject / Area</label><select name="subject_area">
            <option value="">General</option><option>Core Subjects</option><option>Lab / Practical</option><option>Assignments</option><option>Exams</option><option>Internship</option><option>Placement Prep</option><option>Attendance</option>
          </select></div>
          <div class="form-group"><label>Date</label><input type="date" name="date" value="${CC.todayISO()}"></div>
          <div class="form-group" style="grid-column:1/-1"><label>Progress Notes *</label><textarea name="notes" required placeholder="Enter detailed progress update..."></textarea></div>
        </div><div id="prog-err" class="form-error"></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" id="pc">Cancel</button><button class="btn btn-primary" id="ps">Save</button>`,
      onMount: (close, root) => {
        root.querySelector('#pc').onclick = close;
        root.querySelector('#ps').onclick = async () => {
          const fd = new FormData(root.querySelector('#prog-form')); const data = Object.fromEntries(fd.entries());
          if (!data.notes || !data.notes.trim()) { root.querySelector('#prog-err').textContent = 'Notes are required.'; return; }
          const meta = [data.progress_status, data.performance_level, data.term, data.subject_area].filter(Boolean).join(' | ');
          const payload = {
            studentId,
            category: data.category || 'General',
            date: data.date || CC.todayISO(),
            notes: `${data.notes.trim()}${meta ? `\n[${meta}]` : ''}`
          };
          try {
            await CCApi.post('/api/student-progress', payload);
            CC.toast('Student progress updated.', 'success'); close(); if (refresh) refresh();
          } catch (e) { root.querySelector('#prog-err').textContent = e.message || 'Failed to save.'; }
        };
      }
    });
  }

  async function renderStudentProfile() {
    CC.setPageTitle("My Profile");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Student", "My Profile"]);
    const user = CCAuth.currentUser();
    const s = CCStorage.getById("students", user.studentId);
    if (!s) { CC.setContent(CC.emptyState("Profile not found")); return; }
    let progress=[]; let apps=[]; let docsCount = 0; let notifCount = 0;
    try{ progress = await CCApi.get(`/api/students/${encodeURIComponent(s.id)}/progress`);}catch{}
    try{ if (CCStorage.refresh) await CCStorage.refresh('applications'); apps = CCStorage.getAll('applications').filter(a=>a.studentId===s.id);}catch{}
    try{ for(const a of apps.slice(0,6)){ const d = await CCApi.get(`/api/applications/${encodeURIComponent(a.id)}/documents`).catch(()=>[]); docsCount += (d||[]).length; } }catch{}
    try{ const n = await CCApi.get('/api/notifications').catch(()=>[]); const list = Array.isArray(n)?n:(n.items||n.notifications||[]); notifCount = list.filter(x=>!(x.read||x.is_read)).length; }catch{}
    const att = CCStorage.getAll('attendance').filter(a => a.studentId === s.id);
    const present = att.filter(a => a.status === 'Present').length;
    const attPct = att.length ? Math.round((present / att.length) * 100) : 0;

    CC.setContent(`
      ${CC.profileHero({
        name: s.name, id: s.id,
        subtitle: `${CC.escapeHtml(s.department||'-')} • ${CC.escapeHtml(s.course||'-')} • Semester ${CC.escapeHtml(String(s.semester||'-'))}`,
        badgesHtml: `${CC.statusBadge(s.status || 'Active')} ${CC.badge('Student Portal','info')} ${att.length ? CC.badge(attPct + '% Attendance', attPct < 75 ? 'warning' : 'success') : ''}`,
        meta: [
          { label: 'Student ID', value: s.id }, { label: 'Academic Year', value: s.academicYear || '-' },
          { label: 'Admission', value: CC.formatDate(s.admissionDate) }, { label: 'Email', value: s.email || '-' }
        ]
      })}
      <div class="profile-stats">
        ${CC.profileStat('🗓️', attPct + '%', 'Overall Attendance')}
        ${CC.profileStat('📈', progress.length, 'Progress Updates')}
        ${CC.profileStat('💼', apps.length, 'Applications')}
        ${CC.profileStat('📎', docsCount, 'Uploaded Documents')}
      </div>
      <div class="card section">
        <div class="tabs" role="tablist">
          <button class="tab-btn active" data-tab="overview">Overview</button>
          <button class="tab-btn" data-tab="academics">Academics & Attendance</button>
          <button class="tab-btn" data-tab="progress">Progress Timeline</button>
          <button class="tab-btn" data-tab="applications">Applications</button>
        </div>
        <div id="profile-tab-overview" class="tab-panel">
          <div class="info-grid">
            <div class="info-card"><h4>👤 Personal Information</h4><div class="kv-list">
              ${CC.kv('Full Name', s.name)}${CC.kv('Student ID', s.id)}${CC.kv('Email', s.email)}${CC.kv('Phone', s.phone)}${CC.kv('Status', s.status || 'Active')}
            </div></div>
            <div class="info-card"><h4>🎓 Academic Information</h4><div class="kv-list">
              ${CC.kv('Department', s.department)}${CC.kv('Course', s.course)}${CC.kv('Semester', s.semester)}${CC.kv('Academic Year', s.academicYear)}${CC.kv('Admission Date', CC.formatDate(s.admissionDate))}
            </div></div>
            <div class="info-card"><h4>🔔 Quick Summary</h4><div class="kv-list">
              ${CC.kv('Unread Notifications', notifCount)}${CC.kv('Present / Total Classes', present + ' / ' + att.length)}${CC.kv('Latest Progress', progress[0] ? (progress[0].category || 'General') + ' • ' + CC.formatDate(progress[0].date) : 'No updates yet')}
            </div>
            <div class="profile-actions" style="margin-top:12px;flex-wrap:wrap">
              <button class="btn btn-sm btn-primary" id="print-my-id-card">Print/Download My ID Card</button>
              <button class="btn btn-sm btn-outline" id="go-attendance">View Attendance</button>
              <button class="btn btn-sm btn-outline" id="go-apps">My Applications</button>
            </div></div>
          </div>
        </div>
        <div id="profile-tab-academics" class="tab-panel hidden">
          <div class="grid-2">
            <div class="info-card"><h4>📊 Attendance Snapshot</h4>
              <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
                ${CC.progressRing ? CC.progressRing(attPct, 'Attendance') : ''}
                <div class="kv-list" style="flex:1">
                  ${CC.kv('Overall', attPct + '%')}${CC.kv('Present', present)}${CC.kv('Total Records', att.length)}${CC.kv('Status', attPct < 75 ? 'Below 75% (Needs Attention)' : 'On Track')}
                </div>
              </div>
            </div>
            <div class="info-card"><h4>📘 Program Details</h4><div class="kv-list">
              ${CC.kv('Course', s.course)}${CC.kv('Department', s.department)}${CC.kv('Current Semester', s.semester)}${CC.kv('Academic Year', s.academicYear)}
            </div></div>
          </div>
        </div>
        <div id="profile-tab-progress" class="tab-panel hidden">
          <div class="timeline">${progress.map(p=>`<div class="timeline-item"><strong>${CC.escapeHtml(p.category||'General')}</strong> <span class="tag">${CC.formatDate(p.date)} • ${CC.escapeHtml(p.updatedBy||'')}</span><p>${CC.escapeHtml(p.notes||'')}</p></div>`).join('') || '<p class="muted">No progress updates yet.</p>'}</div>
        </div>
        <div id="profile-tab-applications" class="tab-panel hidden">
          <div class="table-wrap"><table><thead><tr><th>Opportunity</th><th>Applied</th><th>Status</th></tr></thead><tbody>${apps.map(a=>`<tr><td>${CC.escapeHtml(a.opportunityId)}</td><td>${CC.formatDate(a.appliedDate)}</td><td>${CC.statusBadge(a.status)}</td></tr>`).join('') || `<tr><td colspan="3">${CC.emptyState('No applications yet','Apply from Opportunities module.')}</td></tr>`}</tbody></table></div>
        </div>
      </div>`);
    CC.qsa('.tab-btn').forEach(btn => btn.onclick = () => {
      CC.qsa('.tab-btn').forEach(b=>b.classList.toggle('active', b===btn));
      CC.qsa('.tab-panel').forEach(p=>p.classList.add('hidden'));
      const panel = document.getElementById('profile-tab-' + btn.dataset.tab);
      if (panel) panel.classList.remove('hidden');
    });
    const ga = CC.byId('go-attendance'); if (ga && window.CCApp) ga.onclick = () => CCApp.navigate('attendance');
    const gap = CC.byId('go-apps'); if (gap && window.CCApp) gap.onclick = () => CCApp.navigate('applications');
    const pid = CC.byId('print-my-id-card'); if (pid) pid.onclick = () => CCCards && CCCards.printStudentIdCard(s);
  }

  function viewDepartment(id) {
    const d = CCStorage.getById('departments', id); if (!d) return;
    const students = CCStorage.getAll('students').filter(s => s.department === d.name);
    const faculty = CCStorage.getAll('faculty').filter(f => f.department === d.name);
    const teachers = CCStorage.getAll('teachers').filter(t => t.department === d.name);
    const courses = CCStorage.getAll('courses').filter(c => c.department === d.name);
    const body = `
      ${CC.profileHero({
        name: d.name, id: d.id,
        subtitle: `Department • Code ${CC.escapeHtml(d.code || '-')}`,
        badgesHtml: `${CC.badge('Department','info')} ${CC.badge((d.students || students.length) + ' Students','muted')}`,
        meta: [
          { label: 'Department ID', value: d.id }, { label: 'Code', value: d.code || '-' },
          { label: 'HOD', value: d.hod || '-' }, { label: 'Total Students', value: d.students ?? students.length }
        ],
        iconText: (d.code || d.name || 'D').slice(0,2).toUpperCase()
      })}
      <div class="profile-stats">
        ${CC.profileStat('🎓', students.length, 'Students')}
        ${CC.profileStat('👩‍🏫', faculty.length + teachers.length, 'Faculty/Teachers')}
        ${CC.profileStat('📘', courses.length, 'Courses')}
        ${CC.profileStat('🏷️', d.code || '-', 'Code')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>🏢 Department Details</h4><div class="kv-list">
          ${CC.kv('Name', d.name)}${CC.kv('Code', d.code)}${CC.kv('Head of Department', d.hod)}${CC.kv('Recorded Students', d.students ?? students.length)}
        </div></div>
        <div class="info-card"><h4>📘 Courses</h4><div class="chip-list">${courses.length ? courses.map(c=>`<span class="chip">${CC.escapeHtml(c.name)}</span>`).join('') : '<span class="muted">No courses mapped</span>'}</div>
        <div class="section-title" style="margin-top:12px">People</div><div class="kv-list">${CC.kv('Faculty', faculty.length)}${CC.kv('Teachers', teachers.length)}</div></div>
      </div>`;
    CC.openModal({ title: `Department - ${d.name}`, bodyHtml: body });
  }

  function viewCourse(id) {
    const c = CCStorage.getById('courses', id); if (!c) return;
    const students = CCStorage.getAll('students').filter(s => s.course === c.name);
    const dept = CCStorage.getAll('departments').find(d => d.name === c.department);
    const body = `
      ${CC.profileHero({
        name: c.name, id: c.id,
        subtitle: `${CC.escapeHtml(c.department || '-')} • ${CC.escapeHtml(c.duration || '-')}`,
        badgesHtml: `${CC.badge('Course','info')} ${CC.badge((c.semesters || '-') + ' Semesters','muted')}`,
        meta: [
          { label: 'Course ID', value: c.id }, { label: 'Department', value: c.department || '-' },
          { label: 'Duration', value: c.duration || '-' }, { label: 'Semesters', value: c.semesters || '-' }
        ],
        iconText: 'CR'
      })}
      <div class="profile-stats">
        ${CC.profileStat('🎓', students.length, 'Enrolled Students')}
        ${CC.profileStat('🗓️', c.semesters || '-', 'Semesters')}
        ${CC.profileStat('🏢', dept ? (dept.code || 'Dept') : (c.department || '-'), 'Department')}
        ${CC.profileStat('⏱️', c.duration || '-', 'Duration')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>📘 Course Details</h4><div class="kv-list">
          ${CC.kv('Course Name', c.name)}${CC.kv('Course ID', c.id)}${CC.kv('Department', c.department)}${CC.kv('Duration', c.duration)}${CC.kv('Total Semesters', c.semesters)}
        </div></div>
        <div class="info-card"><h4>📊 Enrollment Snapshot</h4><div class="kv-list">
          ${CC.kv('Students in Course', students.length)}${CC.kv('Department Code', dept ? dept.code : '-')}${CC.kv('HOD', dept ? dept.hod : '-')}
        </div></div>
      </div>`;
    CC.openModal({ title: `Course - ${c.name}`, bodyHtml: body });
  }

  function teacherOptions(selected) {
    const teachers = [...CCStorage.getAll('teachers'), ...CCStorage.getAll('faculty')];
    const uniq = [];
    const seen = new Set();
    teachers.forEach(t => { if (!t || !t.id || seen.has(t.id)) return; seen.add(t.id); uniq.push(t); });
    return `<option value="">Select teacher/faculty</option>` + uniq.map(t => `<option value="${CC.escapeHtml(t.id)}" ${selected===t.id?'selected':''}>${CC.escapeHtml(t.name || t.id)} (${CC.escapeHtml(t.id)})${t.department ? ' - ' + CC.escapeHtml(t.department) : ''}</option>`).join('');
  }
  function studentOptions(selected) {
    const students = CCStorage.getAll('students');
    return `<option value="">Select student</option>` + students.map(s => `<option value="${CC.escapeHtml(s.id)}" ${selected===s.id?'selected':''}>${CC.escapeHtml(s.name || s.id)} (${CC.escapeHtml(s.id)})${s.department ? ' - ' + CC.escapeHtml(s.department) : ''}</option>`).join('');
  }

  function renderAssignmentsAdmin() {
    if (!CCAuth.requireRole(['admin'])) return;
    CC.setPageTitle('Teacher-Student Assignments');
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(['Admin', 'Assignments']);
    const state = { q: '', teacher: '', status: '' };
    function draw() {
      let items = CCStorage.getAll('teacher_assignments');
      const teachersCount = new Set(items.map(i=>i.teacherId).filter(Boolean)).size;
      const studentsCount = new Set(items.map(i=>i.studentId).filter(Boolean)).size;
      if (state.q) { const q = state.q.toLowerCase(); items = items.filter(i => [i.teacherName,i.teacherId,i.studentName,i.studentId,i.subject,i.section,i.department,i.course].some(v=>String(v||'').toLowerCase().includes(q))); }
      if (state.teacher) items = items.filter(i => i.teacherId === state.teacher);
      if (state.status) items = items.filter(i => (i.status || 'Active') === state.status);
      const teacherFilterOpts = [...new Set(CCStorage.getAll('teacher_assignments').map(i=>i.teacherId).filter(Boolean))].map(id => {
        const a = CCStorage.getAll('teacher_assignments').find(x=>x.teacherId===id); return `<option value="${CC.escapeHtml(id)}" ${state.teacher===id?'selected':''}>${CC.escapeHtml((a&&a.teacherName)||id)} (${CC.escapeHtml(id)})</option>`;
      }).join('');
      CC.setContent(`
        <div class="page-header"><h2>Teacher-Student Assignments</h2><div class="quick-actions"><button class="btn btn-outline" id="refresh-assignments">Refresh</button><button class="btn btn-primary" id="add-assignment">+ Assign Student</button></div></div>
        <div class="profile-stats">
          ${CC.profileStat('🔗', CCStorage.getAll('teacher_assignments').length, 'Total Assignments')}
          ${CC.profileStat('🧑‍🏫', teachersCount, 'Teachers Assigned')}
          ${CC.profileStat('🎓', studentsCount, 'Students Assigned')}
          ${CC.profileStat('✅', CCStorage.getAll('teacher_assignments').filter(a=>(a.status||'Active')==='Active').length, 'Active')}
        </div>
        <div class="card section"><div class="card-title">How assignment works</div><p class="muted">Admin can explicitly assign students to teachers/faculty (by subject/section/semester). Faculty will see assigned students in <strong>Assigned Students</strong>. If no explicit assignments exist for a faculty member, the system falls back to department-based visibility.</p></div>
        <div class="card section">
          <div class="toolbar">
            <input id="assign-q" placeholder="Search teacher, student, subject..." value="${CC.escapeHtml(state.q)}">
            <select id="assign-teacher"><option value="">All Teachers</option>${teacherFilterOpts}</select>
            <select id="assign-status"><option value="">All Status</option><option ${state.status==='Active'?'selected':''}>Active</option><option ${state.status==='Inactive'?'selected':''}>Inactive</option></select>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Teacher</th><th>Student</th><th>Dept/Course</th><th>Sem</th><th>Subject</th><th>Section</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>${items.map(a=>`<tr><td><strong>${CC.escapeHtml(a.teacherName||a.teacherId||'-')}</strong><div class="tag">${CC.escapeHtml(a.teacherId||'')}</div></td><td><strong>${CC.escapeHtml(a.studentName||a.studentId||'-')}</strong><div class="tag">${CC.escapeHtml(a.studentId||'')}</div></td><td>${CC.escapeHtml([a.department,a.course].filter(Boolean).join(' • ')||'-')}</td><td>${CC.escapeHtml(String(a.semester||'-'))}</td><td>${CC.escapeHtml(a.subject||'-')}</td><td>${CC.escapeHtml(a.section||'-')}</td><td>${CC.statusBadge(a.status||'Active')}</td><td class="table-actions"><button class="btn btn-sm btn-light" data-view="${a.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${a.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${a.id}">Delete</button></td></tr>`).join('') || `<tr><td colspan="8">${CC.emptyState('No assignments found','Create an assignment to map students to teachers.')}</td></tr>`}</tbody></table></div>
        </div>`);
      const aq = CC.byId('assign-q'); if (aq) aq.oninput = e => { const pos=e.target.selectionStart; state.q=e.target.value; draw(); const el=CC.byId('assign-q'); if(el){el.focus(); try{el.setSelectionRange(pos,pos);}catch(_){}} };
      const at = CC.byId('assign-teacher'); if (at) at.onchange = e => { state.teacher = e.target.value; draw(); };
      const as = CC.byId('assign-status'); if (as) as.onchange = e => { state.status = e.target.value; draw(); };
      CC.byId('add-assignment').onclick = () => openAssignmentForm(null, draw);
      CC.byId('refresh-assignments').onclick = async () => { if (CCStorage.refresh) await CCStorage.refresh('teacher_assignments'); draw(); };
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewAssignment(b.dataset.view));
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>openAssignmentForm(b.dataset.edit, draw));
      CC.qsa('[data-del]').forEach(b=>b.onclick=async()=>{ const ok = await CC.confirmDialog('Delete this assignment?'); if(!ok) return; CCStorage.remove('teacher_assignments', b.dataset.del); CC.toast('Assignment deleted.','success'); draw(); });
    }

    function openAssignmentForm(id, refresh) {
      const a = id ? CCStorage.getById('teacher_assignments', id) : null;
      const suggestedId = a ? a.id : ('ASN' + Date.now() + Math.floor(Math.random()*1000));
      CC.openModal({
        title: a ? 'Edit Assignment' : 'Assign Student to Teacher',
        bodyHtml: `<form id="assign-form" class="form"><div class="form-grid">
          <div class="form-group"><label>Assignment ID</label><input name="id" value="${CC.escapeHtml(a?.id||suggestedId)}" ${a?'readonly':''}></div>
          <div class="form-group"><label>Teacher/Faculty ID *</label><div style="display:flex;gap:8px"><select name="teacherId" id="assign-teacher-id" required style="flex:1">${teacherOptions(a?.teacherId||'')}</select></div></div>
          <div class="form-group"><label>Student *</label><select name="studentId" required>${studentOptions(a?.studentId||'')}</select></div>
          <div class="form-group"><label>Subject</label><input name="subject" id="assign-subject" value="${CC.escapeHtml(a?.subject||'')}" placeholder="e.g. Data Structures"></div>
          <div class="form-group"><label>Section / Batch</label><input name="section" value="${CC.escapeHtml(a?.section||'')}" placeholder="e.g. A / Batch 1"></div>
          <div class="form-group"><label>Status</label><select name="status"><option ${(a?.status||'Active')==='Active'?'selected':''}>Active</option><option ${(a?.status||'')==='Inactive'?'selected':''}>Inactive</option></select></div>
          <div class="form-group" style="grid-column:1/-1"><label>Notes</label><textarea name="notes" placeholder="Optional notes (mentor mapping, lab group, etc.)">${CC.escapeHtml(a?.notes||'')}</textarea></div>
        </div><div id="assign-teacher-info" class="alert info" style="margin-top:8px">Select/enter Teacher ID to auto-pick teacher details (name, department, subjects).</div><p class="small-note">Department/course/semester will be auto-filled from selected teacher/student records when available.</p><div id="assign-err" class="form-error"></div></form>`,
        footerHtml: `<button class="btn btn-outline" id="as-cancel">Cancel</button><button class="btn btn-primary" id="as-save">Save Assignment</button>`,
        onMount: (close, root) => {
          root.querySelector('#as-cancel').onclick = close;
          const teacherSel = root.querySelector('#assign-teacher-id');
          const info = root.querySelector('#assign-teacher-info');
          const subjectInput = root.querySelector('#assign-subject');
          function updateTeacherInfo() {
            const tid = teacherSel ? teacherSel.value : '';
            const teacher = tid ? (CCStorage.getById('teachers', tid) || CCStorage.getById('faculty', tid)) : null;
            if (!teacher) { if (info) info.innerHTML = 'Select/enter Teacher ID to auto-pick teacher details (name, department, subjects).'; return; }
            const subs = (teacher.subjects||[]).filter(Boolean);
            if (info) info.innerHTML = `<strong>Auto-picked:</strong> ${CC.escapeHtml(teacher.name || tid)} (${CC.escapeHtml(tid)}) • ${CC.escapeHtml(teacher.department || 'No department')} • ${CC.escapeHtml(teacher.designation || 'Teacher/Faculty')}${subs.length ? ' • Subjects: ' + CC.escapeHtml(subs.join(', ')) : ''}`;
            if (subjectInput && !subjectInput.value && subs.length) subjectInput.value = subs[0];
          }
          if (teacherSel) teacherSel.addEventListener('change', updateTeacherInfo);
          updateTeacherInfo();
          root.querySelector('#as-save').onclick = async () => {
            const fd = new FormData(root.querySelector('#assign-form')); const data = Object.fromEntries(fd.entries());
            if (!data.teacherId || !data.studentId) { root.querySelector('#assign-err').textContent = 'Teacher and student are required.'; return; }
            const teacher = CCStorage.getById('teachers', data.teacherId) || CCStorage.getById('faculty', data.teacherId);
            const student = CCStorage.getById('students', data.studentId);
            const payload = {
              id: data.id || suggestedId,
              teacherId: data.teacherId,
              teacherName: teacher ? teacher.name : (a?.teacherName || data.teacherId),
              studentId: data.studentId,
              studentName: student ? student.name : (a?.studentName || data.studentId),
              department: (student && student.department) || (teacher && teacher.department) || a?.department || '',
              course: (student && student.course) || a?.course || '',
              semester: student && student.semester ? Number(student.semester) : (a?.semester || null),
              subject: data.subject || '',
              section: data.section || '',
              status: data.status || 'Active',
              notes: data.notes || '',
              assignedBy: (CCAuth.currentUser() || {}).name || 'Admin'
            };
            try {
              if (a) CCStorage.update('teacher_assignments', a.id, payload); else CCStorage.add('teacher_assignments', payload);
              if (CCStorage.refresh) await CCStorage.refresh('teacher_assignments');
              CC.toast(a ? 'Assignment updated.' : 'Student assigned to teacher.', 'success');
              close(); if (refresh) refresh();
            } catch (e) { root.querySelector('#assign-err').textContent = e.message || 'Failed to save assignment.'; }
          };
        }
      });
    }

    function viewAssignment(id) {
      const a = CCStorage.getById('teacher_assignments', id); if (!a) return;
      const teacher = CCStorage.getById('teachers', a.teacherId) || CCStorage.getById('faculty', a.teacherId);
      const student = CCStorage.getById('students', a.studentId);
      const body = `
        ${CC.profileHero({
          name: (a.studentName || a.studentId) + ' ↔ ' + (a.teacherName || a.teacherId),
          id: a.id,
          subtitle: `${CC.escapeHtml(a.subject || 'General Assignment')} • ${CC.escapeHtml(a.section || 'No section')}`,
          badgesHtml: `${CC.statusBadge(a.status || 'Active')} ${CC.badge('Assignment','info')}`,
          meta: [
            { label: 'Assignment ID', value: a.id }, { label: 'Teacher', value: (a.teacherName || a.teacherId) },
            { label: 'Student', value: (a.studentName || a.studentId) }, { label: 'Subject', value: a.subject || '-' }
          ],
          iconText: 'AS'
        })}
        <div class="info-grid">
          <div class="info-card"><h4>🧑‍🏫 Teacher</h4><div class="kv-list">${CC.kv('Name', a.teacherName || (teacher&&teacher.name))}${CC.kv('ID', a.teacherId)}${CC.kv('Department', (teacher&&teacher.department) || a.department)}${CC.kv('Designation', teacher && teacher.designation)}</div></div>
          <div class="info-card"><h4>🎓 Student</h4><div class="kv-list">${CC.kv('Name', a.studentName || (student&&student.name))}${CC.kv('ID', a.studentId)}${CC.kv('Department', a.department || (student&&student.department))}${CC.kv('Course', a.course || (student&&student.course))}${CC.kv('Semester', a.semester || (student&&student.semester))}</div></div>
          <div class="info-card" style="grid-column:1/-1"><h4>🔗 Mapping Details</h4><div class="kv-list">${CC.kv('Subject', a.subject)}${CC.kv('Section/Batch', a.section)}${CC.kv('Status', a.status || 'Active')}${CC.kv('Assigned By', a.assignedBy)}${CC.kv('Notes', a.notes)}</div></div>
        </div>`;
      CC.openModal({ title: 'Assignment Details', bodyHtml: body });
    }

    draw();
  }

  window.CCStudents = { render, renderFaculty, renderDepartments, renderCourses, renderFacultyView, renderStudentProfile, renderTeachersAdmin, renderHodsAdmin, renderAdminProfile, renderAssignmentsAdmin };
})();
