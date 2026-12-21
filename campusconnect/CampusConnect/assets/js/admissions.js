(function () {
  function deptOptions(selected) {
    const depts = CCStorage.getAll('departments');
    return `<option value="">Select department</option>` + depts.map(d => `<option value="${CC.escapeHtml(d.name)}" ${selected===d.name?'selected':''}>${CC.escapeHtml(d.name)}</option>`).join('');
  }
  function courseOptions(selected) {
    const courses = CCStorage.getAll('courses');
    return `<option value="">Select course</option>` + courses.map(c => `<option value="${CC.escapeHtml(c.name)}" ${selected===c.name?'selected':''}>${CC.escapeHtml(c.name)}</option>`).join('');
  }

  async function submitAdmission(payload) {
    return CCApi.request('/api/public/admissions/apply', { method: 'POST', body: JSON.stringify(payload) });
  }
  async function submitRecruitment(payload) {
    return CCApi.request('/api/public/recruitment/apply', { method: 'POST', body: JSON.stringify(payload) });
  }

  function openPublicAdmissionForm() {
    CC.openModal({
      title: 'Student Admission Application Form',
      bodyHtml: `<form id="adm-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Applicant Name *</label><input name="applicant_name" required></div>
        <div class="form-group"><label>Email *</label><input type="email" name="email" required></div>
        <div class="form-group"><label>Phone *</label><input name="phone" required></div>
        <div class="form-group"><label>Date of Birth</label><input type="date" name="dob"></div>
        <div class="form-group"><label>Gender</label><select name="gender"><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></div>
        <div class="form-group"><label>Department *</label><select name="department" required>${deptOptions('')}</select></div>
        <div class="form-group"><label>Course Applying For *</label><select name="course" required>${courseOptions('')}</select></div>
        <div class="form-group"><label>Academic Year</label><input name="academicYear" placeholder="2026-2027"></div>
        <div class="form-group"><label>Previous Qualification</label><input name="previous_qualification"></div>
        <div class="form-group"><label>Marks/Percentage</label><input name="marks"></div>
        <div class="form-group"><label>Guardian Name</label><input name="guardian_name"></div>
        <div class="form-group"><label>Guardian Phone</label><input name="guardian_phone"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Address</label><textarea name="address"></textarea></div>
      </div><div class="alert info">On submission, your college admission application will be recorded and a Student ID Card (provisional/admission) will be generated for download/print.</div><div id="adm-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="adm-cancel">Cancel</button><button class="btn btn-primary" id="adm-submit">Submit Application</button>`,
      onMount: (close, root) => {
        root.querySelector('#adm-cancel').onclick = close;
        root.querySelector('#adm-submit').onclick = async () => {
          const fd = new FormData(root.querySelector('#adm-form'));
          const data = Object.fromEntries(fd.entries());
          if (!data.applicant_name || !data.email || !data.phone || !data.department || !data.course) { root.querySelector('#adm-err').textContent = 'Please fill required fields.'; return; }
          const btn = root.querySelector('#adm-submit'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Submitting...';
          try {
            const res = await submitAdmission(data);
            const app = (res && res.application) ? (Array.isArray(res.application) ? res.application[0] : res.application) : { ...data, id: res.id };
            app.name = app.applicant_name; app.id = app.id || res.id; app.academicYear = app.academicYear || data.academicYear;
            CC.toast('Admission application submitted successfully.', 'success');
            close();
            CCCards.printStudentIdCard(app);
            CC.openModal({ title: 'Application Submitted', bodyHtml: `<div class="alert info">Application ID: <strong>${CC.escapeHtml(res.id)}</strong></div><p>Your admission application has been submitted to the college. A Student ID Card has been generated for printing/download. You can provide this Application ID for follow-up.</p><div class="profile-actions" style="margin-top:10px"><button class="btn btn-primary" id="reprint-adm-card">Print/Download ID Card Again</button></div>`, onMount: (c,r)=>{ r.querySelector('#reprint-adm-card').onclick = () => CCCards.printStudentIdCard(app); } });
          } catch (e) { root.querySelector('#adm-err').textContent = e.message || 'Submission failed.'; }
          finally { btn.disabled = false; btn.textContent = old; }
        };
      }
    });
  }

  function openPublicRecruitmentForm() {
    CC.openModal({
      title: 'Teacher Recruitment / Post Application Form',
      bodyHtml: `<form id="rec-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Applicant Name *</label><input name="applicant_name" required></div>
        <div class="form-group"><label>Email *</label><input type="email" name="email" required></div>
        <div class="form-group"><label>Phone *</label><input name="phone" required></div>
        <div class="form-group"><label>Date of Birth</label><input type="date" name="dob"></div>
        <div class="form-group"><label>Gender</label><select name="gender"><option value="">Select</option><option>Male</option><option>Female</option><option>Other</option></select></div>
        <div class="form-group"><label>Department *</label><select name="department" required>${deptOptions('')}</select></div>
        <div class="form-group"><label>Post Applying For *</label><input name="post_applied" required placeholder="e.g. Assistant Professor"></div>
        <div class="form-group"><label>Qualification</label><input name="qualification" placeholder="e.g. M.Tech, PhD"></div>
        <div class="form-group"><label>Experience (years)</label><input type="number" name="experience_years" min="0" value="0"></div>
        <div class="form-group"><label>Subjects (comma separated)</label><input name="subjects"></div>
        <div class="form-group"><label>Expected Salary</label><input name="expected_salary" placeholder="e.g. 60000/month"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Address</label><textarea name="address"></textarea></div>
      </div><div class="alert info">On submission, your teacher/post application will be recorded and a Teacher ID Card (applicant/candidate) will be generated. On selection, admin can issue/link joining letter to your Teacher ID for anytime download.</div><div id="rec-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="rec-cancel">Cancel</button><button class="btn btn-primary" id="rec-submit">Submit Application</button>`,
      onMount: (close, root) => {
        root.querySelector('#rec-cancel').onclick = close;
        root.querySelector('#rec-submit').onclick = async () => {
          const fd = new FormData(root.querySelector('#rec-form'));
          const data = Object.fromEntries(fd.entries());
          if (!data.applicant_name || !data.email || !data.phone || !data.department || !data.post_applied) { root.querySelector('#rec-err').textContent = 'Please fill required fields.'; return; }
          data.subjects = data.subjects ? data.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [];
          const btn = root.querySelector('#rec-submit'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Submitting...';
          try {
            const res = await submitRecruitment(data);
            const app = (res && res.application) ? (Array.isArray(res.application) ? res.application[0] : res.application) : { ...data, id: res.id };
            app.name = app.applicant_name; app.id = app.id || res.id; app.designation = app.post_applied || data.post_applied;
            CC.toast('Teacher recruitment application submitted successfully.', 'success');
            close();
            CCCards.printTeacherIdCard(app);
            CC.openModal({ title: 'Application Submitted', bodyHtml: `<div class="alert info">Application ID: <strong>${CC.escapeHtml(res.id)}</strong></div><p>Your application for the teaching post has been submitted. A Teacher ID Card (applicant) has been generated for printing/download.</p><div class="profile-actions" style="margin-top:10px"><button class="btn btn-primary" id="reprint-rec-card">Print/Download ID Card Again</button></div>`, onMount: (c,r)=>{ r.querySelector('#reprint-rec-card').onclick = () => CCCards.printTeacherIdCard(app); } });
          } catch (e) { root.querySelector('#rec-err').textContent = e.message || 'Submission failed.'; }
          finally { btn.disabled = false; btn.textContent = old; }
        };
      }
    });
  }

  function renderAdmissionsAdmin() {
    if (!CCAuth.requireRole(['admin'])) return;
    CC.setPageTitle('Admission Applications');
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(['Admin', 'Admissions']);
    async function draw() {
      if (CCStorage.refresh) await CCStorage.refresh('admission_applications');
      const items = CCStorage.getAll('admission_applications').sort((a,b)=>String(b.submitted_at||b.created_at||'').localeCompare(String(a.submitted_at||a.created_at||'')));
      CC.setContent(`
        <div class="page-header"><h2>Admission Applications (College)</h2><div class="quick-actions"><button class="btn btn-outline" id="adm-new">+ New Admission Form</button><button class="btn btn-light" id="adm-refresh">Refresh</button></div></div>
        <div class="card section"><p class="muted">Student admission forms submitted to the college. Each submission generates a Student ID Card (print/download). Admin can review status and details.</p></div>
        <div class="table-wrap"><table><thead><tr><th>App ID</th><th>Applicant</th><th>Course</th><th>Department</th><th>Phone</th><th>Status</th><th>Submitted</th><th>Actions</th></tr></thead>
          <tbody>${items.map(a=>`<tr><td>${CC.escapeHtml(a.id)}</td><td>${CC.escapeHtml(a.applicant_name||'-')}</td><td>${CC.escapeHtml(a.course||'-')}</td><td>${CC.escapeHtml(a.department||'-')}</td><td>${CC.escapeHtml(a.phone||'-')}</td><td>${CC.statusBadge(a.status||'Submitted')}</td><td>${CC.formatDate ? CC.formatDate(a.submitted_at||a.created_at) : (a.submitted_at||'-')}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${a.id}">View</button><button class="btn btn-sm btn-outline" data-card="${a.id}">ID Card</button><button class="btn btn-sm btn-primary" data-status="${a.id}">Status</button></td></tr>`).join('') || `<tr><td colspan="8">${CC.emptyState('No admission applications')}</td></tr>`}</tbody></table></div>`);
      CC.byId('adm-new').onclick = openPublicAdmissionForm;
      CC.byId('adm-refresh').onclick = draw;
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewAdmission(b.dataset.view, draw));
      CC.qsa('[data-card]').forEach(b=>b.onclick=()=>{ const a=CCStorage.getById('admission_applications', b.dataset.card); if(a){ a.name=a.applicant_name; CCCards.printStudentIdCard(a);} });
      CC.qsa('[data-status]').forEach(b=>b.onclick=()=>updateStatus('admission_applications', b.dataset.status, ['Submitted','Under Review','Approved','Rejected','Admitted'], draw));
    }
    draw();
  }

  function viewAdmission(id, refresh) {
    const a = CCStorage.getById('admission_applications', id); if (!a) return;
    a.name = a.applicant_name;
    const body = `${CC.profileHero({ name: a.applicant_name, id: a.id, subtitle: `${CC.escapeHtml(a.course||'-')} • ${CC.escapeHtml(a.department||'-')}`, badgesHtml: `${CC.statusBadge(a.status||'Submitted')} ${CC.badge('Admission Application','info')}`, meta: [{label:'Application ID',value:a.id},{label:'Email',value:a.email||'-'},{label:'Phone',value:a.phone||'-'},{label:'Submitted',value:CC.formatDate?CC.formatDate(a.submitted_at):a.submitted_at}] })}
      <div class="profile-actions" style="margin:10px 0"><button class="btn btn-primary" id="adm-print-card">Print/Download Student ID Card</button></div>
      <div class="info-grid"><div class="info-card"><h4>Applicant Details</h4><div class="kv-list">${CC.kv('Name',a.applicant_name)}${CC.kv('DOB',a.dob)}${CC.kv('Gender',a.gender)}${CC.kv('Address',a.address)}${CC.kv('Guardian',a.guardian_name)}${CC.kv('Guardian Phone',a.guardian_phone)}</div></div>
      <div class="info-card"><h4>Academic Details</h4><div class="kv-list">${CC.kv('Department',a.department)}${CC.kv('Course',a.course)}${CC.kv('Academic Year',a.academicYear)}${CC.kv('Previous Qualification',a.previous_qualification)}${CC.kv('Marks',a.marks)}${CC.kv('Status',a.status)}${CC.kv('Remarks',a.remarks)}</div></div></div>`;
    CC.openModal({ title: `Admission Application - ${a.applicant_name}`, bodyHtml: body, onMount: (close, root)=>{ root.querySelector('#adm-print-card').onclick = ()=>CCCards.printStudentIdCard(a); } });
  }

  function renderRecruitmentAdmin() {
    if (!CCAuth.requireRole(['admin'])) return;
    CC.setPageTitle('Teacher Recruitment Applications');
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(['Admin', 'Recruitment']);
    async function draw() {
      if (CCStorage.refresh) await CCStorage.refresh('teacher_recruitment_applications');
      const items = CCStorage.getAll('teacher_recruitment_applications').sort((a,b)=>String(b.submitted_at||b.created_at||'').localeCompare(String(a.submitted_at||a.created_at||'')));
      CC.setContent(`
        <div class="page-header"><h2>Teacher Recruitment / Post Applications</h2><div class="quick-actions"><button class="btn btn-outline" id="rec-new">+ New Recruitment Form</button><button class="btn btn-light" id="rec-refresh">Refresh</button></div></div>
        <div class="card section"><p class="muted">Teacher/post applications submitted to the college. Each submission generates a Teacher ID Card (applicant). Admin can update status, link Teacher ID, set joining details/salary, and issue joining letter (downloadable anytime by teacher).</p></div>
        <div class="table-wrap"><table><thead><tr><th>App ID</th><th>Applicant</th><th>Post</th><th>Department</th><th>Status</th><th>Teacher ID</th><th>Actions</th></tr></thead>
          <tbody>${items.map(a=>`<tr><td>${CC.escapeHtml(a.id)}</td><td>${CC.escapeHtml(a.applicant_name||'-')}</td><td>${CC.escapeHtml(a.post_applied||'-')}</td><td>${CC.escapeHtml(a.department||'-')}</td><td>${CC.statusBadge(a.status||'Submitted')}</td><td>${CC.escapeHtml(a.teacher_id||'-')}</td>
          <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${a.id}">View</button><button class="btn btn-sm btn-outline" data-card="${a.id}">ID Card</button><button class="btn btn-sm btn-primary" data-edit="${a.id}">Update</button></td></tr>`).join('') || `<tr><td colspan="7">${CC.emptyState('No recruitment applications')}</td></tr>`}</tbody></table></div>`);
      CC.byId('rec-new').onclick = openPublicRecruitmentForm;
      CC.byId('rec-refresh').onclick = draw;
      CC.qsa('[data-view]').forEach(b=>b.onclick=()=>viewRecruitment(b.dataset.view, draw));
      CC.qsa('[data-card]').forEach(b=>b.onclick=()=>{ const a=CCStorage.getById('teacher_recruitment_applications', b.dataset.card); if(a){ a.name=a.applicant_name; a.designation=a.post_applied; CCCards.printTeacherIdCard(a);} });
      CC.qsa('[data-edit]').forEach(b=>b.onclick=()=>editRecruitment(b.dataset.edit, draw));
    }
    draw();
  }

  function viewRecruitment(id, refresh) {
    const a = CCStorage.getById('teacher_recruitment_applications', id); if (!a) return;
    a.name = a.applicant_name; a.designation = a.post_applied;
    let subjects=[]; try{subjects=typeof a.subjects==='string'?JSON.parse(a.subjects||'[]'):(a.subjects||[]);}catch{subjects=[];}
    const joinUrl = a.joining_letter_file ? (CCApi.withToken ? CCApi.withToken('/api/uploads/' + encodeURIComponent(a.joining_letter_file)) : ('/api/uploads/' + encodeURIComponent(a.joining_letter_file))) : null;
    const body = `${CC.profileHero({ name: a.applicant_name, id: a.id, subtitle: `${CC.escapeHtml(a.post_applied||'-')} • ${CC.escapeHtml(a.department||'-')}`, badgesHtml: `${CC.statusBadge(a.status||'Submitted')} ${CC.badge('Recruitment Application','info')} ${a.teacher_id?CC.badge('Teacher ID: '+a.teacher_id,'success'):''}`, meta: [{label:'Application ID',value:a.id},{label:'Email',value:a.email||'-'},{label:'Phone',value:a.phone||'-'},{label:'Teacher ID',value:a.teacher_id||'-'}] })}
      <div class="profile-actions" style="margin:10px 0;flex-wrap:wrap"><button class="btn btn-primary" id="rec-print-card">Print/Download Teacher ID Card</button><button class="btn btn-outline" id="rec-print-join">Generate/Print Joining Letter</button>${joinUrl?`<a class="btn btn-light" href="${CC.escapeHtml(joinUrl)}" target="_blank" rel="noopener">Download Uploaded Joining Letter</a>`:''}</div>
      <div class="info-grid"><div class="info-card"><h4>Applicant Details</h4><div class="kv-list">${CC.kv('Name',a.applicant_name)}${CC.kv('DOB',a.dob)}${CC.kv('Gender',a.gender)}${CC.kv('Address',a.address)}${CC.kv('Qualification',a.qualification)}${CC.kv('Experience', (a.experience_years||0)+' yrs')}</div></div>
      <div class="info-card"><h4>Post & Joining</h4><div class="kv-list">${CC.kv('Department',a.department)}${CC.kv('Post Applied',a.post_applied)}${CC.kv('Subjects', subjects.join(', '))}${CC.kv('Expected Salary',a.expected_salary)}${CC.kv('Status',a.status)}${CC.kv('Linked Teacher ID',a.teacher_id)}${CC.kv('Joining Date',a.joining_date ? (CC.formatDate?CC.formatDate(a.joining_date):a.joining_date):'-')}${CC.kv('Remarks',a.remarks)}</div></div></div>`;
    CC.openModal({ title: `Recruitment Application - ${a.applicant_name}`, bodyHtml: body, onMount: (close, root)=>{
      root.querySelector('#rec-print-card').onclick = ()=>CCCards.printTeacherIdCard(a);
      root.querySelector('#rec-print-join').onclick = ()=>CCCards.printJoiningLetter({ ...a, name:a.applicant_name, id:a.teacher_id||a.id, designation:a.post_applied, salary:a.expected_salary, salary_currency:'' }, { note: a.remarks||'' });
    }});
  }

  function editRecruitment(id, refresh) {
    const a = CCStorage.getById('teacher_recruitment_applications', id); if (!a) return;
    let subjects=[]; try{subjects=typeof a.subjects==='string'?JSON.parse(a.subjects||'[]'):(a.subjects||[]);}catch{subjects=[];}
    CC.openModal({
      title: 'Update Recruitment Application / Joining Details',
      bodyHtml: `<form id="rec-edit-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Status</label><select name="status">${['Submitted','Under Review','Shortlisted','Selected','Rejected','Joined'].map(s=>`<option ${a.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
        <div class="form-group"><label>Linked Teacher/Faculty ID</label><input name="teacher_id" value="${CC.escapeHtml(a.teacher_id||'')}" placeholder="e.g. FAC007 or TCH007"></div>
        <div class="form-group"><label>Joining Date</label><input type="date" name="joining_date" value="${CC.escapeHtml((a.joining_date||'').slice(0,10))}"></div>
        <div class="form-group"><label>Post / Designation</label><input name="post_applied" value="${CC.escapeHtml(a.post_applied||'')}"></div>
        <div class="form-group"><label>Expected/Offered Salary</label><input name="expected_salary" value="${CC.escapeHtml(a.expected_salary||'')}"></div>
        <div class="form-group"><label>Subjects (comma separated)</label><input name="subjects" value="${CC.escapeHtml(subjects.join(', '))}"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Remarks / Notes</label><textarea name="remarks">${CC.escapeHtml(a.remarks||'')}</textarea></div>
      </div><div class="alert info">After saving, you can upload a joining letter document for the linked Teacher ID (Admin → Teachers/Faculty profile actions) and/or generate a printable joining letter from View.</div><div id="rec-edit-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="rec-edit-cancel">Cancel</button><button class="btn btn-primary" id="rec-edit-save">Save</button>`,
      onMount: (close, root) => {
        root.querySelector('#rec-edit-cancel').onclick = close;
        root.querySelector('#rec-edit-save').onclick = async () => {
          const fd = new FormData(root.querySelector('#rec-edit-form')); const data = Object.fromEntries(fd.entries());
          data.subjects = data.subjects ? data.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [];
          try {
            CCStorage.update('teacher_recruitment_applications', a.id, data);
            // if linked teacher id, sync key joining/salary info to teacher/faculty records when present
            if (data.teacher_id) {
              const patch = { joining_date: data.joining_date || '', post_applied: data.post_applied || '', salary: data.expected_salary || '' };
              const t = CCStorage.getById('teachers', data.teacher_id); if (t) CCStorage.update('teachers', data.teacher_id, patch);
              const f = CCStorage.getById('faculty', data.teacher_id); if (f) CCStorage.update('faculty', data.teacher_id, { ...patch, designation: f.designation || data.post_applied || '' });
            }
            if (CCStorage.refresh) { await CCStorage.refresh('teacher_recruitment_applications'); await CCStorage.refresh('teachers'); await CCStorage.refresh('faculty'); }
            CC.toast('Recruitment application updated.', 'success'); close(); if (refresh) refresh();
          } catch (e) { root.querySelector('#rec-edit-err').textContent = e.message || 'Failed to save.'; }
        };
      }
    });
  }

  function updateStatus(collection, id, statuses, refresh) {
    const item = CCStorage.getById(collection, id); if (!item) return;
    CC.openModal({
      title: 'Update Status',
      bodyHtml: `<form id="st-form" class="form"><div class="form-group"><label>Status</label><select name="status">${statuses.map(s=>`<option ${item.status===s?'selected':''}>${s}</option>`).join('')}</select></div><div class="form-group"><label>Remarks</label><textarea name="remarks">${CC.escapeHtml(item.remarks||'')}</textarea></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="st-c">Cancel</button><button class="btn btn-primary" id="st-s">Save</button>`,
      onMount: (close, root) => {
        root.querySelector('#st-c').onclick = close;
        root.querySelector('#st-s').onclick = async () => {
          const fd = new FormData(root.querySelector('#st-form')); const data = Object.fromEntries(fd.entries());
          try { CCStorage.update(collection, id, data); if (CCStorage.refresh) await CCStorage.refresh(collection); CC.toast('Status updated.', 'success'); close(); if (refresh) refresh(); } catch(e){ CC.toast(e.message||'Failed','error'); }
        };
      }
    });
  }

  window.CCAdmissions = { renderAdmissionsAdmin, renderRecruitmentAdmin, openPublicAdmissionForm, openPublicRecruitmentForm };
})();
