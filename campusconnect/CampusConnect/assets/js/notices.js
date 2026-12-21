(function () {
  function noticeForm(n, onSave) {
    CC.openModal({
      title: n ? "Edit Notice" : "Create Notice",
      bodyHtml: `<form id="notice-form" class="form"><div class="form-grid">
        <div class="form-group" style="grid-column:1/-1"><label>Title *</label><input name="title" value="${CC.escapeHtml(n?.title||"")}" required></div>
        <div class="form-group"><label>Category *</label><select name="category" required>${["Academic","Examination","Placement","General"].map(c=>`<option ${n?.category===c?"selected":""}>${c}</option>`).join("")}</select></div>
        <div class="form-group"><label>Important</label><select name="important"><option value="false" ${!n?.important?"selected":""}>No</option><option value="true" ${n?.important?"selected":""}>Yes</option></select></div>
        <div class="form-group" style="grid-column:1/-1"><label>Content *</label><textarea name="content" required>${CC.escapeHtml(n?.content||"")}</textarea></div>
      </div><div id="notice-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="n-cancel">Cancel</button><button class="btn btn-primary" id="n-save">Save</button>`,
      onMount: (close, root) => {
        root.querySelector("#n-cancel").onclick = close;
        root.querySelector("#n-save").onclick = () => {
          const fd = new FormData(root.querySelector("#notice-form"));
          const data = Object.fromEntries(fd.entries());
          if (!data.title || !data.content) { root.querySelector("#notice-err").textContent = "Title and content are required."; return; }
          data.important = data.important === "true";
          if (n) CCStorage.update("notices", n.id, data); else CCStorage.add("notices", { ...data, id: CC.uid("NTC"), publishedDate: CC.todayISO(), publishedBy: (CCAuth.currentUser()||{}).name || "Admin" });
          CC.toast(n ? "Notice updated." : "Notice published.", "success"); close(); onSave();
        };
      }
    });
  }

  function renderAdmin() {
    CC.setPageTitle("Notice Board Management");
    const state = { q: "", category: "" };
    function draw() {
      let notices = CCStorage.getAll("notices");
      if (state.q) { const q = state.q.toLowerCase(); notices = notices.filter(n => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)); }
      if (state.category) notices = notices.filter(n => n.category === state.category);
      CC.setContent(`
        <div class="page-header"><h2>Notice Board</h2><button class="btn btn-primary" id="add-notice">+ Create Notice</button></div>
        <div class="card section">
          <div class="toolbar">
            <input id="n-search" placeholder="Search notices" value="${CC.escapeHtml(state.q)}">
            <select id="n-cat"><option value="">All Categories</option>${["Academic","Examination","Placement","General"].map(c=>`<option ${state.category===c?"selected":""}>${c}</option>`).join("")}</select>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Important</th><th>Actions</th></tr></thead>
            <tbody>${notices.map(n=>`<tr><td>${CC.escapeHtml(n.title)}</td><td>${CC.escapeHtml(n.category)}</td><td>${CC.formatDate(n.publishedDate)}</td><td>${n.important?CC.badge("Important","warning"):"-"}</td>
              <td class="table-actions"><button class="btn btn-sm btn-light" data-view="${n.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${n.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${n.id}">Delete</button></td></tr>`).join("") || `<tr><td colspan="5">${CC.emptyState("No notices")}</td></tr>`}</tbody></table></div>
        </div>`);
      CC.byId("n-search").oninput = e => { state.q = e.target.value; draw(); };
      CC.byId("n-cat").onchange = e => { state.category = e.target.value; draw(); };
      CC.byId("add-notice").onclick = () => noticeForm(null, draw);
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewNotice(b.dataset.view));
      CC.qsa("[data-edit]").forEach(b=>b.onclick=()=>noticeForm(CCStorage.getById("notices", b.dataset.edit), draw));
      CC.qsa("[data-del]").forEach(b=>b.onclick=()=>deleteNotice(b.dataset.del, draw));
    }
    draw();
  }

  function renderReadOnly() {
    CC.setPageTitle("Notice Board");
    const state = { q: "", category: "" };
    function draw() {
      let notices = CCStorage.getAll("notices");
      if (state.q) { const q = state.q.toLowerCase(); notices = notices.filter(n => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)); }
      if (state.category) notices = notices.filter(n => n.category === state.category);
      CC.setContent(`<div class="page-header"><h2>College Notices</h2></div>
        <div class="card section"><div class="filters">
          <input id="n-search" placeholder="Search notices" value="${CC.escapeHtml(state.q)}">
          <select id="n-cat"><option value="">All Categories</option>${["Academic","Examination","Placement","General"].map(c=>`<option ${state.category===c?"selected":""}>${c}</option>`).join("")}</select>
        </div>
        <div class="list">${notices.map(n=>`<div class="list-item"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${CC.escapeHtml(n.title)}</strong>${n.important?CC.badge("Important","warning"):""}</div>
          <div class="tag">${CC.escapeHtml(n.category)} • ${CC.formatDate(n.publishedDate)} • ${CC.escapeHtml(n.publishedBy||"")}</div><p style="margin-top:6px">${CC.escapeHtml(n.content)}</p></div>`).join("") || CC.emptyState("No notices available")}</div></div>`);
      CC.byId("n-search").oninput = e => { state.q = e.target.value; draw(); };
      CC.byId("n-cat").onchange = e => { state.category = e.target.value; draw(); };
    }
    draw();
  }

  function viewNotice(id) {
    const n = CCStorage.getById("notices", id); if (!n) return;
    const body = `
      ${CC.profileHero({
        name: n.title, id: n.id,
        subtitle: `${CC.escapeHtml(n.category || 'Notice')} • Published ${CC.formatDate(n.publishedDate)}`,
        badgesHtml: `${CC.badge(n.category || 'General','info')} ${n.important ? CC.badge('Important','warning') : CC.badge('Standard','muted')}`,
        meta: [
          { label: 'Notice ID', value: n.id }, { label: 'Published By', value: n.publishedBy || '-' },
          { label: 'Published Date', value: CC.formatDate(n.publishedDate) }, { label: 'Category', value: n.category || '-' }
        ],
        iconText: 'NT'
      })}
      <div class="info-grid">
        <div class="info-card" style="grid-column:1/-1"><h4>📢 Notice Content</h4>
          <div class="kv-list" style="margin-bottom:10px">${CC.kv('Important', n.important ? 'Yes' : 'No')}${CC.kv('Audience', n.audience || 'All')}</div>
          <p style="white-space:pre-wrap; line-height:1.7">${CC.escapeHtml(n.content || '')}</p>
        </div>
      </div>`;
    CC.openModal({ title: n.title, bodyHtml: body });
  }

  async function deleteNotice(id, refresh) {
    const ok = await CC.confirmDialog("Delete this notice?"); if (!ok) return;
    CCStorage.remove("notices", id); CC.toast("Notice deleted.", "success"); refresh();
  }

  window.CCNotices = { renderAdmin, renderReadOnly };
})();
