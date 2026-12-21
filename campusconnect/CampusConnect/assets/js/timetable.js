(function () {
  const COLLECTION = "timetable_slots";
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let dayFilter = "";

  function me() { return CCAuth.currentUser() || {}; }
  function uid(user) { return String((user && (user.ref_id || user.username)) || ""); }
  function e(v) { return CC.escapeHtml(v); }
  function all() { return CCStorage.getAll(COLLECTION); }
  async function reload() { try { await CCStorage.refresh(COLLECTION); } catch (_) {} }
  function canManage() { return ["admin", "hod", "teacher"].includes(me().role); }

  function pageHeader(title, subtitle, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Academics", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">${e(subtitle)}</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function teacherOptions(selected) {
    const people = [...CCStorage.getAll("teachers"), ...CCStorage.getAll("faculty")];
    const seen = new Set();
    const opts = people.filter(p => p && p.id && !seen.has(p.id) && (seen.add(p.id), true))
      .map(p => `<option value="${e(p.id)}" ${String(selected) === String(p.id) ? "selected" : ""}>${e(p.name || p.id)} (${e(p.id)})</option>`).join("");
    return `<option value="">Select teacher</option>${opts}`;
  }

  function tableHtml(rows, manage) {
    const list = dayFilter ? rows.filter(r => r.day === dayFilter) : rows;
    const ordered = [...list].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || String(a.startTime || "").localeCompare(String(b.startTime || "")));
    if (!ordered.length) return CC.emptyState("No classes scheduled", "Try another day or add a timetable slot.", "🕒");
    return `<div class="table-wrap"><table><thead><tr><th>Day</th><th>Time</th><th>Subject</th><th>Teacher</th><th>Department</th><th>Semester</th><th>Room</th>${manage ? "<th>Actions</th>" : ""}</tr></thead><tbody>
      ${ordered.map(r => `<tr>
        <td>${CC.badge(r.day || "-", "info")}</td>
        <td>${e(r.startTime || "-")} – ${e(r.endTime || "-")}</td>
        <td><strong>${e(r.subject || "-")}</strong></td>
        <td>${e(r.teacherName || r.teacherId || "-")}</td>
        <td>${e(r.department || "-")}</td>
        <td>${e(r.semester || "-")}</td>
        <td>${e(r.room || "-")}</td>
        ${manage ? `<td><button class="btn btn-sm btn-outline" data-edit="${e(r.id)}">Edit</button> <button class="btn btn-sm btn-danger" data-del="${e(r.id)}">Delete</button></td>` : ""}
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function filtersHtml() {
    return `<div class="filters">
      <select id="tt-day"><option value="">All days</option>${DAYS.map(d => `<option ${dayFilter === d ? "selected" : ""}>${d}</option>`).join("")}</select>
      <button class="btn btn-outline" id="tt-apply">Apply</button>
      <button class="btn btn-outline" id="tt-clear">Clear</button>
    </div>`;
  }

  function bindTable(rerender) {
    const apply = CC.byId("tt-apply");
    if (apply) apply.onclick = () => { dayFilter = CC.byId("tt-day").value; rerender(); };
    const clear = CC.byId("tt-clear");
    if (clear) clear.onclick = () => { dayFilter = ""; rerender(); };
    CC.qsa("[data-edit]").forEach(btn => btn.onclick = () => form(CCStorage.getById(COLLECTION, btn.dataset.edit), rerender));
    CC.qsa("[data-del]").forEach(btn => btn.onclick = async () => {
      if (!await CC.confirmDialog("Delete this timetable slot?")) return;
      try { await CCApi.del(`/api/collections/${COLLECTION}/${encodeURIComponent(btn.dataset.del)}`); await reload(); CC.toast("Slot deleted", "success"); rerender(); }
      catch (err) { CC.toast(err.message, "error"); }
    });
  }

  function render(kind) {
    const manage = canManage();
    const titles = { admin: "Timetable Management", staff: "Class Schedule", student: "My Timetable" };
    const title = titles[kind] || "Timetable";
    const actions = manage ? `<button class="btn btn-primary" id="tt-add">+ Add Slot</button>` : "";
    CC.setContent(`${pageHeader(title, "Weekly class schedule by day, subject, teacher and room.", actions)}
      <div class="card">${filtersHtml()}${tableHtml(all(), manage)}</div>`);
    bindTable(() => render(kind));
    const add = CC.byId("tt-add");
    if (add) add.onclick = () => form(null, () => render(kind));
  }

  function form(row, done) {
    const profile = me();
    const isEdit = !!(row && row.id);
    CC.openModal({
      title: isEdit ? "Edit Timetable Slot" : "Add Timetable Slot",
      bodyHtml: `<form id="tt-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Day *</label><select name="day" required>${DAYS.map(d => `<option ${row?.day === d ? "selected" : ""}>${d}</option>`).join("")}</select></div>
        <div class="form-group"><label>Semester</label><input name="semester" type="number" value="${e(row?.semester || "")}"></div>
        <div class="form-group"><label>Start Time *</label><input name="startTime" value="${e(row?.startTime || "09:00")}" required></div>
        <div class="form-group"><label>End Time *</label><input name="endTime" value="${e(row?.endTime || "10:30")}" required></div>
        <div class="form-group" style="grid-column:1/-1"><label>Subject *</label><input name="subject" value="${e(row?.subject || "")}" required></div>
        <div class="form-group"><label>Teacher</label><select name="teacherId">${teacherOptions(row?.teacherId)}</select></div>
        <div class="form-group"><label>Teacher Name</label><input name="teacherName" value="${e(row?.teacherName || profile.name || "")}"></div>
        <div class="form-group"><label>Department</label><input name="department" value="${e(row?.department || "")}"></div>
        <div class="form-group"><label>Course</label><input name="course" value="${e(row?.course || "")}"></div>
        <div class="form-group"><label>Section</label><input name="section" value="${e(row?.section || "A")}"></div>
        <div class="form-group"><label>Room</label><input name="room" value="${e(row?.room || "")}"></div>
        <div class="form-group"><label>Academic Year</label><input name="academicYear" value="${e(row?.academicYear || "2024-2025")}"></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="tt-cancel">Cancel</button><button class="btn btn-primary" id="tt-save">Save Slot</button>`,
      onMount: (close) => {
        CC.byId("tt-cancel").onclick = close;
        CC.byId("tt-save").onclick = async () => {
          const f = CC.byId("tt-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          data.semester = data.semester ? Number(data.semester) : null;
          try {
            if (isEdit) await CCApi.put(`/api/collections/${COLLECTION}/${encodeURIComponent(row.id)}`, data);
            else await CCApi.post(`/api/collections/${COLLECTION}`, { ...data, id: CC.nextId(COLLECTION, "TS") });
            await reload(); close(); CC.toast("Timetable saved", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  window.CCTimetable = { renderAdmin: () => render("admin"), renderStaff: () => render("staff"), renderStudent: () => render("student") };
})();
