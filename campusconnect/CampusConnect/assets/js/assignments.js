(function () {
  const COLLECTION = 'student_assignments';

  function currentUser() { return CCAuth.currentUser() || {}; }
  function all() { return CCStorage.getAll(COLLECTION); }
  async function reload() { try { await CCStorage.refresh(COLLECTION); } catch (_) {} }

  function teacherOptions(selected) {
    const seen = new Set();
    const people = [...CCStorage.getAll('teachers'), ...CCStorage.getAll('faculty')];
    const opts = people.filter(t => t && t.id && !seen.has(t.id) && (seen.add(t.id), true))
      .map(t => `<option value="${CC.escapeHtml(t.id)}" ${selected === t.id ? 'selected' : ''}>${CC.escapeHtml(t.name || t.id)} (${CC.escapeHtml(t.id)})${t.department ? ' - ' + CC.escapeHtml(t.department) : ''}</option>`)
      .join('');
    return `<option value="">Select teacher</option>${opts}`;
  }

  function studentOptions(selected, multiple) {
    const opts = CCStorage.getAll('students').filter(s => s && s.id)
      .map(s => `<option value="${CC.escapeHtml(s.id)}" ${selected === s.id ? 'selected' : ''}>${CC.escapeHtml(s.name || s.id)} (${CC.escapeHtml(s.id)})${s.department ? ' - ' + CC.escapeHtml(s.department) : ''}</option>`)
      .join('');
    return `<option value="">Select student</option>${opts}`;
  }

  function statusCell(a) {
    const status = a.status || 'Assigned';
    return `${CC.statusBadge(status)}${a.late ? ' <span class="tag">Late</span>' : ''}`;
  }

  function dueCell(a) {
    if (!a.dueDate) return '<span class="muted">No due date</span>';
    const overdue = a.status !== 'Graded' && new Date(String(a.dueDate).slice(0, 10) + 'T23:59:59') < new Date();
    return `${CC.escapeHtml(CC.formatDate(a.dueDate))}${overdue ? ' <span class="tag">Overdue</span>' : ''}`;
  }

  function fileLink(a) {
    if (!a.submission_file) return '<span class="muted">No file</span>';
    const url = CCApi.withToken ? CCApi.withToken('/api/student-assignments/' + encodeURIComponent(a.id) + '/file') : '/api/student-assignments/' + encodeURIComponent(a.id) + '/file';
    return `<a href="${CC.escapeHtml(url)}" target="_blank" rel="noopener">${CC.escapeHtml(a.submission_file_name || 'Open file')}</a>`;
  }

  function statBar(list, mode) {
    const graded = list.filter(a => a.status === 'Graded');
    const scores = graded.map(a => Number(a.marks)).filter(n => Number.isFinite(n));
    const avg = scores.length ? (scores.reduce((s, n) => s + n, 0) / scores.length).toFixed(1) : '-';
    if (mode === 'student') {
      return `${CC.profileStat('📝', list.length, 'Total')}
        ${CC.profileStat('🕒', list.filter(a => a.status === 'Assigned').length, 'To Do')}
        ${CC.profileStat('📤', list.filter(a => a.status === 'Submitted').length, 'Submitted')}
        ${CC.profileStat('✅', graded.length, 'Graded')}
        ${CC.profileStat('⭐', avg, 'Average Marks')}`;
    }
    return `${CC.profileStat('📝', list.length, 'Assignments')}
      ${CC.profileStat('🕒', list.filter(a => a.status === 'Assigned').length, 'Assigned')}
      ${CC.profileStat('📥', list.filter(a => a.status === 'Submitted').length, 'To Grade')}
      ${CC.profileStat('✅', graded.length, 'Graded')}
      ${CC.profileStat('🎓', new Set(list.map(a => a.studentId).filter(Boolean)).size, 'Students')}`;
  }

  function tableHtml(list, mode) {
    const canManage = ['admin', 'teacher', 'hod'].includes(mode);
    const isStudent = mode === 'student';
    const head = isStudent
      ? '<th>Assignment</th><th>Teacher</th><th>Subject</th><th>Due</th><th>Status</th><th>Marks</th><th>Actions</th>'
      : '<th>Assignment</th><th>Student</th><th>Teacher</th><th>Subject</th><th>Due</th><th>Status</th><th>Submission</th><th>Marks</th><th>Actions</th>';
    const rows = list.map(a => {
      const marks = a.marks == null ? '-' : `${CC.escapeHtml(String(a.marks))}/${CC.escapeHtml(String(a.maxMarks || 100))}`;
      const actions = [
        `<button class="btn btn-sm btn-light" data-view="${CC.escapeHtml(a.id)}">View</button>`,
        isStudent && a.status !== 'Graded' ? `<button class="btn btn-sm btn-primary" data-submit="${CC.escapeHtml(a.id)}">Submit</button>` : '',
        canManage && ['Submitted', 'Graded'].includes(a.status) ? `<button class="btn btn-sm btn-outline" data-grade="${CC.escapeHtml(a.id)}">${a.status === 'Graded' ? 'Re-grade' : 'Grade'}</button>` : '',
        canManage ? `<button class="btn btn-sm btn-light" data-edit="${CC.escapeHtml(a.id)}">Edit</button>` : '',
        canManage ? `<button class="btn btn-sm btn-danger" data-del="${CC.escapeHtml(a.id)}">Delete</button>` : ''
      ].filter(Boolean).join('');
      const cells = isStudent ? `
        <td><strong>${CC.escapeHtml(a.title || a.id)}</strong><div class="tag">${CC.escapeHtml(a.id)}</div>${a.description ? `<div class="muted small">${CC.escapeHtml(String(a.description).slice(0, 70))}</div>` : ''}</td>
        <td>${CC.escapeHtml(a.teacherName || a.teacherId || '-')}</td>
        <td>${CC.escapeHtml(a.subject || '-')}</td>
        <td>${dueCell(a)}</td>
        <td>${statusCell(a)}</td>
        <td>${marks}</td>`
        : `
        <td><strong>${CC.escapeHtml(a.title || a.id)}</strong><div class="tag">${CC.escapeHtml(a.id)}</div>${a.description ? `<div class="muted small">${CC.escapeHtml(String(a.description).slice(0, 60))}</div>` : ''}</td>
        <td><strong>${CC.escapeHtml(a.studentName || a.studentId || '-')}</strong><div class="tag">${CC.escapeHtml(a.studentId || '')}</div></td>
        <td>${CC.escapeHtml(a.teacherName || a.teacherId || '-')}</td>
        <td>${CC.escapeHtml(a.subject || '-')}</td>
        <td>${dueCell(a)}</td>
        <td>${statusCell(a)}</td>
        <td>${a.submitted_at ? `<div class="muted small">${CC.escapeHtml(CC.formatDateTime ? CC.formatDateTime(a.submitted_at) : a.submitted_at)}</div>` : ''}${fileLink(a)}</td>
        <td>${marks}</td>`;
      return `<tr>${cells}<td class="table-actions">${actions}</td></tr>`;
    }).join('');
    return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${isStudent ? 7 : 9}">${CC.emptyState('No assignments found', 'Assignments will appear here once created.')}</td></tr>`}</tbody></table></div>`;
  }

  function renderManager(mode) {
    const allowed = { admin: ['admin'], teacher: ['teacher'], hod: ['hod'], faculty: ['faculty'], student: ['student'] }[mode];
    if (!CCAuth.requireRole(allowed)) return;
    const isStudent = mode === 'student';
    const canManage = ['admin', 'teacher', 'hod'].includes(mode);
    const user = currentUser();
    const title = isStudent ? 'My Assignments' : 'Student Assignments';
    CC.setPageTitle(title);
    const state = { q: '', status: '', teacher: '' };

    function filtered() {
      let list = all();
      if (state.q) {
        const q = state.q.toLowerCase();
        list = list.filter(a => [a.id, a.title, a.subject, a.studentName, a.studentId, a.teacherName, a.description]
          .some(v => String(v || '').toLowerCase().includes(q)));
      }
      if (state.status) list = list.filter(a => (a.status || 'Assigned') === state.status);
      if (state.teacher) list = list.filter(a => a.teacherId === state.teacher);
      return list.slice().sort((x, y) => String(y.dueDate || y.created_at || '').localeCompare(String(x.dueDate || x.created_at || '')));
    }

    function draw() {
      const list = filtered();
      const teacherFilter = [...new Set(all().map(a => a.teacherId).filter(Boolean))]
        .map(id => `<option value="${CC.escapeHtml(id)}" ${state.teacher === id ? 'selected' : ''}>${CC.escapeHtml((all().find(a => a.teacherId === id) || {}).teacherName || id)}</option>`).join('');
      CC.setContent(`
        <div class="page-header">
          <h2>${title}</h2>
          <p class="muted">${isStudent ? 'View tasks assigned to you, submit your work with notes/files and see grades and feedback.' : 'Create homework and tasks, track submissions, and grade with marks and feedback.'}</p>
          <div class="quick-actions">
            <button class="btn btn-outline" id="sa-refresh">Refresh</button>
            ${canManage ? '<button class="btn btn-outline" id="sa-bulk">Bulk Assign</button><button class="btn btn-primary" id="sa-new">+ New Assignment</button>' : ''}
          </div>
        </div>
        <div class="profile-stats">${statBar(all(), mode)}</div>
        <div class="card section">
          <div class="toolbar">
            <input id="sa-q" placeholder="Search title, student, subject..." value="${CC.escapeHtml(state.q)}">
            <select id="sa-status"><option value="">All Status</option>${['Assigned', 'Submitted', 'Graded'].map(s => `<option ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
            ${canManage && mode !== 'teacher' ? `<select id="sa-teacher"><option value="">All Teachers</option>${teacherFilter}</select>` : ''}
          </div>
          ${tableHtml(list, mode)}
        </div>`);
      const q = CC.byId('sa-q');
      if (q) q.oninput = e => { const pos = e.target.selectionStart; state.q = e.target.value; draw(); const el = CC.byId('sa-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} } };
      const st = CC.byId('sa-status'); if (st) st.onchange = e => { state.status = e.target.value; draw(); };
      const tf = CC.byId('sa-teacher'); if (tf) tf.onchange = e => { state.teacher = e.target.value; draw(); };
      const refresh = CC.byId('sa-refresh'); if (refresh) refresh.onclick = async () => { await reload(); draw(); CC.toast('Assignments refreshed.', 'success'); };
      const add = CC.byId('sa-new'); if (add) add.onclick = () => openForm(null, mode, draw);
      const bulk = CC.byId('sa-bulk'); if (bulk) bulk.onclick = () => openBulk(mode, draw);
      CC.qsa('[data-view]').forEach(b => b.onclick = () => openView(b.dataset.view));
      CC.qsa('[data-submit]').forEach(b => b.onclick = () => openSubmit(b.dataset.submit, draw));
      CC.qsa('[data-grade]').forEach(b => b.onclick = () => openGrade(b.dataset.grade, draw));
      CC.qsa('[data-edit]').forEach(b => b.onclick = () => openForm(b.dataset.edit, mode, draw));
      CC.qsa('[data-del]').forEach(b => b.onclick = async () => {
        const ok = await CC.confirmDialog('Delete this assignment? The student will no longer see it.');
        if (!ok) return;
        try { await CCApi.del('/api/collections/' + COLLECTION + '/' + encodeURIComponent(b.dataset.del)); await reload(); draw(); CC.toast('Assignment deleted.', 'success'); }
        catch (e) { CC.toast(e.message || 'Unable to delete', 'error'); }
      });
    }
    draw();
  }

  function baseFields(a, mode, user) {
    const teacherId = mode === 'teacher' ? (user.ref_id || '') : (a ? a.teacherId || '' : '');
    const teacherField = mode === 'teacher'
      ? `<div class="form-group"><label>Teacher</label><input value="${CC.escapeHtml(user.name || user.ref_id || '')}" readonly><input type="hidden" name="teacherId" value="${CC.escapeHtml(teacherId)}"></div>`
      : `<div class="form-group"><label>Teacher *</label><select name="teacherId" required>${teacherOptions(teacherId)}</select></div>`;
    return `<form id="sa-form" class="form"><div class="form-grid">
      <div class="form-group" style="grid-column:1/-1"><label>Title *</label><input name="title" required value="${CC.escapeHtml(a ? a.title || '' : '')}" placeholder="e.g. Arrays and Strings - Problem Set 1"></div>
      ${teacherField}
      <div class="form-group"><label>Student *</label><select name="studentId" id="sa-student" required>${studentOptions(a ? a.studentId : '')}</select></div>
      <div class="form-group"><label>Subject</label><input name="subject" id="sa-subject" value="${CC.escapeHtml(a ? a.subject || '' : '')}" placeholder="e.g. Data Structures"></div>
      <div class="form-group"><label>Due Date</label><input type="date" name="dueDate" value="${CC.escapeHtml(a ? a.dueDate || '' : '')}"></div>
      <div class="form-group"><label>Maximum Marks</label><input type="number" name="maxMarks" min="1" max="1000" value="${CC.escapeHtml(String(a ? a.maxMarks || 100 : 100))}"></div>
      <div class="form-group"><label>Department</label><input name="department" id="sa-department" value="${CC.escapeHtml(a ? a.department || '' : '')}"></div>
      <div class="form-group"><label>Course</label><input name="course" id="sa-course" value="${CC.escapeHtml(a ? a.course || '' : '')}"></div>
      <div class="form-group"><label>Semester</label><input type="number" name="semester" id="sa-semester" min="1" max="12" value="${CC.escapeHtml(a && a.semester ? String(a.semester) : '')}"></div>
      <div class="form-group"><label>Section / Batch</label><input name="section" id="sa-section" value="${CC.escapeHtml(a ? a.section || '' : '')}"></div>
      <div class="form-group" style="grid-column:1/-1"><label>Description / Instructions</label><textarea name="description" placeholder="What should the student submit?">${CC.escapeHtml(a ? a.description || '' : '')}</textarea></div>
    </div><div id="sa-err" class="form-error"></div></form>`;
  }

  function bindStudentAutoFill(root) {
    const sel = root.querySelector('#sa-student');
    if (!sel) return;
    sel.onchange = () => {
      const s = CCStorage.getById('students', sel.value);
      if (!s) return;
      const set = (name, value) => { const el = root.querySelector(`[name="${name}"]`); if (el && !el.value) el.value = value || ''; };
      set('department', s.department); set('course', s.course); set('semester', s.semester); set('section', s.section);
    };
  }

  function openForm(id, mode, refresh) {
    const user = currentUser();
    const a = id ? all().find(x => x.id === id) : null;
    CC.openModal({
      title: a ? 'Edit Assignment' : 'New Student Assignment',
      bodyHtml: baseFields(a, mode, user),
      footerHtml: `<button class="btn btn-outline" id="sa-cancel">Cancel</button><button class="btn btn-primary" id="sa-save">Save Assignment</button>`,
      onMount: (close, root) => {
        root.querySelector('#sa-cancel').onclick = close;
        bindStudentAutoFill(root);
        root.querySelector('#sa-save').onclick = async () => {
          const fd = new FormData(root.querySelector('#sa-form'));
          const d = Object.fromEntries(fd.entries());
          const err = root.querySelector('#sa-err');
          if (!d.title || !d.studentId) { err.textContent = 'Title and student are required.'; return; }
          const student = CCStorage.getById('students', d.studentId);
          const teacher = d.teacherId ? (CCStorage.getById('teachers', d.teacherId) || CCStorage.getById('faculty', d.teacherId)) : null;
          const payload = {
            id: a ? a.id : CC.nextId(COLLECTION, 'SA', 3),
            title: d.title.trim(), description: d.description || '', subject: d.subject || '',
            teacherId: d.teacherId || user.ref_id || null,
            teacherName: teacher ? teacher.name : (a ? a.teacherName : user.name),
            studentId: d.studentId, studentName: student ? student.name : (a ? a.studentName : d.studentId),
            department: d.department || (student && student.department) || '',
            course: d.course || (student && student.course) || '',
            semester: d.semester ? Number(d.semester) : (student && student.semester) || null,
            section: d.section || (student && student.section) || '',
            dueDate: d.dueDate || null, maxMarks: Number(d.maxMarks || 100),
            assignedDate: a ? (a.assignedDate || new Date().toISOString().slice(0, 10)) : new Date().toISOString().slice(0, 10),
            assignedBy: a ? a.assignedBy : (user.name || user.username)
          };
          try {
            if (a) await CCApi.put('/api/collections/' + COLLECTION + '/' + encodeURIComponent(a.id), payload);
            else await CCApi.post('/api/collections/' + COLLECTION, payload);
            await reload(); close(); if (refresh) refresh();
            CC.toast(a ? 'Assignment updated.' : 'Assignment created and sent to student.', 'success');
          } catch (e) { err.textContent = e.message || 'Unable to save assignment.'; }
        };
      }
    });
  }

  function openBulk(mode, refresh) {
    const user = currentUser();
    const departments = [...new Set(CCStorage.getAll('students').map(s => s.department).filter(Boolean))];
    const courses = [...new Set(CCStorage.getAll('students').map(s => s.course).filter(Boolean))];
    CC.openModal({
      title: 'Bulk Assign to Students',
      bodyHtml: `<form id="sa-bulk-form" class="form"><div class="form-grid">
        <div class="form-group" style="grid-column:1/-1"><label>Title *</label><input name="title" required placeholder="e.g. Mid-semester assignment"></div>
        ${mode === 'teacher'
          ? `<div class="form-group"><label>Teacher</label><input value="${CC.escapeHtml(user.name || user.ref_id || '')}" readonly><input type="hidden" name="teacherId" value="${CC.escapeHtml(user.ref_id || '')}"></div>`
          : `<div class="form-group"><label>Teacher *</label><select name="teacherId" required>${teacherOptions(user.ref_id)}</select></div>`}
        <div class="form-group"><label>Subject</label><input name="subject" placeholder="e.g. Database Systems"></div>
        <div class="form-group"><label>Due Date</label><input type="date" name="dueDate"></div>
        <div class="form-group"><label>Maximum Marks</label><input type="number" name="maxMarks" min="1" max="1000" value="100"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Instructions</label><textarea name="description"></textarea></div>
        <div class="form-group" style="grid-column:1/-1"><label>Pick specific students (optional)</label><select name="studentIds" multiple size="5">${CCStorage.getAll('students').map(s => `<option value="${CC.escapeHtml(s.id)}">${CC.escapeHtml(s.name || s.id)} (${CC.escapeHtml(s.id)})</option>`).join('')}</select><small class="muted">Hold Ctrl/Cmd to select multiple. If none selected, the filters below are used.</small></div>
        <div class="form-group"><label>Department filter</label><select name="department"><option value="">Any</option>${departments.map(d => `<option>${CC.escapeHtml(d)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Course filter</label><select name="course"><option value="">Any</option>${courses.map(c => `<option>${CC.escapeHtml(c)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Semester filter</label><input type="number" name="semester" min="1" max="12"></div>
        <div class="form-group"><label>Section filter</label><input name="section" placeholder="e.g. A"></div>
      </div><div id="sa-bulk-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="sa-bulk-cancel">Cancel</button><button class="btn btn-primary" id="sa-bulk-save">Assign to Students</button>`,
      onMount: (close, root) => {
        root.querySelector('#sa-bulk-cancel').onclick = close;
        root.querySelector('#sa-bulk-save').onclick = async () => {
          const fd = new FormData(root.querySelector('#sa-bulk-form'));
          const d = Object.fromEntries(fd.entries());
          const err = root.querySelector('#sa-bulk-err');
          if (!d.title) { err.textContent = 'Title is required.'; return; }
          const studentIds = fd.getAll('studentIds').filter(Boolean);
          const payload = {
            title: d.title.trim(), description: d.description || '', subject: d.subject || '',
            teacherId: d.teacherId || user.ref_id || null,
            dueDate: d.dueDate || null, maxMarks: Number(d.maxMarks || 100),
            studentIds,
            department: studentIds.length ? '' : (d.department || ''),
            course: studentIds.length ? '' : (d.course || ''),
            semester: studentIds.length ? '' : (d.semester || ''),
            section: studentIds.length ? '' : (d.section || '')
          };
          try {
            const res = await CCApi.post('/api/student-assignments/bulk', payload);
            await reload(); close(); if (refresh) refresh();
            CC.toast(`${res.created || 0} assignment(s) created.`, 'success');
          } catch (e) { err.textContent = e.message || 'Unable to create assignments.'; }
        };
      }
    });
  }

  function openView(id) {
    const a = all().find(x => x.id === id);
    if (!a) return;
    const student = CCStorage.getById('students', a.studentId);
    const teacher = CCStorage.getById('teachers', a.teacherId) || CCStorage.getById('faculty', a.teacherId);
    CC.openModal({
      title: 'Assignment Details',
      bodyHtml: `
        ${CC.profileHero({
          name: a.title || a.id, id: a.id,
          subtitle: `${a.subject || 'General'} • ${a.studentName || a.studentId || ''}`,
          badgesHtml: `${statusCell(a)} ${CC.badge('Assignment', 'info')}`,
          meta: [
            { label: 'Due Date', value: a.dueDate ? CC.formatDate(a.dueDate) : '-' },
            { label: 'Marks', value: a.marks == null ? '-' : `${a.marks}/${a.maxMarks || 100}` },
            { label: 'Submitted', value: a.submitted_at ? CC.formatDateTime ? CC.formatDateTime(a.submitted_at) : a.submitted_at : '-' }
          ],
          iconText: 'SA'
        })}
        <div class="info-grid">
          <div class="info-card" style="grid-column:1/-1"><h4>📋 Task</h4><div class="kv-list">${CC.kv('Description', a.description)}${CC.kv('Subject', a.subject)}${CC.kv('Assigned Date', a.assignedDate ? CC.formatDate(a.assignedDate) : '-')}${CC.kv('Due Date', a.dueDate ? CC.formatDate(a.dueDate) : '-')}${CC.kv('Max Marks', a.maxMarks || 100)}${CC.kv('Assigned By', a.assignedBy)}</div></div>
          <div class="info-card"><h4>🎓 Student & Class</h4><div class="kv-list">${CC.kv('Student', (student && student.name) || a.studentName)}${CC.kv('Student ID', a.studentId)}${CC.kv('Department', a.department || (student && student.department))}${CC.kv('Course', a.course || (student && student.course))}${CC.kv('Semester', a.semester || (student && student.semester))}${CC.kv('Section', a.section || (student && student.section))}</div></div>
          <div class="info-card"><h4>🧑‍🏫 Teacher</h4><div class="kv-list">${CC.kv('Teacher', (teacher && teacher.name) || a.teacherName)}${CC.kv('Teacher ID', a.teacherId)}${CC.kv('Department', (teacher && teacher.department) || a.department)}</div></div>
          <div class="info-card" style="grid-column:1/-1"><h4>📤 Submission & Grading</h4><div class="kv-list">${CC.kv('Status', a.status || 'Assigned')}${CC.kv('Submitted At', a.submitted_at ? (CC.formatDateTime ? CC.formatDateTime(a.submitted_at) : a.submitted_at) : '-')}${CC.kv('Late', a.late ? 'Yes' : 'No')}${CC.kv('Submission Note', a.submission_text)}${CC.kv('File', a.submission_file ? (a.submission_file_name || a.submission_file) : '-')}${CC.kv('Marks', a.marks == null ? '-' : `${a.marks}/${a.maxMarks || 100}`)}${CC.kv('Feedback', a.feedback)}${CC.kv('Graded By', a.graded_by)}${CC.kv('Graded At', a.graded_at ? (CC.formatDateTime ? CC.formatDateTime(a.graded_at) : a.graded_at) : '-')}</div>
            ${a.submission_file ? `<div style="margin-top:8px"><a class="btn btn-sm btn-primary" href="${CC.escapeHtml(CCApi.withToken('/api/student-assignments/' + encodeURIComponent(a.id) + '/file'))}" target="_blank" rel="noopener">Download Submitted File</a></div>` : ''}
          </div>
        </div>`
    });
  }

  function openSubmit(id, refresh) {
    const a = all().find(x => x.id === id);
    if (!a) return;
    CC.openModal({
      title: 'Submit Assignment',
      bodyHtml: `<div class="alert info"><strong>${CC.escapeHtml(a.title || a.id)}</strong><div>${CC.escapeHtml(a.description || 'No additional instructions.')}</div><div class="muted">Due: ${a.dueDate ? CC.escapeHtml(CC.formatDate(a.dueDate)) : 'No due date'} • Max marks: ${CC.escapeHtml(String(a.maxMarks || 100))}</div></div>
        <form id="sa-submit-form" class="form">
          <div class="form-group"><label>Submission Note</label><textarea name="submissionText" rows="5" placeholder="Write your answer or describe what you submitted...">${CC.escapeHtml(a.submission_text || '')}</textarea></div>
          <div class="form-group"><label>Attach File (optional)</label><input type="file" name="document" accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp,.csv"><small class="muted">PDF, Word, text, image or CSV up to the configured upload limit. ${a.submission_file ? 'A file is already attached; choosing a new one replaces it.' : ''}</small></div>
          <div id="sa-submit-err" class="form-error"></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" id="sa-submit-cancel">Cancel</button><button class="btn btn-primary" id="sa-submit-go">Submit Work</button>`,
      onMount: (close, root) => {
        root.querySelector('#sa-submit-cancel').onclick = close;
        root.querySelector('#sa-submit-go').onclick = async () => {
          const err = root.querySelector('#sa-submit-err');
          const text = root.querySelector('[name="submissionText"]').value.trim();
          const file = root.querySelector('[name="document"]').files[0];
          try {
            if (file) {
              const fd = new FormData(); fd.append('document', file);
              await CCApi.upload('/api/student-assignments/' + encodeURIComponent(a.id) + '/file', fd);
            }
            await CCApi.post('/api/student-assignments/' + encodeURIComponent(a.id) + '/submit', { submissionText: text });
            await reload(); close(); if (refresh) refresh();
            CC.toast('Assignment submitted successfully.', 'success');
          } catch (e) { err.textContent = e.message || 'Unable to submit assignment.'; }
        };
      }
    });
  }

  function openGrade(id, refresh) {
    const a = all().find(x => x.id === id);
    if (!a) return;
    CC.openModal({
      title: 'Grade Assignment',
      bodyHtml: `<div class="alert info"><strong>${CC.escapeHtml(a.studentName || a.studentId)}</strong> • ${CC.escapeHtml(a.title || a.id)}<div class="muted">Maximum marks: ${CC.escapeHtml(String(a.maxMarks || 100))}</div>
        ${a.submission_text ? `<div style="margin-top:6px"><strong>Submission:</strong> ${CC.escapeHtml(a.submission_text)}</div>` : ''}
        ${a.submission_file ? `<div style="margin-top:6px"><a href="${CC.escapeHtml(CCApi.withToken('/api/student-assignments/' + encodeURIComponent(a.id) + '/file'))}" target="_blank" rel="noopener">Open submitted file</a></div>` : ''}</div>
        <form id="sa-grade-form" class="form">
          <div class="form-group"><label>Marks (out of ${CC.escapeHtml(String(a.maxMarks || 100))}) *</label><input type="number" name="marks" min="0" max="${CC.escapeHtml(String(a.maxMarks || 100))}" step="0.5" value="${a.marks == null ? '' : CC.escapeHtml(String(a.marks))}" required></div>
          <div class="form-group"><label>Feedback</label><textarea name="feedback" rows="4" placeholder="Strengths, improvements, remarks...">${CC.escapeHtml(a.feedback || '')}</textarea></div>
          <div id="sa-grade-err" class="form-error"></div>
        </form>`,
      footerHtml: `<button class="btn btn-outline" id="sa-grade-cancel">Cancel</button><button class="btn btn-primary" id="sa-grade-go">Save Grade</button>`,
      onMount: (close, root) => {
        root.querySelector('#sa-grade-cancel').onclick = close;
        root.querySelector('#sa-grade-go').onclick = async () => {
          const fd = new FormData(root.querySelector('#sa-grade-form'));
          const d = Object.fromEntries(fd.entries());
          try {
            await CCApi.post('/api/student-assignments/' + encodeURIComponent(a.id) + '/grade', { marks: d.marks, feedback: d.feedback || '' });
            await reload(); close(); if (refresh) refresh();
            CC.toast('Grade saved and student notified.', 'success');
          } catch (e) { root.querySelector('#sa-grade-err').textContent = e.message || 'Unable to save grade.'; }
        };
      }
    });
  }

  window.CCStudentAssignments = {
    renderAdmin: () => renderManager('admin'),
    renderHod: () => renderManager('hod'),
    renderTeacher: () => renderManager('teacher'),
    renderFaculty: () => renderManager('faculty'),
    renderStudent: () => renderManager('student')
  };
})();
