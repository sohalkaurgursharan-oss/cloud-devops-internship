(function () {
  const COLLECTION = "leave_requests";
  let statusFilter = "";

  function me() { return CCAuth.currentUser() || {}; }
  function e(v) { return CC.escapeHtml(v); }
  function all() { return CCStorage.getAll(COLLECTION); }
  async function reload() { try { await CCStorage.refresh(COLLECTION); } catch (_) {} }
  function canReview() { return ["admin", "hod"].includes(me().role); }

  function statusBadge(status) {
    const map = { Pending: "warning", Approved: "success", Rejected: "danger" };
    return CC.badge(status || "Pending", map[status] || "muted");
  }

  function header(title, subtitle, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Operations", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">${e(subtitle)}</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function tableHtml(rows, review) {
    const list = statusFilter ? rows.filter(r => r.status === statusFilter) : rows;
    if (!list.length) return CC.emptyState("No leave requests", "Submit a request or change the filter.", "🏖️");
    return `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Applicant</th><th>Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th>${review ? "<th>Review</th>" : ""}</tr></thead><tbody>
      ${list.map(r => `<tr>
        <td>${e(r.id)}</td>
        <td><strong>${e(r.applicantName || r.applicantId)}</strong><div class="muted small">${e(r.applicantRole || "-")} · ${e(r.department || "-")}</div></td>
        <td>${e(r.leaveType || "-")}</td>
        <td>${e(CC.formatDate(r.fromDate))}</td>
        <td>${e(CC.formatDate(r.toDate))}</td>
        <td>${e(r.reason || "-")}</td>
        <td>${statusBadge(r.status)}</td>
        ${review ? `<td>${r.status === "Pending" ? `<button class="btn btn-sm btn-primary" data-review="${e(r.id)}">Review</button>` : `<span class="muted small">${e(r.reviewedBy || "-")}</span>`}</td>` : ""}
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function render(mode) {
    const review = canReview() && ["admin", "hod"].includes(mode);
    const title = review ? "Leave Approvals" : "Leave Requests";
    CC.setContent(`${header(title, "Submit leave requests and track approval status.", `<button class="btn btn-primary" id="lv-add">+ New Request</button>`)}
      <div class="card"><div class="filters">
        <select id="lv-status"><option value="">All statuses</option>${["Pending","Approved","Rejected"].map(s => `<option ${statusFilter === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        <button class="btn btn-outline" id="lv-apply">Apply</button>
      </div>${tableHtml(all(), review)}</div>`);

    CC.byId("lv-apply").onclick = () => { statusFilter = CC.byId("lv-status").value; render(mode); };
    CC.byId("lv-add").onclick = () => form(() => render(mode));
    CC.qsa("[data-review]").forEach(b => b.onclick = () => reviewForm(CCStorage.getById(COLLECTION, b.dataset.review), () => render(mode)));
  }

  function form(done) {
    CC.openModal({
      title: "New Leave Request",
      bodyHtml: `<form id="lv-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Leave Type *</label><select name="leaveType">${["Medical","Casual Leave","Earned Leave","Study Leave","Maternity/Paternity","Other"].map(t => `<option>${t}</option>`).join("")}</select></div>
        <div class="form-group"><label>Department</label><input name="department" value="${e(me().department || "")}"></div>
        <div class="form-group"><label>From Date *</label><input type="date" name="fromDate" value="${CC.todayISO()}" required></div>
        <div class="form-group"><label>To Date *</label><input type="date" name="toDate" value="${CC.todayISO()}" required></div>
        <div class="form-group" style="grid-column:1/-1"><label>Reason *</label><textarea name="reason" rows="3" required></textarea></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="lv-cancel">Cancel</button><button class="btn btn-primary" id="lv-save">Submit Request</button>`,
      onMount: (close) => {
        CC.byId("lv-cancel").onclick = close;
        CC.byId("lv-save").onclick = async () => {
          const f = CC.byId("lv-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          if (data.toDate < data.fromDate) { CC.toast("To date must be after from date", "warning"); return; }
          try {
            await CCApi.post(`/api/collections/${COLLECTION}`, { ...data, id: CC.nextId(COLLECTION, "LV") });
            await reload(); close(); CC.toast("Leave request submitted", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  function reviewForm(row, done) {
    if (!row) return;
    CC.openModal({
      title: `Review Leave — ${row.applicantName || row.applicantId}`,
      bodyHtml: `<div class="kv-row"><div class="k">Type</div><div class="v">${e(row.leaveType)}</div></div>
        <div class="kv-row"><div class="k">Period</div><div class="v">${e(CC.formatDate(row.fromDate))} – ${e(CC.formatDate(row.toDate))}</div></div>
        <div class="kv-row"><div class="k">Reason</div><div class="v">${e(row.reason || "-")}</div></div>
        <div class="form-group" style="margin-top:12px"><label>Decision *</label><select id="lv-decision"><option>Approved</option><option>Rejected</option></select></div>
        <div class="form-group"><label>Note</label><textarea id="lv-note" rows="3"></textarea></div>`,
      footerHtml: `<button class="btn btn-outline" id="rv-cancel">Cancel</button><button class="btn btn-primary" id="rv-save">Save Decision</button>`,
      onMount: (close) => {
        CC.byId("rv-cancel").onclick = close;
        CC.byId("rv-save").onclick = async () => {
          try {
            await CCApi.post(`/api/leave/${encodeURIComponent(row.id)}/review`, {
              status: CC.byId("lv-decision").value, reviewNote: CC.byId("lv-note").value
            });
            await reload(); close(); CC.toast("Leave reviewed", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  window.CCLeave = {
    renderAdmin: () => render("admin"),
    renderHod: () => render("hod"),
    renderStaff: () => render("staff"),
    renderStudent: () => render("student")
  };
})();
