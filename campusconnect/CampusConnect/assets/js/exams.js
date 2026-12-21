(function () {
  const EXAMS = "exams";
  const RESULTS = "exam_results";
  let examFilter = "";

  function me() { return CCAuth.currentUser() || {}; }
  function uid(user) { return String((user && (user.ref_id || user.username)) || ""); }
  function e(v) { return CC.escapeHtml(v); }
  function canManage() { return ["admin", "hod", "teacher"].includes(me().role); }
  async function reload() {
    try { await Promise.all([CCStorage.refresh(EXAMS), CCStorage.refresh(RESULTS), CCStorage.refresh("students")]); } catch (_) {}
  }

  function header(title, subtitle, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Academics", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">${e(subtitle)}</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function examTable(rows, manage) {
    const list = examFilter ? rows.filter(r => r.status === examFilter || (examFilter === "Published" ? r.published : !r.published)) : rows;
    if (!list.length) return CC.emptyState("No exams found", "Scheduled examinations will appear here.", "📝");
    return `<div class="table-wrap"><table><thead><tr><th>Exam</th><th>Subject</th><th>Date</th><th>Time</th><th>Max Marks</th><th>Status</th>${manage ? "<th>Actions</th>" : ""}</tr></thead><tbody>
      ${list.map(x => `<tr>
        <td><strong>${e(x.title)}</strong><div class="muted small">${e(x.examType || "-")} · ${e(x.department || "-")}</div></td>
        <td>${e(x.subject || "-")}</td>
        <td>${e(CC.formatDate(x.examDate))}</td>
        <td>${e(x.startTime || "-")} – ${e(x.endTime || "-")}</td>
        <td>${e(x.maxMarks || 100)}</td>
        <td>${x.published ? CC.badge("Published", "success") : CC.badge(x.status || "Scheduled", "info")}</td>
        ${manage ? `<td>
          <button class="btn btn-sm btn-outline" data-results="${e(x.id)}">Results</button>
          <button class="btn btn-sm btn-outline" data-publish="${e(x.id)}">${x.published ? "Unpublish" : "Publish"}</button>
        </td>` : ""}
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function resultTable(rows, canGrade) {
    if (!rows.length) return CC.emptyState("No results available", "Results will appear once published.", "🏆");
    return `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Exam</th><th>Marks</th><th>Grade</th><th>Remarks</th>${canGrade ? "<th>Action</th>" : ""}</tr></thead><tbody>
      ${rows.map(r => `<tr>
        <td><strong>${e(r.studentName || r.studentId)}</strong><div class="muted small">${e(r.studentId)}</div></td>
        <td>${e(r.examTitle || r.examId)}</td>
        <td>${e(r.marks)} / ${e(r.maxMarks || 100)}</td>
        <td>${CC.badge(r.grade || "-", r.grade === "F" ? "danger" : "success")}</td>
        <td>${e(r.remarks || "-")}</td>
        ${canGrade ? `<td><button class="btn btn-sm btn-outline" data-toggle-result="${e(r.id)}">${r.published ? "Unpublish" : "Publish"}</button></td>` : ""}
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function render(kind) {
    const manage = canManage();
    const title = kind === "admin" ? "Exams & Results" : kind === "student" ? "Exams & Results" : "Exams & Results";
    const actions = manage ? `<button class="btn btn-primary" id="ex-add">+ Create Exam</button>` : "";
    const results = CCStorage.getAll(RESULTS);
    const exams = CCStorage.getAll(EXAMS);
    const filters = `<div class="filters">
      <select id="ex-status"><option value="">All exams</option><option ${examFilter === "Published" ? "selected" : ""}>Published</option><option ${examFilter === "Scheduled" ? "selected" : ""}>Scheduled</option></select>
      <button class="btn btn-outline" id="ex-apply">Apply</button>
    </div>`;
    CC.setContent(`${header(title, "Manage examination schedules, record marks and view grade cards.", actions)}
      <div class="card">${filters}${examTable(exams, manage)}</div>
      <div style="height:16px"></div>
      <div class="card"><div class="card-header"><h3>Results</h3><button class="btn btn-outline btn-sm" id="ex-grade-card">View Grade Card</button></div>${resultTable(results, manage)}</div>`);

    const apply = CC.byId("ex-apply");
    if (apply) apply.onclick = () => { examFilter = CC.byId("ex-status").value; render(kind); };
    const add = CC.byId("ex-add");
    if (add) add.onclick = () => examForm(() => render(kind));
    const grade = CC.byId("ex-grade-card");
    if (grade) grade.onclick = () => kind === "student" ? gradeCard(uid(me())) : chooseStudent();
    CC.qsa("[data-results]").forEach(b => b.onclick = () => resultsForm(CCStorage.getById(EXAMS, b.dataset.results), () => render(kind)));
    CC.qsa("[data-publish]").forEach(b => b.onclick = async () => {
      const x = CCStorage.getById(EXAMS, b.dataset.publish);
      if (!x) return;
      try {
        await CCApi.put(`/api/collections/${EXAMS}/${encodeURIComponent(x.id)}`, { published: x.published ? 0 : 1 });
        await reload(); CC.toast(x.published ? "Exam unpublished" : "Exam published", "success"); render(kind);
      } catch (err) { CC.toast(err.message, "error"); }
    });
    CC.qsa("[data-toggle-result]").forEach(b => b.onclick = async () => {
      const r = CCStorage.getById(RESULTS, b.dataset.toggleResult);
      if (!r) return;
      try {
        await CCApi.post(`/api/results/${encodeURIComponent(r.id)}/publish`, { published: r.published ? false : true });
        await reload(); CC.toast("Result updated", "success"); render(kind);
      } catch (err) { CC.toast(err.message, "error"); }
    });
  }

  function examForm(done) {
    CC.openModal({
      title: "Create Examination",
      bodyHtml: `<form id="ex-form" class="form"><div class="form-grid">
        <div class="form-group" style="grid-column:1/-1"><label>Title *</label><input name="title" required></div>
        <div class="form-group"><label>Type</label><select name="examType">${["Midterm","Final","Quiz","Practical","Assignment"].map(t => `<option>${t}</option>`).join("")}</select></div>
        <div class="form-group"><label>Subject *</label><input name="subject" required></div>
        <div class="form-group"><label>Department</label><input name="department"></div>
        <div class="form-group"><label>Course</label><input name="course"></div>
        <div class="form-group"><label>Semester</label><input name="semester" type="number"></div>
        <div class="form-group"><label>Section</label><input name="section" value="A"></div>
        <div class="form-group"><label>Date *</label><input name="examDate" type="date" value="${CC.todayISO()}" required></div>
        <div class="form-group"><label>Start Time</label><input name="startTime" placeholder="10:00"></div>
        <div class="form-group"><label>End Time</label><input name="endTime" placeholder="12:00"></div>
        <div class="form-group"><label>Max Marks</label><input name="maxMarks" type="number" value="100"></div>
        <div class="form-group"><label>Publish now</label><select name="published"><option value="0">No</option><option value="1">Yes</option></select></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="ex-cancel">Cancel</button><button class="btn btn-primary" id="ex-save">Create Exam</button>`,
      onMount: (close) => {
        CC.byId("ex-cancel").onclick = close;
        CC.byId("ex-save").onclick = async () => {
          const f = CC.byId("ex-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          data.semester = data.semester ? Number(data.semester) : null;
          data.maxMarks = Number(data.maxMarks || 100);
          data.published = data.published === "1" ? 1 : 0;
          try {
            await CCApi.post(`/api/collections/${EXAMS}`, { ...data, id: CC.nextId(EXAMS, "EXM") });
            await reload(); close(); CC.toast("Exam created", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  function resultsForm(exam, done) {
    if (!exam) return;
    let students = CCStorage.getAll("students").filter(s => s && s.id);
    if (exam.department) students = students.filter(s => !s.department || s.department === exam.department);
    if (exam.course) students = students.filter(s => !s.course || s.course === exam.course);
    if (exam.semester) students = students.filter(s => !s.semester || Number(s.semester) === Number(exam.semester));
    if (!students.length) students = CCStorage.getAll("students").filter(s => s && s.id);
    const rows = students.map(s => `<tr>
      <td>${e(s.name || s.id)} <span class="muted small">${e(s.id)}</span></td>
      <td><input type="number" min="0" max="${e(exam.maxMarks || 100)}" data-marks="${e(s.id)}" value=""></td>
      <td><input data-remark="${e(s.id)}" placeholder="Optional remark"></td>
    </tr>`).join("");
    CC.openModal({
      title: `Enter Results — ${exam.title}`,
      bodyHtml: `<p class="muted">Enter marks out of ${e(exam.maxMarks || 100)}. Leave blank to skip a student.</p>
        <div class="table-wrap" style="max-height:340px;overflow:auto"><table><thead><tr><th>Student</th><th>Marks</th><th>Remarks</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="form-group" style="margin-top:12px"><label>Publish results immediately</label><select id="ex-publish"><option value="0">No</option><option value="1">Yes</option></select></div>`,
      footerHtml: `<button class="btn btn-outline" id="res-cancel">Cancel</button><button class="btn btn-primary" id="res-save">Save Results</button>`,
      onMount: (close) => {
        CC.byId("res-cancel").onclick = close;
        CC.byId("res-save").onclick = async () => {
          const results = [];
          CC.qsa("[data-marks]").forEach(input => {
            const sid = input.dataset.marks;
            const val = String(input.value || "").trim();
            if (!val) return;
            const remark = CC.qs(`[data-remark="${sid}"]`);
            results.push({ studentId: sid, marks: Number(val), remarks: remark ? remark.value : "" });
          });
          if (!results.length) { CC.toast("Enter at least one mark", "warning"); return; }
          try {
            await CCApi.post(`/api/exams/${encodeURIComponent(exam.id)}/results`, { results, publish: CC.byId("ex-publish").value === "1" });
            await reload(); close(); CC.toast("Results saved", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  function chooseStudent() {
    const students = CCStorage.getAll("students").filter(s => s && s.id);
    if (!students.length) { CC.toast("No students available", "warning"); return; }
    CC.openModal({
      title: "Select Student",
      bodyHtml: `<form id="gc-student-form" class="form"><div class="form-group"><label>Student *</label>
        <select name="studentId">${students.map(s => `<option value="${e(s.id)}">${e(s.name || s.id)} (${e(s.id)})</option>`).join("")}</select></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="gcs-cancel">Cancel</button><button class="btn btn-primary" id="gcs-view">View Grade Card</button>`,
      onMount: (close) => {
        CC.byId("gcs-cancel").onclick = close;
        CC.byId("gcs-view").onclick = () => {
          const f = CC.byId("gc-student-form");
          if (!f.reportValidity()) return;
          const studentId = new FormData(f).get("studentId");
          close(); gradeCard(studentId);
        };
      }
    });
  }

  async function gradeCard(studentId) {
    if (!studentId) { CC.toast("Student identity unavailable", "warning"); return; }
    try {
      const card = await CCApi.get(`/api/results/grade-card/${encodeURIComponent(studentId)}`);
      const s = card.student;
      CC.openModal({
        title: "Grade Card",
        bodyHtml: `<div id="grade-card-print" style="padding:6px">
          <div class="profile-hero"><div class="profile-identity"><div class="brand-mark avatar-xl">${e(CC.initials(s.name))}</div>
            <div><h3>${e(s.name)}</h3><div class="muted">${e(s.id)} · ${e(s.department || "-")} · ${e(s.course || "-")} · Sem ${e(s.semester || "-")}</div></div></div></div>
          <div class="profile-stats" style="margin:14px 0">
            <div class="card"><div class="muted small">Obtained</div><strong>${card.summary.obtained}</strong></div>
            <div class="card"><div class="muted small">Maximum</div><strong>${card.summary.maximum}</strong></div>
            <div class="card"><div class="muted small">Percentage</div><strong>${card.summary.percentage}%</strong></div>
            <div class="card"><div class="muted small">Overall Grade</div><strong>${e(card.summary.grade)}</strong></div>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Exam</th><th>Subject</th><th>Date</th><th>Marks</th><th>Grade</th></tr></thead><tbody>
            ${card.results.length ? card.results.map(r => `<tr><td>${e(r.examTitle)}</td><td>${e(r.subject || "-")}</td><td>${e(CC.formatDate(r.examDate))}</td><td>${e(r.marks)} / ${e(r.maxMarks || 100)}</td><td>${CC.badge(r.grade, "success")}</td></tr>`).join("") : `<tr><td colspan="5">No published results yet.</td></tr>`}
          </tbody></table></div>
        </div>`,
        footerHtml: `<button class="btn btn-outline" id="gc-close">Close</button><button class="btn btn-primary" id="gc-print">Print</button>`,
        onMount: (close) => {
          CC.byId("gc-close").onclick = close;
          CC.byId("gc-print").onclick = () => window.print();
        }
      });
    } catch (err) { CC.toast(err.message, "error"); }
  }

  window.CCExams = { renderAdmin: () => render("admin"), renderStaff: () => render("staff"), renderStudent: () => render("student") };
})();
