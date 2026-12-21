(function () {
  const COLLECTION = "document_vault";

  function me() { return CCAuth.currentUser() || {}; }
  function e(v) { return CC.escapeHtml(v); }
  function all() { return CCStorage.getAll(COLLECTION); }
  async function reload() { try { await CCStorage.refresh(COLLECTION); } catch (_) {} }
  function canManage() { return ["admin", "hod"].includes(me().role); }

  function statusBadge(status) {
    const map = { Verified: "success", Pending: "warning", Rejected: "danger" };
    return CC.badge(status || "Pending", map[status] || "muted");
  }

  function header(title, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Records", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">Secure, role-scoped document storage with verification.</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function tableHtml(rows, manage) {
    if (!rows.length) return CC.emptyState("No documents yet", "Upload a file to get started.", "🗂️");
    return `<div class="table-wrap"><table><thead><tr><th>Title</th><th>Category</th><th>Owner</th><th>File</th><th>Uploaded</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${rows.map(d => `<tr>
        <td><strong>${e(d.title)}</strong><div class="muted small">${e(d.description || "-")}</div></td>
        <td>${e(d.category || "-")}</td>
        <td>${e(d.ownerName || d.ownerId)} <div class="muted small">${e(d.ownerRole || "-")}</div></td>
        <td>${e(d.originalName || d.filename || "-")}<div class="muted small">${d.size ? Math.ceil(d.size / 1024) + " KB" : "-"}</div></td>
        <td>${e(CC.formatDate(d.created_at))}</td>
        <td>${statusBadge(d.verificationStatus)}</td>
        <td>
          <a class="btn btn-sm btn-outline" href="${e(CCApi.withToken(`/api/documents/${encodeURIComponent(d.id)}/download`))}">Download</a>
          ${manage && d.verificationStatus !== "Verified" ? `<button class="btn btn-sm btn-primary" data-verify="${e(d.id)}">Verify</button>` : ""}
          <button class="btn btn-sm btn-danger" data-del-doc="${e(d.id)}">Delete</button>
        </td>
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  function render(manage) {
    const title = manage ? "Document Vault" : "My Document Vault";
    CC.setContent(`${header(title, `<button class="btn btn-primary" id="doc-upload">+ Upload Document</button>`)}
      <div class="card">${tableHtml(all(), manage)}</div>`);
    CC.byId("doc-upload").onclick = () => uploadForm(manage ? "admin" : "user", () => render(manage));
    CC.qsa("[data-verify]").forEach(b => b.onclick = () => verifyForm(CCStorage.getById(COLLECTION, b.dataset.verify), () => render(manage)));
    CC.qsa("[data-del-doc]").forEach(b => b.onclick = async () => {
      if (!await CC.confirmDialog("Delete this document?")) return;
      try {
        await CCApi.del(`/api/documents/${encodeURIComponent(b.dataset.delDoc)}`);
        await reload(); CC.toast("Document deleted", "success"); render(manage);
      } catch (err) { CC.toast(err.message, "error"); }
    });
  }

  function ownerOptions() {
    const seen = new Set();
    const people = [...CCStorage.getAll("students"), ...CCStorage.getAll("faculty"), ...CCStorage.getAll("teachers")];
    return people.filter(p => p && p.id && !seen.has(p.id) && (seen.add(p.id), true))
      .map(p => `<option value="${e(p.id)}" data-role="${p.role || (CCStorage.getAll("students").some(s => s.id === p.id) ? "student" : "teacher")}">${e(p.name || p.id)} (${e(p.id)})</option>`).join("");
  }

  function uploadForm(mode, done) {
    const manage = mode === "admin";
    const departments = CCStorage.getAll("departments").map(d => `<option>${e(d.name || d.id)}</option>`).join("");
    CC.openModal({
      title: "Upload Document",
      bodyHtml: `<form id="doc-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Title *</label><input name="title" required></div>
        <div class="form-group"><label>Category *</label><select name="category">${["Identity","Academic","Employment","Medical","Certificate","Handbook","Other"].map(c => `<option>${c}</option>`).join("")}</select></div>
        ${manage ? `<div class="form-group"><label>Owner *</label><select name="ownerId" id="doc-owner">${ownerOptions()}</select></div>
          <div class="form-group"><label>Owner Role</label><select name="ownerRole"><option>student</option><option>teacher</option><option>faculty</option><option>hod</option></select></div>` : ""}
        <div class="form-group"><label>Department</label><select name="department"><option value="">Auto</option>${departments}</select></div>
        <div class="form-group" style="grid-column:1/-1"><label>Description</label><textarea name="description" rows="2"></textarea></div>
        <div class="form-group" style="grid-column:1/-1"><label>File * (PDF, image, DOC or TXT)</label><input type="file" name="document" id="doc-file" required></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-outline" id="doc-cancel">Cancel</button><button class="btn btn-primary" id="doc-save">Upload</button>`,
      onMount: (close) => {
        CC.byId("doc-cancel").onclick = close;
        CC.byId("doc-save").onclick = async () => {
          const f = CC.byId("doc-form");
          if (!f.reportValidity()) return;
          const fd = new FormData(f);
          if (!manage) { fd.delete("ownerId"); fd.delete("ownerRole"); }
          try {
            await CCApi.upload("/api/documents", fd);
            await reload(); close(); CC.toast("Document uploaded", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  function verifyForm(row, done) {
    if (!row) return;
    CC.openModal({
      title: `Verify Document — ${row.title}`,
      bodyHtml: `<div class="kv-row"><div class="k">Owner</div><div class="v">${e(row.ownerName || row.ownerId)}</div></div>
        <div class="kv-row"><div class="k">File</div><div class="v">${e(row.originalName || row.filename)}</div></div>
        <div class="form-group" style="margin-top:12px"><label>Decision *</label><select id="doc-decision"><option>Verified</option><option>Rejected</option></select></div>
        <div class="form-group"><label>Note</label><textarea id="doc-note" rows="2"></textarea></div>`,
      footerHtml: `<button class="btn btn-outline" id="doc-vcancel">Cancel</button><button class="btn btn-primary" id="doc-vsave">Save Decision</button>`,
      onMount: (close) => {
        CC.byId("doc-vcancel").onclick = close;
        CC.byId("doc-vsave").onclick = async () => {
          try {
            await CCApi.post(`/api/documents/${encodeURIComponent(row.id)}/verify`, {
              status: CC.byId("doc-decision").value, note: CC.byId("doc-note").value
            });
            await reload(); close(); CC.toast("Verification saved", "success"); done();
          } catch (err) { CC.toast(err.message, "error"); }
        };
      }
    });
  }

  window.CCDocuments = { renderAdmin: () => render(true), renderUser: () => render(false) };
})();
