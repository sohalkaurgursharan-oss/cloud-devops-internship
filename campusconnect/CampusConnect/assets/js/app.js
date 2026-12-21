(function () {
  const baseStaffRoutes = [
    { id: "dashboard", label: "Dashboard", icon: "🏠", render: () => CCDashboard.renderFaculty() },
    { id: "profile", label: "My Profile", icon: "👤", render: () => CCAttendance.renderFacultyProfile() },
    { id: "students", label: "Assigned Students", icon: "🎓", render: () => CCStudents.renderFacultyView() },
    { id: "attendance", label: "Mark Attendance", icon: "🗓️", render: () => CCAttendance.renderFacultyMark() },
    { id: "attendance-reports", label: "Attendance Reports", icon: "📊", render: () => CCAttendance.renderFacultyReports() },
    { id: "subjects", label: "Assigned Subjects", icon: "📘", render: () => CCAttendance.renderFacultySubjects() },
    { id: "notices", label: "Notices", icon: "📢", render: () => CCNotices.renderReadOnly() },
    { id: "timetable", label: "Timetable", icon: "🕒", render: () => CCTimetable.renderStaff() },
    { id: "exams", label: "Exams & Results", icon: "📝", render: () => CCExams.renderStaff() },
    { id: "leave", label: "Leave Requests", icon: "🏖️", render: () => CCLeave.renderStaff() },
    { id: "messages", label: "Messages", icon: "✉️", render: () => CCMessaging.render() },
    { id: "documents", label: "Document Vault", icon: "🗂️", render: () => CCDocuments.renderUser() },
    { id: "event-attendance", label: "Event RSVP", icon: "🎟️", render: () => CCEventAttendance.renderStaff() },
  ];
  const teacherRoutes = [
    ...baseStaffRoutes,
    { id: "student-assignments", label: "Student Assignments", icon: "📝", render: () => CCStudentAssignments.renderTeacher() },
  ];
  const facultyRoutes = [
    ...baseStaffRoutes,
    { id: "student-assignments", label: "Assignments", icon: "📝", render: () => CCStudentAssignments.renderFaculty() },
  ];
  const routes = {
    admin: [
      { id: "dashboard", label: "Dashboard", icon: "🏠", render: () => CCDashboard.renderAdmin() },
      { id: "profile", label: "My Profile", icon: "👤", render: () => CCStudents.renderAdminProfile() },
      { id: "students", label: "Students", icon: "🎓", render: () => CCStudents.render() },
      { id: "teachers", label: "Teachers", icon: "🧑‍🏫", render: () => CCStudents.renderTeachersAdmin() },
      { id: "hods", label: "HODs", icon: "🏛️", render: () => CCStudents.renderHodsAdmin() },
      { id: "faculty", label: "Faculty", icon: "👩‍🏫", render: () => CCStudents.renderFaculty() },
      { id: "permissions", label: "Roles & Powers", icon: "🛡️", render: () => CCPermissions.renderAdmin() },
      { id: "assignments", label: "Assignments", icon: "🔗", render: () => CCStudents.renderAssignmentsAdmin() },
      { id: "student-assignments", label: "Student Assignments", icon: "📝", render: () => CCStudentAssignments.renderAdmin() },
      { id: "departments", label: "Departments", icon: "🏢", render: () => CCStudents.renderDepartments() },
      { id: "courses", label: "Courses", icon: "📘", render: () => CCStudents.renderCourses() },
      { id: "attendance", label: "Attendance", icon: "🗓️", render: () => CCAttendance.renderAdmin() },
      { id: "library", label: "Library", icon: "📚", render: () => CCLibrary.renderAdmin() },
      { id: "placement", label: "Placements", icon: "💼", render: () => CCPlacement.renderAdmin() },
      { id: "notices", label: "Notices", icon: "📢", render: () => CCNotices.renderAdmin() },
      { id: "events", label: "Events", icon: "🎉", render: () => CCEvents.renderAdmin() },
      { id: "timetable", label: "Timetable", icon: "🕒", render: () => CCTimetable.renderAdmin() },
      { id: "exams", label: "Exams & Results", icon: "📝", render: () => CCExams.renderAdmin() },
      { id: "leave", label: "Leave Approvals", icon: "🏖️", render: () => CCLeave.renderAdmin() },
      { id: "fees", label: "Fee Management", icon: "💰", render: () => CCFees.renderAdmin() },
      { id: "messages", label: "Messages", icon: "✉️", render: () => CCMessaging.render() },
      { id: "documents", label: "Document Vault", icon: "🗂️", render: () => CCDocuments.renderAdmin() },
      { id: "event-attendance", label: "Event Attendance", icon: "🎟️", render: () => CCEventAttendance.renderAdmin() },
      { id: "admissions", label: "Admissions", icon: "📝", render: () => CCAdmissions.renderAdmissionsAdmin() },
      { id: "recruitment", label: "Recruitment", icon: "📋", render: () => CCAdmissions.renderRecruitmentAdmin() },
      { id: "automation", label: "Automation", icon: "⚙️", render: () => CCAutomation.renderAdmin() },
    ],
    faculty: facultyRoutes,
    teacher: teacherRoutes,
    hod: [
      { id: "dashboard", label: "Dashboard", icon: "🏠", render: () => CCDashboard.renderFaculty() },
      { id: "profile", label: "My Profile", icon: "👤", render: () => CCAttendance.renderFacultyProfile() },
      { id: "students", label: "Students", icon: "🎓", render: () => CCStudents.renderFacultyView() },
      { id: "teachers", label: "Teachers/Faculty", icon: "🧑‍🏫", render: () => CCStudents.renderFaculty() },
      { id: "attendance", label: "Attendance", icon: "🗓️", render: () => CCAttendance.renderFacultyReports() },
      { id: "departments", label: "Departments", icon: "🏢", render: () => CCStudents.renderDepartments() },
      { id: "courses", label: "Courses", icon: "📘", render: () => CCStudents.renderCourses() },
      { id: "student-assignments", label: "Student Assignments", icon: "📝", render: () => CCStudentAssignments.renderHod() },
      { id: "timetable", label: "Timetable", icon: "🕒", render: () => CCTimetable.renderStaff() },
      { id: "exams", label: "Exams & Results", icon: "📝", render: () => CCExams.renderStaff() },
      { id: "leave", label: "Leave Approvals", icon: "🏖️", render: () => CCLeave.renderHod() },
      { id: "messages", label: "Messages", icon: "✉️", render: () => CCMessaging.render() },
      { id: "documents", label: "Document Vault", icon: "🗂️", render: () => CCDocuments.renderAdmin() },
      { id: "event-attendance", label: "Event Attendance", icon: "🎟️", render: () => CCEventAttendance.renderAdmin() },
      { id: "notices", label: "Notices", icon: "📢", render: () => CCNotices.renderReadOnly() },
    ],
    student: [
      { id: "dashboard", label: "Dashboard", icon: "🏠", render: () => CCDashboard.renderStudent() },
      { id: "profile", label: "My Profile", icon: "👤", render: () => CCStudents.renderStudentProfile() },
      { id: "attendance", label: "My Attendance", icon: "🗓️", render: () => CCAttendance.renderStudentView() },
      { id: "student-assignments", label: "My Assignments", icon: "📝", render: () => CCStudentAssignments.renderStudent() },
      { id: "library", label: "Library", icon: "📚", render: () => CCLibrary.renderStudent() },
      { id: "placement", label: "Opportunities", icon: "💼", render: () => CCPlacement.renderStudent() },
      { id: "applications", label: "My Applications", icon: "📝", render: () => CCPlacement.renderStudentApplications() },
      { id: "notices", label: "Notices", icon: "📢", render: () => CCNotices.renderReadOnly() },
      { id: "events", label: "Events", icon: "🎉", render: () => CCEvents.renderStudent() },
      { id: "timetable", label: "My Timetable", icon: "🕒", render: () => CCTimetable.renderStudent() },
      { id: "exams", label: "Exams & Results", icon: "📝", render: () => CCExams.renderStudent() },
      { id: "leave", label: "Leave Requests", icon: "🏖️", render: () => CCLeave.renderStudent() },
      { id: "fees", label: "My Fees", icon: "💰", render: () => CCFees.renderStudent() },
      { id: "messages", label: "Messages", icon: "✉️", render: () => CCMessaging.render() },
      { id: "documents", label: "Document Vault", icon: "🗂️", render: () => CCDocuments.renderUser() },
      { id: "event-attendance", label: "Event RSVP", icon: "🎟️", render: () => CCEventAttendance.renderStudent() },
    ]
  };

  let currentRoute = "dashboard";
  let dashboardPoll = null;
  let sseSource = null;

  function stopDashboardPolling() {
    if (dashboardPoll) { clearInterval(dashboardPoll); dashboardPoll = null; }
  }
  function startDashboardPolling(renderFn) {
    stopDashboardPolling();
    dashboardPoll = setInterval(async () => {
      try {
        if (currentRoute !== 'dashboard') { stopDashboardPolling(); return; }
        if (CCStorage.refreshAll) await CCStorage.refreshAll();
        renderFn();
      } catch (e) { console.error(e); }
    }, 15000); // fallback polling
  }

  function stopRealtime() {
    if (sseSource) { try { sseSource.close(); } catch (_) {} sseSource = null; }
  }
  function startRealtime() {
    stopRealtime();
    const token = CCApi.getToken && CCApi.getToken();
    if (!token || !window.EventSource) return;
    try {
      sseSource = new EventSource('/api/events/stream?token=' + encodeURIComponent(token));
      const refreshCurrent = async () => {
        try { if (CCStorage.refreshAll) await CCStorage.refreshAll(); navigate(currentRoute); } catch (_) {}
      };
      sseSource.addEventListener('notification', (e) => {
        try {
          const n = JSON.parse(e.data || '{}');
          if (CC.toast && n.message) CC.toast(n.title ? (n.title + ': ' + n.message) : n.message, 'info');
          refreshNotifications(false);
        } catch (_) {}
      });
      ['collection:create','collection:update','collection:delete','student:progress','document:uploaded','activity'].forEach(evt => {
        sseSource.addEventListener(evt, () => { refreshCurrent(); refreshNotifications(false); });
      });
      sseSource.onerror = () => { /* browser will retry; keep fallback polling */ };
    } catch (_) {}
  }

  function getRoutesForUser() {
    const user = CCAuth.currentUser();
    if (!user) return [];
    return routes[user.role] || [];
  }

  function renderSidebar() {
    const nav = document.getElementById("sidebar-nav");
    const userRoutes = getRoutesForUser();
    nav.innerHTML = userRoutes.map(r => `
      <button class="nav-link ${r.id === currentRoute ? "active" : ""}" data-route="${r.id}">
        <span class="icon">${r.icon}</span><span>${CC.escapeHtml(r.label)}</span>
      </button>`).join("");
    nav.querySelectorAll(".nav-link").forEach(btn => {
      btn.addEventListener("click", () => navigate(btn.dataset.route));
    });
  }

  function navigate(routeId) {
    const userRoutes = getRoutesForUser();
    const route = userRoutes.find(r => r.id === routeId) || userRoutes[0];
    if (!route) return;
    currentRoute = route.id;
    renderSidebar();
    setBreadcrumbsFor(route);
    try {
      if (route.id !== 'dashboard') CC.setContent(CC.loadingState ? CC.loadingState(`Loading ${route.label}...`) : '<div class="card">Loading...</div>');
      route.render();
      if (route.id === 'dashboard') startDashboardPolling(route.render); else stopDashboardPolling();
    } catch (e) {
      console.error(e);
      CC.setPageTitle(route.label);
      CC.setContent(`<div class="card alert danger"><strong>Unable to load this module.</strong><p class="muted">${CC.escapeHtml(e.message || 'Please try again.')}</p></div>`);
    }
    closeSidebarOnMobile();
  }

  function showLogin() {
    document.getElementById("login-view").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
  }

  function showApp() {
    document.getElementById("login-view").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    const user = CCAuth.currentUser();
    document.getElementById("current-user-badge").textContent = `${user.name} (${user.role})`;
    const resetBtn = document.getElementById("reset-data-btn");
    if (resetBtn) resetBtn.style.display = (user && user.role === "admin") ? "inline-flex" : "none";
    try {
      const shellEl = document.getElementById("app-shell");
      shellEl.classList.toggle("sidebar-collapsed", localStorage.getItem("cc_sidebar_collapsed") === "1");
      const menu = document.getElementById("menu-toggle");
      if (menu) {
        const mobile = window.matchMedia("(max-width: 900px)").matches;
        const collapsed = shellEl.classList.contains("sidebar-collapsed");
        menu.setAttribute("aria-expanded", String(!mobile && !collapsed));
        menu.setAttribute("title", mobile ? "Open menu" : (collapsed ? "Expand sidebar" : "Collapse sidebar"));
      }
    } catch (_) {}
    currentRoute = "dashboard";
    renderSidebar();
    navigate("dashboard");
    startRealtime();
    refreshNotifications(false);
  }

  function closeSidebarOnMobile() {
    const sidebar = document.getElementById("sidebar");
    if (sidebar) sidebar.classList.remove("open");
    const backdrop = document.querySelector(".sidebar-backdrop");
    if (backdrop) backdrop.classList.add("hidden");
    const btn = document.getElementById("menu-toggle");
    if (btn && window.matchMedia("(max-width: 900px)").matches) {
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("title", "Open menu");
    }
  }

  function setBreadcrumbsFor(route) {
    const user = CCAuth.currentUser();
    const role = user ? (user.role.charAt(0).toUpperCase() + user.role.slice(1)) : 'Portal';
    if (CC.setBreadcrumbs) CC.setBreadcrumbs([role, route ? route.label : 'Dashboard']);
  }

  async function refreshNotifications(showToastOnNew) {
    if (!window.CCApi || !CCApi.getToken()) return;
    try {
      const data = await CCApi.get('/api/notifications');
      const items = Array.isArray(data) ? data : (data.items || data.notifications || []);
      const unread = items.filter(n => !n.read && !n.is_read).length;
      const badge = document.getElementById('notif-badge');
      const list = document.getElementById('notif-list');
      if (badge) {
        badge.textContent = String(unread);
        badge.classList.toggle('hidden', unread <= 0);
      }
      if (list) {
        list.innerHTML = items.slice(0, 20).map(n => `
          <div class="notif-item ${n.read || n.is_read ? '' : 'unread'}">
            <strong>${CC.escapeHtml(n.title || n.type || 'Notification')}</strong>
            <p>${CC.escapeHtml(n.message || n.body || '')}</p>
            <div class="notif-meta">${CC.escapeHtml(CC.formatDateTime ? CC.formatDateTime(n.createdAt || n.created_at || n.date) : (n.createdAt || ''))}</div>
          </div>`).join('') || `<div class="notif-item"><p class="muted">No notifications yet.</p></div>`;
      }
      if (showToastOnNew && unread > 0) CC.toast(`${unread} unread notification(s)`, 'info');
    } catch (_) {
      const list = document.getElementById('notif-list');
      if (list && !list.innerHTML.trim()) list.innerHTML = `<div class="notif-item"><p class="muted">Notifications unavailable.</p></div>`;
    }
  }

  function setupGlobalSearch() {
    const input = document.getElementById('global-search');
    const results = document.getElementById('global-search-results');
    if (!input || !results) return;
    const hide = () => results.classList.add('hidden');
    const run = CC.debounce ? CC.debounce(() => {
      const q = input.value.trim().toLowerCase();
      if (!q) { results.innerHTML = ''; hide(); return; }
      const hits = [];
      const push = (type, label, meta, route) => hits.push({ type, label, meta, route });
      CCStorage.getAll('students').forEach(s => { if ([s.id,s.name,s.email,s.department,s.course].some(v=>String(v||'').toLowerCase().includes(q))) push('Student', s.name, `${s.id} • ${s.department||''}`, 'students'); });
      CCStorage.getAll('faculty').forEach(f => { if ([f.id,f.name,f.email,f.department].some(v=>String(v||'').toLowerCase().includes(q))) push('Faculty', f.name, `${f.id} • ${f.department||''}`, 'faculty'); });
      CCStorage.getAll('teachers').forEach(t => { if ([t.id,t.name,t.email,t.department].some(v=>String(v||'').toLowerCase().includes(q))) push('Teacher', t.name, `${t.id} • ${t.department||''}`, 'teachers'); });
      CCStorage.getAll('books').forEach(b => { if ([b.id,b.title,b.author,b.category].some(v=>String(v||'').toLowerCase().includes(q))) push('Library', b.title, `${b.id} • ${b.author||''}`, 'library'); });
      CCStorage.getAll('applications').forEach(a => { if ([a.id,a.studentName,a.studentId,a.status,a.opportunityId].some(v=>String(v||'').toLowerCase().includes(q))) push('Application', a.studentName || a.studentId, `${a.opportunityId} • ${a.status}`, 'placement'); });
      CCStorage.getAll('internships').forEach(o => { if ([o.id,o.company,o.title,o.location].some(v=>String(v||'').toLowerCase().includes(q))) push('Opportunity', o.title, `${o.company} • ${o.location||''}`, 'placement'); });
      results.innerHTML = hits.slice(0, 12).map(h => `<div class="search-item" role="option" tabindex="0" data-route="${h.route}"><div><strong>${CC.escapeHtml(h.label)}</strong><div><small>${CC.escapeHtml(h.meta)}</small></div></div><small>${CC.escapeHtml(h.type)}</small></div>`).join('') || `<div class="search-item"><small>No results</small></div>`;
      results.classList.remove('hidden');
      results.querySelectorAll('[data-route]').forEach(el => {
        const go = () => { const r = el.dataset.route; hide(); input.value=''; navigate(r); };
        el.onclick = go; el.onkeydown = (e)=>{ if(e.key==='Enter') go(); };
      });
    }, 200) : null;
    input.addEventListener('input', run || (()=>{}));
    input.addEventListener('focus', () => { if (input.value.trim()) (run||(()=>{}))(); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.global-search-wrap')) hide(); });
  }

  function setupShellEvents() {
    if (CC.initTheme) CC.initTheme();
    document.getElementById("logout-btn").addEventListener("click", async () => {
      stopRealtime();
      stopDashboardPolling();
      await CCAuth.logout();
      CC.toast("Logged out successfully.", "info");
      showLogin();
    });
    const menuBtn = document.getElementById("menu-toggle");
    menuBtn.addEventListener("click", () => {
      const sidebar = document.getElementById("sidebar");
      const isMobile = window.matchMedia("(max-width: 900px)").matches;
      if (isMobile) {
        // Small screens: slide the sidebar in/out and dim the page behind it.
        const open = !sidebar.classList.contains("open");
        sidebar.classList.toggle("open", open);
        let backdrop = document.querySelector(".sidebar-backdrop");
        if (!backdrop) {
          backdrop = document.createElement("div");
          backdrop.className = "sidebar-backdrop";
          backdrop.addEventListener("click", closeSidebarOnMobile);
          document.body.appendChild(backdrop);
        }
        backdrop.classList.toggle("hidden", !open);
        menuBtn.setAttribute("aria-expanded", String(open));
        menuBtn.setAttribute("title", open ? "Close menu" : "Open menu");
        return;
      }
      // Desktop: collapse to an icon rail so ☰ has a useful, visible effect.
      closeSidebarOnMobile();
      const shell = document.getElementById("app-shell");
      const collapsed = shell.classList.toggle("sidebar-collapsed");
      menuBtn.setAttribute("aria-expanded", String(!collapsed));
      menuBtn.setAttribute("title", collapsed ? "Expand sidebar" : "Collapse sidebar");
      try { localStorage.setItem("cc_sidebar_collapsed", collapsed ? "1" : "0"); } catch (_) {}
    });
    window.addEventListener("resize", () => {
      if (!window.matchMedia("(max-width: 900px)").matches) closeSidebarOnMobile();
    });
    document.getElementById("reset-data-btn").addEventListener("click", async () => {
      const ok = await CC.confirmDialog("Refresh data from the server? (This is a shared dynamic database; to fully reseed initial data, restart server after deleting campusconnect.db.)");
      if (!ok) return;
      try {
        if (CCStorage.refreshAll) await CCStorage.refreshAll();
        CC.toast("Data refreshed from server.", "success");
        navigate(currentRoute);
      } catch (e) {
        CC.toast(e.message || "Unable to refresh data.", "error");
      }
    });
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.onclick = () => { if (CC.toggleTheme) CC.toggleTheme(); };
    const notifBtn = document.getElementById('notif-btn');
    const notifPanel = document.getElementById('notif-panel');
    if (notifBtn && notifPanel) {
      notifBtn.onclick = async (e) => { e.stopPropagation(); notifPanel.classList.toggle('hidden'); if (!notifPanel.classList.contains('hidden')) await refreshNotifications(false); };
      document.addEventListener('click', (e) => { if (!e.target.closest('.notif-wrap')) notifPanel.classList.add('hidden'); });
    }
    const notifRefresh = document.getElementById('notif-refresh');
    if (notifRefresh) notifRefresh.onclick = () => refreshNotifications(false);
    setupGlobalSearch();
  }

  function setupLogin() {
    CC.initPasswordToggles(document);
    const form = document.getElementById("login-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const role = document.getElementById("login-role").value;
      const username = document.getElementById("login-username").value.trim();
      const password = document.getElementById("login-password").value;
      if (!role || !username || !password) {
        CC.toast("Please fill in all login fields.", "error");
        return;
      }
      try {
        const session = await CCAuth.login(role, username, password);
        await CCStorage.init(true);
        CC.toast(`Welcome, ${session.name}!`, "success");
        showApp();
      } catch (err) {
        CC.toast(err.message || "Invalid credentials for selected role.", "error");
      }
    });
  }

  async function boot() {
    setupLogin();
    setupShellEvents();
    const user = await CCAuth.validateSession();
    if (user) {
      try { await CCStorage.init(true); } catch (e) { console.error(e); }
      showApp();
    } else {
      showLogin();
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
  window.CCApp = { navigate };
})();
