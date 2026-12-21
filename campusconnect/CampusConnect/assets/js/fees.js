(function () {
  const COLLECTION = "fee_records";

  function me() { return CCAuth.currentUser() || {}; }
  function uid(user) { return String((user && (user.ref_id || user.username)) || ""); }
  function e(v) { return CC.escapeHtml(v); }
  function money(v) { return "₹" + Number(v || 0).toLocaleString("en-IN"); }
  async function reload() { try { await Promise.all([CCStorage.refresh(COLLECTION), CCStorage.refresh("students")]); } catch (_) {} }

  function statusBadge(status) {
    const map = { Paid: "success", Partial: "warning", Pending: "info", Overdue: "danger" };
    return CC.badge(status || "Pending", map[status] || "muted");
  }

  function header(title, subtitle, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Finance", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">${e(subtitle)}</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function studentOptions(selected) {
    const opts = CCStorage.getAll("students").filter(s => s && s.id)
      .map(s => `<option value="${e(s.id)}" ${selected === s.id ? "selected" : ""}>${e(s.name || s.id)} (${e(s.id)})</option>`).join("");
    return `<option value="">Select student</option>${opts}`;
  }

  function tableHtml(rows, canPay) {
    if (!rows.length) return CC.emptyState("No fee records", "Fee records will appear here.", "💰");
    return `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Student</th><th>Fee Type</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Due Date</th><th>Status</th><th>Receipt</th>${canPay ? "<th>Action</th>" : ""}</tr></thead><tbody>
      ${rows.map(r => {
        const balance = Math.max(Number(r.amount || 0) - Number(r.paidAmount || 0), 0);
        return `<tr>
          <td>${e(r.id)}</td>
          <td><strong>${e(r.studentName || r.studentId)}</strong><div class="muted small">${e(r.studentId)}</div></td>
          <td>${e(r.feeType || "-")}</td>
          <td>${money(r.amount)}</td>
          <td>${money(r.paidAmount)}</td>
          <td>${money(balance)}</td>
          <td>${e(CC.formatDate(r.dueDate))}</td>
          <td>${statusBadge(r.status)}</td>
          <td>${e(r.receiptNo || "-")}</td>
          ${canPay ? `<td>${balance > 0 ? `<button class="btn btn-sm btn-primary" data-pay="${e(r.id)}">Record Payment</button>` : `<span class="muted small">Cleared</span>`}</td>` : ""}
        </tr>`;
      }).join("")}
    </tbody></table></div>`;
  }

  function bindPay(done) {
    CC.qsa("[data-pay]").forEach(b => b.onclick = () => payForm(CCStorage.getById(COLLECTION, b.dataset.pay), done));
  }

  function renderAdmin() {
    const rows = CCStorage.getAll(COLLECTION);
    const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);
    const paid = rows.reduce((s, r) => s + Number(r.paidAmount || 0), 0);
    CC.setContent(`${header("Fee Management", "Create fee records, track payments and balances.", `<button class="btn btn-primary" id="fee-add">+ Create Fee Record</button>`)}
      <div class="stats-grid" style="margin-bottom:16px">
        <div class="card"><div class="muted small">Total Records</div><h3>${rows.length}</h3></div>
        <div class="card"><div class="muted small">Total Billed</div><h3>${money(total)}</h3></div>
        <div class="card"><div class="muted small">Collected</div><h3>${money(paid)}</h3></div>
        <div class="card"><div class="muted small">Outstanding</div><h3>${money(Math.max(total - paid, 0))}</h3></div>
      </div>
      <div class="card">${tableHtml(rows, true)}</div>`);
    CC.byId("fee-add").onclick = () => createForm(() => renderAdmin());
    bindPay(() => renderAdmin());
  }

  async function renderStudent() {
    const id = uid(me());
    CC.setContent(`${header("My Fees", "View your fee records and payment history.", "")}${CC.loadingState("Loading fee summary...")}`);
    try {
      const data = await CCApi.get(`/api/fees/summary/${encodeURIComponent(id)}`);
      CCStorage.set(COLLECTION, data.records || []);
      CC.setContent(`${header("My Fees", "View your fee records and payment history.", "")}
        <div class="stats-grid" style="margin-bottom:16px">
          <div class="card"><div class="muted small">Total Billed</div><h3>${money(data.summary.total)}</h3></div>
          <div class="card"><div class="muted small">Paid</div><h3>${money(data.summary.paid)}</h3></div>
          <div class="card"><div class="muted small">Balance</div><h3>${money(data.summary.balance)}</h3></div>
          <div class="card"><div class="muted small">Records</div><h3>${data.records.length}</h3></div>
        </div>
        <div class="card">${tableHtml(data.records || [], true)}</div>`);
      bindPay(() => renderStudent());
    } catch (err) {
      CC.setContent(`${header("My Fees", "View your fee records and payment history.", "")}<div class="card"><p class="muted">${e(err.message)}</p></div>`);
    }
  }

  function createForm(done) {
    CC.openModal({
      title: "Create Fee Record",
      bodyHtml: `<form id="fee-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Student *</label><select name="studentId" required>${studentOptions()}</select></div>
        <div class="form-group"><label>Fee Type *</label><select name="feeType">${["Semester Fee","Hostel Fee","Library Fee","Exam Fee","Transport Fee","Other"].map(t => `<option>${t}</option>`).join("")}</select></div>
        <div class="form-group"><label>Amount *</label><input name="amount" type="number" min="1" required></div>
        <div class="form-group"><label>Due Date *</label><input name="dueDate" type="date" value="${CC.todayISO()}" required></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="fee-cancel">Cancel</button><button class="btn btn-primary" id="fee-save">Create Record</button>`,
      onMount: (close) => {
        CC.byId("fee-cancel").onclick = close;
        CC.byId("fee-save").onclick = async () => {
          const f = CC.byId("fee-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          data.amount = Number(data.amount);
          try {
            await CCApi.post(`/api/collections/${COLLECTION}`, { ...data, id: CC.nextId(COLLECTION, "FEE") });
            await reload(); close(); CC.toast("Fee record created", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  function payForm(row, done) {
    if (!row) return;
    const remaining = Math.max(Number(row.amount || 0) - Number(row.paidAmount || 0), 0);
    CC.openModal({
      title: `Record Payment — ${row.studentName || row.studentId}`,
      bodyHtml: `<p class="muted">Outstanding: <strong>${money(remaining)}</strong></p>
        <form id="pay-form" class="form"><div class="form-grid">
          <div class="form-group"><label>Amount *</label><input name="amount" type="number" min="1" max="${remaining}" value="${remaining}" required></div>
          <div class="form-group"><label>Payment Mode</label><select name="paymentMode">${["Online","Cash","Card","Bank Transfer","Cheque"].map(t => `<option>${t}</option>`).join("")}</select></div>
          <div class="form-group" style="grid-column:1/-1"><label>Transaction Reference</label><input name="transactionRef" placeholder="Optional"></div>
        </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="pay-cancel">Cancel</button><button class="btn btn-primary" id="pay-save">Save Payment</button>`,
      onMount: (close) => {
        CC.byId("pay-cancel").onclick = close;
        CC.byId("pay-save").onclick = async () => {
          const f = CC.byId("pay-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          data.amount = Number(data.amount);
          try {
            await CCApi.post(`/api/fees/${encodeURIComponent(row.id)}/pay`, data);
            await reload(); close(); CC.toast("Payment recorded", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  window.CCFees = { renderAdmin, renderStudent };
})();
