(function () {
  function statCards(cards) {
    return `<div class="stats-grid">${cards.map(c => `
      <div class="stat-card hover-lift" ${c.action ? `data-nav="${CC.escapeHtml(c.action)}" role="button" tabindex="0"` : ""}>
        <div class="stat-icon">${c.icon || "•"}</div>
        <div class="stat-info">
          <h3>${CC.escapeHtml(String(c.value ?? "-"))}</h3>
          <p>${CC.escapeHtml(c.label || "")}</p>
          ${c.meta ? `<small class="muted">${CC.escapeHtml(c.meta)}</small>` : ""}
        </div>
      </div>`).join("")}</div>`;
  }

  function bindNavCards(root = document) {
    root.querySelectorAll('[data-nav]').forEach(el => {
      const go = () => { if (window.CCApp && CCApp.navigate) CCApp.navigate(el.dataset.nav); };
      el.onclick = go;
      el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  }

  function groupCount(items, keyFn) {
    const map = {};
    (items || []).forEach(i => { const k = keyFn(i) || 'Unknown'; map[k] = (map[k] || 0) + 1; });
    return map;
  }

  function recentActivity() {
    const items = [];
    CCStorage.getAll('notices').slice(0, 4).forEach(n => items.push({ when: n.publishedDate || n.createdAt, text: `Notice: ${n.title}`, icon: '📢' }));
    CCStorage.getAll('applications').slice(0, 4).forEach(a => items.push({ when: a.updatedAt || a.appliedDate || a.createdAt, text: `${a.studentName || a.studentId} application ${a.status || ''} (${a.opportunityId})`, icon: '💼' }));
    CCStorage.getAll('events').slice(0, 4).forEach(e => items.push({ when: e.date || e.createdAt, text: `Event: ${e.title}`, icon: '🎉' }));
    CCStorage.getAll('student_progress').slice(0, 4).forEach(p => items.push({ when: p.date || p.createdAt, text: `Progress updated for ${p.studentId || ''}`, icon: '📈' }));
    return items.sort((a,b)=>String(b.when||'').localeCompare(String(a.when||''))).slice(0, 8);
  }

  function exportCsv(filename, rows) {
    if (!rows || !rows.length) { CC.toast('No data to export', 'info'); return; }
    const keys = Object.keys(rows[0]);
    const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const csv = [keys.join(','), ...rows.map(r => keys.map(k => esc(r[k])).join(','))].join('\n');
    CC.downloadBlob(filename, csv, 'text/csv');
  }

  function renderAdmin() {
    CC.setPageTitle("Admin Command Center");
    CC.setBreadcrumbs && CC.setBreadcrumbs(["Admin", "Dashboard"]);
    const students = CCStorage.getAll("students");
    const faculty = CCStorage.getAll("faculty");
    const teachers = CCStorage.getAll("teachers");
    const departments = CCStorage.getAll("departments");
    const courses = CCStorage.getAll("courses");
    const books = CCStorage.getAll("books");
    const internships = CCStorage.getAll("internships");
    const applications = CCStorage.getAll("applications");
    const attendance = CCStorage.getAll("attendance");
    const notices = CCStorage.getAll("notices");
    const events = CCStorage.getAll("events");
    const present = attendance.filter(a => a.status === "Present").length;
    const attendancePct = CC.percent(present, attendance.length);
    const availableBooks = books.filter(b => b.status === "Available").length;
    const issuedBooks = books.filter(b => b.status === "Issued").length;
    const overdueBooks = books.filter(b => b.status === "Issued" && b.dueDate && b.dueDate < CC.todayISO()).length;
    const pendingApps = applications.filter(a => ["Applied","Under Review","Shortlisted","Interview Scheduled"].includes(a.status)).length;
    const selected = applications.filter(a => a.status === "Selected").length;
    const deptMap = groupCount(students, s => s.department || 'Unassigned');
    const appMap = groupCount(applications, a => a.status || 'Unknown');
    const lowAttendance = (() => {
      const byStudent = {};
      attendance.forEach(a => { const id = a.studentId || a.student_id || a.student; if(!id) return; (byStudent[id] ||= {t:0,p:0}).t++; if(a.status==='Present') byStudent[id].p++; });
      return Object.entries(byStudent).filter(([_,v]) => v.t>0 && CC.percent(v.p,v.t) < 75).length;
    })();
    const activities = recentActivity();

    CC.setContent(`
      <div class="card section" style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
        <div>
          <div class="card-title">Real-time Admin Command Center</div>
          <p class="muted">Live overview with KPIs, alerts, charts, and quick actions. Data refreshes via SSE/polling.</p>
        </div>
        <div class="quick-actions">
          <button class="btn btn-outline btn-sm" id="export-students">Export Students CSV</button>
          <button class="btn btn-outline btn-sm" id="export-apps">Export Applications CSV</button>
          <button class="btn btn-light btn-sm" onclick="CCApp.navigate('students')">Manage Students</button>
          <button class="btn btn-primary btn-sm" onclick="CCApp.navigate('placement')">Review Applications</button>
        </div>
      </div>

      ${statCards([
        { icon:"🎓", value: students.length, label:"Students", action:"students", meta:`${departments.length} departments` },
        { icon:"🧑‍🏫", value: teachers.length + faculty.length, label:"Faculty & Teachers", action:"teachers", meta:`${teachers.length} teachers • ${faculty.length} faculty` },
        { icon:"🗓️", value: attendancePct + "%", label:"Attendance Rate", action:"attendance", meta: lowAttendance ? `${lowAttendance} below 75%` : "Healthy" },
        { icon:"📚", value: availableBooks, label:"Available Books", action:"library", meta:`${overdueBooks} overdue • ${issuedBooks} issued` },
        { icon:"💼", value: pendingApps, label:"Pending Applications", action:"placement", meta:`${selected} selected / ${applications.length} total` },
        { icon:"📢", value: notices.length + events.length, label:"Notices & Events", action:"notices", meta:`${events.length} upcoming events` },
      ])}

      <div class="widget-grid">
        <div class="card">
          <div class="card-header"><div class="card-title">Attendance Health</div><span class="badge ${attendancePct<75?'badge-danger':'badge-success'}">${attendancePct<75?'Action Needed':'On Track'}</span></div>
          <div class="kpi-row"><div>${CC.progressRing(attendancePct, 'Attendance')}</div><div><p class="muted">Overall present records</p><p><strong>${present}</strong> / ${attendance.length} entries</p>${lowAttendance?`<p class="alert warn" style="margin-top:8px">${lowAttendance} student(s) below 75%. <a href="#" id="goto-att">View attendance</a></p>`:`<p class="alert info" style="margin-top:8px">No low-attendance alerts detected.</p>`}</div></div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Operational Alerts</div></div>
          <div class="list">
            <div class="list-item ${overdueBooks?'alert danger':'alert info'}"><strong>Library Overdue:</strong> ${overdueBooks} book(s)</div>
            <div class="list-item ${pendingApps?'alert warn':'alert info'}"><strong>Placement Queue:</strong> ${pendingApps} application(s) pending review</div>
            <div class="list-item alert info"><strong>Courses/Departments:</strong> ${courses.length} courses across ${departments.length} departments</div>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Recent Activity Feed</div><span class="tag">Live</span></div>
          <ul class="activity-list">${activities.map(a=>`<li><strong>${a.icon}</strong> ${CC.escapeHtml(a.text)} <div class="tag">${CC.formatDateTime ? CC.formatDateTime(a.when) : CC.formatDate(a.when)}</div></li>`).join('') || '<li class="muted">No recent activity.</li>'}</ul>
        </div>
      </div>

      <div class="chart-grid">
        <div class="chart-card"><h3>Students by Department</h3><div class="chart-wrap"><canvas id="chart-dept"></canvas></div></div>
        <div class="chart-card"><h3>Application Funnel / Status</h3><div class="chart-wrap"><canvas id="chart-apps"></canvas></div></div>
        <div class="chart-card"><h3>Library Usage</h3><div class="chart-wrap"><canvas id="chart-library"></canvas></div></div>
        <div class="chart-card"><h3>Monthly Activity</h3><div class="chart-wrap"><canvas id="chart-monthly"></canvas></div></div>
      </div>
    `);

    bindNavCards(document);
    const goto = document.getElementById('goto-att'); if (goto) goto.onclick = (e)=>{e.preventDefault(); CCApp.navigate('attendance');};
    const es = document.getElementById('export-students'); if (es) es.onclick = ()=>exportCsv('students.csv', students.map(s=>({id:s.id,name:s.name,department:s.department,course:s.course,semester:s.semester,email:s.email,status:s.status})));
    const ea = document.getElementById('export-apps'); if (ea) ea.onclick = ()=>exportCsv('applications.csv', applications.map(a=>({id:a.id,studentId:a.studentId,studentName:a.studentName,opportunityId:a.opportunityId,status:a.status,appliedDate:a.appliedDate})));

    const palette = ['#2563eb','#7c3aed','#06b6d4','#16a34a','#d97706','#dc2626','#0891b2','#4f46e5'];
    CC.makeChart && CC.makeChart('chart-dept', { type:'bar', data:{ labels:Object.keys(deptMap), datasets:[{ label:'Students', data:Object.values(deptMap), backgroundColor: palette, borderRadius:8 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false} } } });
    CC.makeChart && CC.makeChart('chart-apps', { type:'doughnut', data:{ labels:Object.keys(appMap), datasets:[{ data:Object.values(appMap), backgroundColor: palette }] }, options:{ responsive:true, maintainAspectRatio:false } });
    CC.makeChart && CC.makeChart('chart-library', { type:'pie', data:{ labels:['Available','Issued','Overdue'], datasets:[{ data:[availableBooks, Math.max(0, issuedBooks-overdueBooks), overdueBooks], backgroundColor:['#16a34a','#2563eb','#dc2626'] }] }, options:{ responsive:true, maintainAspectRatio:false } });
    const monthCounts = {};
    [...attendance, ...applications, ...notices, ...events].forEach(x => { const d = (x.date || x.appliedDate || x.publishedDate || x.createdAt || '').slice(0,7); if(d) monthCounts[d]=(monthCounts[d]||0)+1; });
    const months = Object.keys(monthCounts).sort().slice(-6);
    CC.makeChart && CC.makeChart('chart-monthly', { type:'line', data:{ labels:months, datasets:[{ label:'Activities', data:months.map(m=>monthCounts[m]), borderColor:'#2563eb', backgroundColor:'rgba(37,99,235,0.15)', fill:true, tension:0.35 }] }, options:{ responsive:true, maintainAspectRatio:false } });
  }

  function renderFaculty() {
    CC.setPageTitle("Faculty Dashboard");
    CC.setBreadcrumbs && CC.setBreadcrumbs(["Faculty", "Dashboard"]);
    const user = CCAuth.currentUser();
    const faculty = CCStorage.getById("faculty", (user.facultyId || user.ref_id || user.username)) || CCStorage.getById("teachers", (user.facultyId || user.ref_id || user.username)) || {};
    const students = CCStorage.getAll("students").filter(s => !faculty.department || s.department === faculty.department);
    const attendance = CCStorage.getAll("attendance").filter(a => !(user.facultyId || user.ref_id || user.username) || a.markedBy === (user.facultyId || user.ref_id || user.username) || a.facultyId === (user.facultyId || user.ref_id || user.username));
    const present = attendance.filter(a => a.status === "Present").length;
    const pct = CC.percent(present, attendance.length);
    const notices = CCStorage.getAll("notices").slice(0, 5);
    const progress = CCStorage.getAll("student_progress").slice(0, 6);

    CC.setContent(`
      ${statCards([
        { icon:"👤", value: faculty.department || "-", label:"Department", action:"profile" },
        { icon:"🎓", value: students.length, label:"Assigned Students", action:"students" },
        { icon:"📘", value: (faculty.subjects||[]).length || 0, label:"Assigned Subjects", action:"subjects" },
        { icon:"🗓️", value: pct + "%", label:"Attendance Marking (Present)", action:"attendance-reports", meta:`${attendance.length} records` },
      ])}
      <div class="grid-2">
        <div class="card"><div class="card-header"><div class="card-title">Attendance Progress</div>${CC.statusBadge(pct<75?'Below 75%':'Satisfactory')}</div>
          <div class="kpi-row"><div>${CC.progressRing(pct,'Attendance')}</div><div><p class="muted">Present entries in your records</p><div class="progress-bar" style="margin:10px 0"><div class="progress-fill ${pct<75?'danger':(pct<85?'warn':'')}" style="width:${pct}%"></div></div><p><strong>${pct}%</strong> overall</p></div></div>
        </div>
        <div class="card"><div class="card-header"><div class="card-title">Quick Actions</div></div>
          <div class="quick-actions"><button class="btn btn-primary btn-sm" onclick="CCApp.navigate('attendance')">Mark Attendance</button><button class="btn btn-outline btn-sm" onclick="CCApp.navigate('students')">Update Progress</button><button class="btn btn-light btn-sm" onclick="CCApp.navigate('notices')">View Notices</button></div>
          <div class="section" style="margin-top:12px"><div class="card-title" style="font-size:14px">My Subjects</div><ul class="list">${(faculty.subjects||[]).map(s=>`<li class="list-item">${CC.escapeHtml(s)}</li>`).join('') || '<li class="muted">No subjects assigned.</li>'}</ul></div>
        </div>
      </div>
      <div class="grid-2 section">
        <div class="card"><div class="card-header"><div class="card-title">Academic Notices</div></div><ul class="list">${notices.map(n=>`<li class="list-item"><strong>${CC.escapeHtml(n.title)}</strong><div class="tag">${CC.escapeHtml(n.category||'General')} • ${CC.formatDate(n.publishedDate||n.date)}</div></li>`).join('') || '<li class="muted">No notices.</li>'}</ul></div>
        <div class="card"><div class="card-header"><div class="card-title">Recent Student Progress Updates</div></div><ul class="list">${progress.map(p=>`<li class="list-item"><strong>${CC.escapeHtml(p.studentId||'Student')}</strong><div class="tag">${CC.escapeHtml(p.category||'General')} • ${CC.formatDate(p.date)}</div><p>${CC.escapeHtml(p.notes||'')}</p></li>`).join('') || '<li class="muted">No progress updates yet.</li>'}</ul></div>
      </div>
    `);
    bindNavCards(document);
  }

  function renderStudent() {
    CC.setPageTitle("Student Dashboard");
    CC.setBreadcrumbs && CC.setBreadcrumbs(["Student", "Dashboard"]);
    const user = CCAuth.currentUser();
    const student = CCStorage.getById("students", user.studentId) || {};
    const attendance = CCStorage.getAll("attendance").filter(a => a.studentId === user.studentId);
    const present = attendance.filter(a => a.status === "Present").length;
    const pct = CC.percent(present, attendance.length);
    const books = CCStorage.getAll("books").filter(b => b.issuedTo === user.studentId);
    const overdue = books.filter(b => b.status === 'Issued' && b.dueDate && b.dueDate < CC.todayISO()).length;
    const apps = CCStorage.getAll("applications").filter(a => a.studentId === user.studentId);
    const notices = CCStorage.getAll("notices").slice(0, 5);
    const events = CCStorage.getAll("events").slice(0, 5);
    const progress = CCStorage.getAll("student_progress").filter(p => p.studentId === user.studentId).slice(0, 4);
    const appMap = groupCount(apps, a => a.status || 'Unknown');

    CC.setContent(`
      ${statCards([
        { icon:"🎓", value: student.course || "-", label:"Course", action:"profile", meta:`Sem ${student.semester || '-'}` },
        { icon:"🗓️", value: pct + "%", label:"Attendance", action:"attendance", meta: pct < 75 ? "Below 75%" : "Satisfactory" },
        { icon:"📚", value: books.length, label:"Issued Books", action:"library", meta: overdue ? `${overdue} overdue` : "No overdue" },
        { icon:"💼", value: apps.length, label:"Applications", action:"applications", meta: `${apps.filter(a=>a.status==='Selected').length} selected` },
      ])}
      <div class="grid-2">
        <div class="card"><div class="card-header"><div class="card-title">Attendance Progress</div>${CC.statusBadge(pct<75?'Below 75%':'Satisfactory')}</div>
          <div class="kpi-row"><div>${CC.progressRing(pct,'Attendance')}</div><div><p class="muted">Overall attendance across recorded subjects</p><div class="progress-bar" style="margin:10px 0"><div class="progress-fill ${pct<75?'danger':(pct<85?'warn':'')}" style="width:${pct}%"></div></div><p class="${pct<75?'muted':''}"><strong>${pct}%</strong> ${pct < 75 ? '- Action needed: below 75% threshold' : '- Keep it up!'}</p></div></div>
        </div>
        <div class="card"><div class="card-header"><div class="card-title">Application Status</div><button class="btn btn-sm btn-light" onclick="CCApp.navigate('applications')">View All</button></div>
          <div class="chart-wrap" style="height:220px"><canvas id="chart-student-apps"></canvas></div>
        </div>
      </div>
      <div class="grid-2 section">
        <div class="card"><div class="card-header"><div class="card-title">Recent Notices</div></div><ul class="list">${notices.map(n=>`<li class="list-item"><strong>${CC.escapeHtml(n.title)}</strong><div class="tag">${CC.formatDate(n.publishedDate||n.date)} • ${CC.escapeHtml(n.category||'General')}</div></li>`).join('') || '<li class="muted">No notices.</li>'}</ul></div>
        <div class="card"><div class="card-header"><div class="card-title">Upcoming Events</div></div><ul class="list">${events.map(e=>`<li class="list-item"><strong>${CC.escapeHtml(e.title)}</strong><div class="tag">${CC.escapeHtml(e.type||'Event')} • ${CC.formatDate(e.date)} • ${CC.escapeHtml(e.venue||'')}</div></li>`).join('') || '<li class="muted">No events.</li>'}</ul></div>
      </div>
      <div class="card section"><div class="card-header"><div class="card-title">Recent Progress Updates</div><button class="btn btn-sm btn-light" onclick="CCApp.navigate('profile')">Open Profile</button></div>
        <div class="timeline">${progress.map(p=>`<div class="timeline-item"><strong>${CC.escapeHtml(p.category||'General')}</strong> <span class="tag">${CC.formatDate(p.date)} • ${CC.escapeHtml(p.updatedBy||'')}</span><p>${CC.escapeHtml(p.notes||'')}</p></div>`).join('') || '<p class="muted">No progress updates yet.</p>'}</div>
      </div>
    `);
    bindNavCards(document);
    if (CC.makeChart) {
      const labels = Object.keys(appMap);
      const vals = Object.values(appMap);
      CC.makeChart('chart-student-apps', { type:'bar', data:{ labels: labels.length?labels:['No Applications'], datasets:[{ label:'Applications', data: vals.length?vals:[0], backgroundColor:['#2563eb','#0ea5e9','#d97706','#16a34a','#dc2626','#7c3aed'], borderRadius:8 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{display:false} }, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } } } });
    }
  }

  window.CCDashboard = { renderAdmin, renderFaculty, renderStudent };
})();
