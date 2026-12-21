(function () {
  const COLLECTION = "messages";
  let tab = "inbox";

  function me() { return CCAuth.currentUser() || {}; }
  function uid(user) { return String((user && (user.ref_id || user.username)) || ""); }
  function e(v) { return CC.escapeHtml(v); }
  function all() { return CCStorage.getAll(COLLECTION); }
  async function reload() { try { await CCStorage.refresh(COLLECTION); } catch (_) {} }

  function header(actions) {
    CC.setPageTitle("Internal Messages");
    CC.setBreadcrumbs(["Communication", "Messages"]);
    return `<div class="page-header"><div><h2>Internal Messages</h2><p class="muted">Campus-wide, role, department and direct messaging.</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function personOptions() {
    const seen = new Set();
    const people = [...CCStorage.getAll("students"), ...CCStorage.getAll("faculty"), ...CCStorage.getAll("teachers")];
    return people.filter(p => p && p.id && !seen.has(p.id) && (seen.add(p.id), true))
      .map(p => `<option value="${e(p.id)}">${e(p.name || p.id)} (${e(p.id)})</option>`).join("");
  }

  function messageRows(rows) {
    if (!rows.length) return CC.emptyState(tab === "inbox" ? "Inbox is empty" : "No sent messages", "Use Compose to start a conversation.", "✉️");
    const identity = uid(me());
    return `<div class="table-wrap"><table><thead><tr><th>From</th><th>To</th><th>Subject</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map(m => `<tr>
        <td><strong>${e(m.senderName || m.senderId)}</strong><div class="muted small">${e(m.senderRole || "-")}</div></td>
        <td>${e(m.recipientName || m.recipientId || m.recipientRole || m.recipientDepartment || (m.scope === "all" ? "Everyone" : m.scope || "-"))}</td>
        <td>${e(m.subject || "(no subject)")}</td>
        <td>${e(CC.formatDateTime(m.created_at || m.date))}</td>
        <td>${m.senderId === identity ? CC.badge("Sent", "info") : (m.read ? CC.badge("Read", "muted") : CC.badge("Unread", "warning"))}</td>
        <td><button class="btn btn-sm btn-outline" data-open="${e(m.id)}">Open</button></td>
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function render() {
    const identity = uid(me());
    const rows = all();
    const inbox = rows.filter(m => m.senderId !== identity);
    const sent = rows.filter(m => m.senderId === identity);
    const shown = tab === "inbox" ? inbox : sent;
    const unread = inbox.filter(m => !m.read).length;
    CC.setContent(`${header(`<button class="btn btn-outline" id="msg-refresh">Refresh</button><button class="btn btn-primary" id="msg-compose">+ Compose</button>`)}
      <div class="toolbar">
        <button class="btn ${tab === "inbox" ? "btn-primary" : "btn-outline"}" data-tab="inbox">Inbox ${unread ? `(${unread})` : ""}</button>
        <button class="btn ${tab === "sent" ? "btn-primary" : "btn-outline"}" data-tab="sent">Sent (${sent.length})</button>
      </div>
      <div class="card">${messageRows(shown)}</div>`);

    CC.byId("msg-refresh").onclick = async () => { await reload(); render(); };
    CC.byId("msg-compose").onclick = () => compose(() => render());
    CC.qsa("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    CC.qsa("[data-open]").forEach(b => b.onclick = () => openMessage(CCStorage.getById(COLLECTION, b.dataset.open), () => render()));
  }

  async function openMessage(row, done) {
    if (!row) return;
    if (!row.read && row.senderId !== uid(me())) {
      try { await CCApi.post(`/api/messages/${encodeURIComponent(row.id)}/read`, {}); await reload(); } catch (_) {}
    }
    CC.openModal({
      title: row.subject || "Message",
      bodyHtml: `<div class="kv-row"><div class="k">From</div><div class="v">${e(row.senderName || row.senderId)} (${e(row.senderRole || "-")})</div></div>
        <div class="kv-row"><div class="k">Date</div><div class="v">${e(CC.formatDateTime(row.created_at))}</div></div>
        <div class="kv-row"><div class="k">Scope</div><div class="v">${e(row.scope || "user")}</div></div>
        <hr style="border:0;border-top:1px solid var(--border);margin:14px 0">
        <div style="white-space:pre-wrap;line-height:1.7">${e(row.body || "")}</div>`,
      footerHtml: `<button class="btn btn-outline" id="msg-close">Close</button>`,
      onMount: (close) => { CC.byId("msg-close").onclick = () => { close(); done(); }; }
    });
  }

  function compose(done) {
    const departments = CCStorage.getAll("departments").map(d => `<option>${e(d.name || d.id)}</option>`).join("");
    const roles = ["admin","hod","teacher","faculty","student"].map(r => `<option>${r}</option>`).join("");
    CC.openModal({
      title: "Compose Message",
      bodyHtml: `<form id="msg-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Audience *</label><select id="msg-scope" name="scope">
          <option value="user">Specific person</option><option value="role">Role</option><option value="department">Department</option><option value="all">Everyone</option>
        </select></div>
        <div class="form-group audience audience-user"><label>Recipient *</label><select name="recipientId">${personOptions()}</select></div>
        <div class="form-group audience audience-role" style="display:none"><label>Recipient Role *</label><select name="recipientRole">${roles}</select></div>
        <div class="form-group audience audience-department" style="display:none"><label>Department *</label><select name="recipientDepartment">${departments}</select></div>
        <div class="form-group" style="grid-column:1/-1"><label>Subject *</label><input name="subject" required></div>
        <div class="form-group" style="grid-column:1/-1"><label>Message *</label><textarea name="body" rows="5" required></textarea></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="msg-cancel">Cancel</button><button class="btn btn-primary" id="msg-send">Send Message</button>`,
      onMount: (close) => {
        const scope = CC.byId("msg-scope");
        const toggle = () => {
          CC.qsa(".audience").forEach(el => el.style.display = "none");
          const target = CC.qs(".audience-" + scope.value);
          if (target) target.style.display = "";
        };
        scope.onchange = toggle; toggle();
        CC.byId("msg-cancel").onclick = close;
        CC.byId("msg-send").onclick = async () => {
          const f = CC.byId("msg-form");
          if (!f.reportValidity()) return;
          const data = Object.fromEntries(new FormData(f).entries());
          if (data.scope === "user" && !data.recipientId) { CC.toast("Choose a recipient", "warning"); return; }
          try {
            await CCApi.post("/api/messages/send", data);
            await reload(); close(); CC.toast("Message sent", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  window.CCMessaging = { render };
})();
