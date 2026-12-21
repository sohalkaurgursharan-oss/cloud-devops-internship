(function () {
  const STATUSES = ["Applied","Under Review","Shortlisted","Interview Scheduled","Selected","Rejected"];

  async function refreshApps() {
    if (CCStorage.refresh) await CCStorage.refresh('applications');
  }

  function renderAdmin() {
    CC.setPageTitle("Placement & Internship Management");
    const state = { q: "", type: "" };
    async function draw() {
      await refreshApps();
      let opps = CCStorage.getAll("internships");
      if (state.q) {
        const q = state.q.toLowerCase();
        opps = opps.filter(o => [o.company,o.title,o.location].some(v=>String(v).toLowerCase().includes(q)));
      }
      if (state.type) opps = opps.filter(o => o.type === state.type);
      const apps = CCStorage.getAll("applications");
      const selected = apps.filter(a=>a.status==="Selected").length;
      CC.setContent(`
        <div class="page-header"><h2>Placements & Internships</h2><div class="quick-actions"><button class="btn btn-primary" id="add-opp">+ Add Opportunity</button><button class="btn btn-outline" id="refresh-apps">Refresh</button></div></div>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-icon">💼</div><div class="stat-info"><h3>${CCStorage.getAll("internships").length}</h3><p>Total Opportunities</p></div></div>
          <div class="stat-card"><div class="stat-icon">📝</div><div class="stat-info"><h3>${apps.length}</h3><p>Applications</p></div></div>
          <div class="stat-card"><div class="stat-icon">✅</div><div class="stat-info"><h3>${selected}</h3><p>Selected</p></div></div>
        </div>
        <div class="card section">
          <div class="toolbar">
            <input id="opp-search" placeholder="Search company, title, location" value="${CC.escapeHtml(state.q)}">
            <select id="opp-type"><option value="">All Types</option><option ${state.type==="Internship"?"selected":""}>Internship</option><option ${state.type==="Job"?"selected":""}>Job</option></select>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Type</th><th>Company</th><th>Title</th><th>Deadline</th><th>Actions</th></tr></thead>
            <tbody>${opps.map(o=>`<tr><td>${CC.badge(o.type, o.type==="Job"?"info":"muted")}</td><td>${CC.escapeHtml(o.company)}</td><td>${CC.escapeHtml(o.title)}</td><td>${CC.formatDate(o.deadline)}</td>
              <td class="table-actions">
                <button class="btn btn-sm btn-light" data-view="${o.id}">View</button>
                <button class="btn btn-sm btn-outline" data-edit="${o.id}">Edit</button>
                <button class="btn btn-sm btn-danger" data-del="${o.id}">Delete</button>
              </td></tr>`).join("") || `<tr><td colspan="5">${CC.emptyState("No opportunities")}</td></tr>`}</tbody></table></div>
        </div>
        <div class="card"><div class="card-header"><div class="card-title">Applications (Real-time status updates)</div></div>
          <div class="table-wrap"><table><thead><tr><th>Student</th><th>Opportunity</th><th>Applied</th><th>Status</th><th>Update</th><th>Docs</th></tr></thead>
            <tbody>${apps.map(a=>`<tr><td>${CC.escapeHtml(a.studentName)}</td><td>${CC.escapeHtml(a.opportunityId)}</td><td>${CC.formatDate(a.appliedDate)}</td><td>${CC.statusBadge(a.status)}</td>
              <td><select data-app="${a.id}" class="app-status">${STATUSES.map(s=>`<option ${a.status===s?"selected":""}>${s}</option>`).join("")}</select></td>
              <td><button class="btn btn-sm btn-light" data-docs="${a.id}">View</button></td></tr>`).join("") || `<tr><td colspan="6">${CC.emptyState("No applications")}</td></tr>`}</tbody></table></div></div>
      `);
      const oppSearch = CC.byId("opp-search");
      oppSearch.oninput = e => { const pos = e.target.selectionStart; state.q = e.target.value; draw().then(()=>{ const el = CC.byId('opp-search'); if(el){ el.focus(); try{ el.setSelectionRange(pos,pos);}catch(_){} } }); };
      CC.byId("opp-type").onchange = e => { state.type = e.target.value; draw(); };
      CC.byId("add-opp").onclick = () => openOppForm();
      CC.byId("refresh-apps").onclick = async () => { await refreshApps(); CC.toast('Applications refreshed.','success'); draw(); };
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewOpp(b.dataset.view));
      CC.qsa("[data-edit]").forEach(b=>b.onclick=()=>openOppForm(b.dataset.edit, draw));
      CC.qsa("[data-del]").forEach(b=>b.onclick=()=>deleteOpp(b.dataset.del, draw));
      CC.qsa("[data-docs]").forEach(b=>b.onclick=()=>viewDocuments(b.dataset.docs));
      CC.qsa(".app-status").forEach(sel=>sel.onchange=async()=>{
        CCStorage.update("applications", sel.dataset.app, {status: sel.value});
        CC.toast("Application status updated (student view will reflect on refresh).", "success");
        setTimeout(draw, 400);
      });
    }
    draw();
  }

  async function viewDocuments(appId) {
    try {
      const docs = await CCApi.get(`/api/applications/${encodeURIComponent(appId)}/documents`);
      CC.openModal({ title: `Application Documents (${appId})`, bodyHtml: docs.length ? `<div class="list">${docs.map(d=>`<div class="list-item"><strong>${CC.escapeHtml(d.originalName||d.filename)}</strong> <span class="tag">${d.capturedFromCamera?'Camera':'Upload'} • ${CC.formatDate(d.uploadedAt)}</span><div style="margin-top:6px"><a href="${CC.escapeHtml(CCApi.withToken ? CCApi.withToken(d.url) : d.url)}" target="_blank" rel="noopener">Open document</a></div></div>`).join('')}</div>` : '<p class="muted">No documents uploaded.</p>' });
    } catch (e) { CC.toast(e.message || 'Unable to load documents', 'error'); }
  }

  function openOppForm(id, refresh) {
    const o = id ? CCStorage.getById("internships", id) : null;
    CC.openModal({
      title: o ? "Edit Opportunity" : "Add Opportunity",
      bodyHtml: `<form id="opp-form" class="form"><div class="form-grid">
        <div class="form-group"><label>Type</label><select name="type"><option ${o?.type==="Internship"?"selected":""}>Internship</option><option ${o?.type==="Job"?"selected":""}>Job</option></select></div>
        <div class="form-group"><label>Company *</label><input name="company" value="${CC.escapeHtml(o?.company||"")}" required></div>
        <div class="form-group"><label>Title *</label><input name="title" value="${CC.escapeHtml(o?.title||"")}" required></div>
        <div class="form-group"><label>Location</label><input name="location" value="${CC.escapeHtml(o?.location||"")}"></div>
        <div class="form-group"><label>Stipend/Salary</label><input name="stipend" value="${CC.escapeHtml(o?.stipend||"")}"></div>
        <div class="form-group"><label>Deadline *</label><input type="date" name="deadline" value="${CC.escapeHtml(o?.deadline||"")}" required></div>
        <div class="form-group" style="grid-column:1/-1"><label>Eligibility</label><input name="eligibility" value="${CC.escapeHtml(o?.eligibility||"")}"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Required Skills (comma separated)</label><input name="skills" value="${CC.escapeHtml((o?.skills||[]).join(", "))}"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Description</label><textarea name="description">${CC.escapeHtml(o?.description||"")}</textarea></div>
      </div><div id="opp-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="opp-cancel">Cancel</button><button class="btn btn-primary" id="opp-save">Save</button>`,
      onMount: (close, root) => {
        root.querySelector("#opp-cancel").onclick = close;
        root.querySelector("#opp-save").onclick = () => {
          const fd = new FormData(root.querySelector("#opp-form"));
          const data = Object.fromEntries(fd.entries());
          if (!data.company || !data.title || !data.deadline) { root.querySelector("#opp-err").textContent = "Company, title and deadline are required."; return; }
          data.skills = data.skills ? data.skills.split(",").map(s=>s.trim()).filter(Boolean) : [];
          if (o) CCStorage.update("internships", o.id, data); else CCStorage.add("internships", { ...data, id: (CC.nextId ? CC.nextId('internships','INT',3,{start:1}) : CC.uid("INT")), postedDate: CC.todayISO() });
          CC.toast(o ? "Opportunity updated." : "Opportunity added.", "success"); close(); (refresh||renderAdmin)();
        };
      }
    });
  }

  function viewOpp(id) {
    const o = CCStorage.getById("internships", id); if (!o) return;
    const apps = CCStorage.getAll('applications').filter(a => a.opportunityId === o.id);
    const selected = apps.filter(a => a.status === 'Selected').length;
    const skills = (o.skills || []).filter(Boolean);
    const body = `
      ${CC.profileHero({
        name: o.title, id: o.id,
        subtitle: `${CC.escapeHtml(o.company || '-')} • ${CC.escapeHtml(o.location || 'Location N/A')}`,
        badgesHtml: `${CC.badge(o.type || 'Opportunity', o.type === 'Job' ? 'info' : 'muted')} ${CC.badge('Deadline: ' + CC.formatDate(o.deadline), 'warning')} ${CC.badge(apps.length + ' Applications','success')}`,
        meta: [
          { label: 'Company', value: o.company || '-' }, { label: 'Type', value: o.type || '-' },
          { label: 'Location', value: o.location || '-' }, { label: 'Stipend/Salary', value: o.stipend || '-' }
        ],
        iconText: (o.company || o.title || 'OP').slice(0,2).toUpperCase()
      })}
      <div class="profile-stats">
        ${CC.profileStat('📝', apps.length, 'Applications')}
        ${CC.profileStat('✅', selected, 'Selected')}
        ${CC.profileStat('📅', CC.formatDate(o.deadline), 'Deadline')}
        ${CC.profileStat('💼', o.type || '-', 'Type')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>💼 Opportunity Details</h4><div class="kv-list">
          ${CC.kv('Title', o.title)}${CC.kv('Company', o.company)}${CC.kv('Type', o.type)}${CC.kv('Location', o.location)}${CC.kv('Eligibility', o.eligibility)}${CC.kv('Stipend/Salary', o.stipend)}${CC.kv('Posted Date', o.postedDate ? CC.formatDate(o.postedDate) : '-')}
        </div></div>
        <div class="info-card"><h4>🧩 Skills & Description</h4>
          <div class="chip-list">${skills.length ? skills.map(s=>`<span class="chip">${CC.escapeHtml(s)}</span>`).join('') : '<span class="muted">No specific skills listed</span>'}</div>
          <div class="divider"></div>
          <p style="white-space:pre-wrap">${CC.escapeHtml(o.description || 'No description provided.')}</p>
        </div>
      </div>`;
    CC.openModal({ title: `${o.company} - ${o.title}`, bodyHtml: body });
  }

  async function deleteOpp(id, refresh) {
    const ok = await CC.confirmDialog("Delete this opportunity?");
    if (!ok) return;
    CCStorage.remove("internships", id);
    CC.toast("Opportunity deleted.", "success"); refresh();
  }

  function renderStudent() {
    CC.setPageTitle("Internship & Job Opportunities");
    const state = { q: "", type: "" };
    async function draw() {
      if (CCStorage.refresh) await CCStorage.refresh('applications');
      let opps = CCStorage.getAll("internships");
      if (state.q) { const q = state.q.toLowerCase(); opps = opps.filter(o => [o.company,o.title,(o.skills||[]).join(" ")].some(v=>String(v).toLowerCase().includes(q))); }
      if (state.type) opps = opps.filter(o => o.type === state.type);
      const user = CCAuth.currentUser();
      const myApps = CCStorage.getAll("applications").filter(a=>a.studentId===user.studentId);
      CC.setContent(`
        <div class="page-header"><h2>Opportunities</h2><button class="btn btn-outline" id="refresh-opps">Refresh Status</button></div>
        <div class="card section">
          <div class="filters">
            <input id="s-opp-q" placeholder="Search companies, roles, skills" value="${CC.escapeHtml(state.q)}">
            <select id="s-opp-type"><option value="">All</option><option ${state.type==="Internship"?"selected":""}>Internship</option><option ${state.type==="Job"?"selected":""}>Job</option></select>
          </div>
          <div class="grid-2">${opps.map(o=>{
            const applied = myApps.some(a=>a.opportunityId===o.id);
            return `<div class="card"><div class="card-header"><div class="card-title">${CC.escapeHtml(o.title)}</div>${CC.badge(o.type, o.type==="Job"?"info":"muted")}</div>
              <p><strong>${CC.escapeHtml(o.company)}</strong> • ${CC.escapeHtml(o.location||"")}</p>
              <p class="muted">Skills: ${CC.escapeHtml((o.skills||[]).join(", "))}</p>
              <p><strong>Stipend/Salary:</strong> ${CC.escapeHtml(o.stipend||"-")}</p>
              <p><strong>Deadline:</strong> ${CC.formatDate(o.deadline)}</p>
              <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-sm btn-light" data-view="${o.id}">Details</button>
                <button class="btn btn-sm btn-primary" data-apply="${o.id}" ${applied?"disabled":""}>${applied?"Applied":"Apply"}</button>
              </div></div>`;
          }).join("") || CC.emptyState("No opportunities found")}</div>
        </div>`);
      const sOppQ = CC.byId("s-opp-q");
      sOppQ.oninput = e => { const pos = e.target.selectionStart; state.q = e.target.value; draw().then(()=>{ const el = CC.byId('s-opp-q'); if(el){ el.focus(); try{ el.setSelectionRange(pos,pos);}catch(_){} } }); };
      CC.byId("s-opp-type").onchange = e => { state.type = e.target.value; draw(); };
      CC.byId("refresh-opps").onclick = () => draw();
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewOpp(b.dataset.view));
      CC.qsa("[data-apply]").forEach(b=>b.onclick=()=>openApplyForm(b.dataset.apply, draw));
    }
    draw();
  }

  function openApplyForm(opportunityId, refresh) {
    const user = CCAuth.currentUser();
    const existing = CCStorage.getAll("applications").find(a=>a.opportunityId===opportunityId && a.studentId===user.studentId);
    if (existing) { CC.toast("You have already applied.", "info"); return; }
    const appId = CC.uid("APP");
    CC.openModal({
      title: "Apply for Opportunity",
      bodyHtml: `<form id="apply-form" class="form">
        <div class="form-grid">
          <div class="form-group"><label>Full Name</label><input name="fullName" value="${CC.escapeHtml(user.name||'')}" required></div>
          <div class="form-group"><label>Student ID</label><input value="${CC.escapeHtml(user.studentId||'')}" disabled></div>
          <div class="form-group" style="grid-column:1/-1"><label>Cover Note / Statement</label><textarea name="note" required placeholder="Why are you applying?"></textarea></div>
          <div class="form-group" style="grid-column:1/-1"><label>Upload Document (resume/ID proof) *</label><input type="file" id="apply-doc" accept="image/*,.pdf,.doc,.docx" required></div>
        </div>
        <div class="card" style="margin-top:10px"><div class="card-title">Live Camera Capture (Real-time)</div>
          <p class="muted" style="margin:6px 0">Capture a live photo as supporting document/proof.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <button type="button" class="btn btn-sm btn-outline" id="cam-start">Start Camera</button>
            <button type="button" class="btn btn-sm btn-primary" id="cam-capture" disabled>Capture Photo</button>
            <button type="button" class="btn btn-sm btn-light" id="cam-stop" disabled>Stop</button>
          </div>
          <video id="cam-video" autoplay playsinline style="width:100%;max-height:240px;background:#111;border-radius:8px;display:none"></video>
          <canvas id="cam-canvas" style="display:none"></canvas>
          <img id="cam-preview" alt="Camera capture preview" style="width:100%;max-height:240px;object-fit:contain;border-radius:8px;display:none;margin-top:8px;border:1px solid var(--border)" />
          <p class="small-note" id="cam-status">Camera not started. Allow camera permission when prompted.</p>
        </div>
        <div id="apply-err" class="form-error"></div>
      </form>`,
      footerHtml: `<button class="btn btn-outline" id="apply-cancel">Cancel</button><button class="btn btn-primary" id="apply-submit">Submit Application</button>`,
      onMount: (close, root) => {
        let stream = null; let capturedBlob = null;
        const video = root.querySelector('#cam-video');
        const canvas = root.querySelector('#cam-canvas');
        const preview = root.querySelector('#cam-preview');
        const status = root.querySelector('#cam-status');
        const startBtn = root.querySelector('#cam-start');
        const capBtn = root.querySelector('#cam-capture');
        const stopBtn = root.querySelector('#cam-stop');
        async function stopCamera(){ if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } video.style.display='none'; capBtn.disabled=true; stopBtn.disabled=true; }
        startBtn.onclick = async () => {
          try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { status.textContent = 'Camera API not supported in this browser.'; return; }
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
            video.srcObject = stream; video.style.display='block'; capBtn.disabled=false; stopBtn.disabled=false; status.textContent='Camera active. Capture a photo before submitting.';
          } catch (e) { status.textContent = 'Unable to access camera: ' + (e.message || e); }
        };
        capBtn.onclick = () => {
          if (!stream) return;
          const w = video.videoWidth || 640, h = video.videoHeight || 480;
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(video, 0, 0, w, h);
          canvas.toBlob(blob => {
            capturedBlob = blob;
            preview.src = URL.createObjectURL(blob);
            preview.style.display = 'block';
            status.textContent = 'Photo captured. It will be uploaded with your application.';
          }, 'image/jpeg', 0.92);
        };
        stopBtn.onclick = async () => { await stopCamera(); status.textContent = 'Camera stopped.'; };
        root.querySelector('#apply-cancel').onclick = async () => { await stopCamera(); close(); };
        root.querySelector('#apply-submit').onclick = async () => {
          const err = root.querySelector('#apply-err');
          const note = root.querySelector('[name="note"]').value.trim();
          const fileInput = root.querySelector('#apply-doc');
          const file = fileInput.files && fileInput.files[0];
          if (!note) { err.textContent = 'Please fill the application statement.'; return; }
          if (!file) { err.textContent = 'Please upload a document (resume/ID proof).'; return; }
          try {
            // create application
            const application = { id: appId, opportunityId, studentId: user.studentId, studentName: user.name, appliedDate: CC.todayISO(), status: 'Applied', note };
            // optimistic add
            CCStorage.add('applications', application);
            // ensure server has it (storage.add posts async; wait a bit by direct call as fallback)
            try { await CCApi.post('/api/collections/applications', application); } catch(e) {}
            // upload document file
            const fd = new FormData();
            fd.append('document', file);
            fd.append('capturedFromCamera', 'false');
            const token = CCApi.getToken();
            let res = await fetch(`/api/applications/${encodeURIComponent(appId)}/documents`, { method:'POST', headers: token ? { 'Authorization': 'Bearer '+token } : {}, body: fd });
            if (!res.ok) { const d = await res.json().catch(()=>({})); throw new Error(d.error || 'Document upload failed'); }
            // upload camera capture if any
            if (capturedBlob) {
              const camFd = new FormData();
              camFd.append('document', capturedBlob, `camera-capture-${appId}.jpg`);
              camFd.append('capturedFromCamera', 'true');
              res = await fetch(`/api/applications/${encodeURIComponent(appId)}/documents`, { method:'POST', headers: token ? { 'Authorization': 'Bearer '+token } : {}, body: camFd });
              if (!res.ok) { const d = await res.json().catch(()=>({})); throw new Error(d.error || 'Camera capture upload failed'); }
            }
            await stopCamera();
            CC.toast('Application submitted with document/camera capture.', 'success');
            close();
            if (CCStorage.refresh) await CCStorage.refresh('applications');
            refresh();
          } catch (e) {
            err.textContent = e.message || 'Failed to submit application.';
          }
        };
      }
    });
  }

  async function renderStudentApplications() {
    CC.setPageTitle("My Applications");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Student", "My Applications"]);
    const user = CCAuth.currentUser();
    if (CCStorage.refresh) await CCStorage.refresh('applications');
    const apps = CCStorage.getAll("applications").filter(a=>a.studentId===user.studentId);
    const opps = CCStorage.getAll("internships");
    CC.setContent(`<div class="page-header"><h2>Application Tracking</h2><button class="btn btn-outline" id="refresh-my-apps">Refresh Status</button></div>
      <div class="card section"><p class="muted">Status updates sync in real time on refresh/SSE. View documents and status history timeline per application.</p>
      <div class="table-wrap"><table><thead><tr><th>Opportunity</th><th>Company</th><th>Applied Date</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${apps.map(a=>{ const o = opps.find(x=>x.id===a.opportunityId); return `<tr><td>${CC.escapeHtml(o?.title||a.opportunityId)}</td><td>${CC.escapeHtml(o?.company||"-")}</td><td>${CC.formatDate(a.appliedDate)}</td><td>${CC.statusBadge(a.status)}</td><td class="table-actions"><button class="btn btn-sm btn-light" data-docs="${a.id}">Documents</button><button class="btn btn-sm btn-outline" data-history="${a.id}">Timeline</button></td></tr>`; }).join("") || `<tr><td colspan="5">${CC.emptyState("No applications yet","Browse opportunities and apply.")}</td></tr>`}</tbody></table></div></div>
      <div class="grid-2"><div class="card"><div class="card-title">Tip</div><p class="muted">Use Opportunities to apply with document upload and live camera capture. Admin updates are reflected here with history.</p></div><div class="card"><div class="card-title">Reports</div><p class="muted">Use browser print or dashboard CSV exports for quick reporting and demo documentation.</p></div></div>`);
    CC.byId('refresh-my-apps').onclick = () => renderStudentApplications();
    CC.qsa('[data-docs]').forEach(b=>b.onclick=async()=>{
      try { const docs = await CCApi.get(`/api/applications/${encodeURIComponent(b.dataset.docs)}/documents`); CC.openModal({title:'Uploaded Documents', bodyHtml: docs.length?`<div class="list">${docs.map(d=>`<div class="list-item"><strong>${CC.escapeHtml(d.originalName||d.filename)}</strong> <span class="tag">${d.capturedFromCamera?'Camera':'Upload'} • ${CC.formatDateTime ? CC.formatDateTime(d.uploadedAt):CC.formatDate(d.uploadedAt)}</span><div style="margin-top:6px"><a href="${CC.escapeHtml(CCApi.withToken ? CCApi.withToken(d.url) : d.url)}" target="_blank" rel="noopener">Open secure document</a></div></div>`).join('')}</div>`:'<p class="muted">No documents.</p>'}); } catch(e){ CC.toast(e.message||'Unable to load docs','error'); }
    });
    CC.qsa('[data-history]').forEach(b=>b.onclick=async()=>{
      try {
        let history = [];
        try { history = await CCApi.get(`/api/applications/${encodeURIComponent(b.dataset.history)}/history`); } catch (_) { history = []; }
        const app = apps.find(x=>x.id===b.dataset.history);
        const fallback = app ? [{ status: app.status || 'Applied', createdAt: app.appliedDate, note: app.note || 'Application submitted', actor: app.studentName || 'Student' }] : [];
        const items = (Array.isArray(history) && history.length ? history : fallback);
        CC.openModal({ title: `Application Timeline (${b.dataset.history})`, bodyHtml: `<div class="timeline">${items.map(h=>`<div class="timeline-item"><strong>${CC.escapeHtml(h.status || h.action || 'Update')}</strong> <span class="tag">${CC.formatDateTime ? CC.formatDateTime(h.createdAt || h.date || h.timestamp) : CC.formatDate(h.createdAt || h.date)}</span><p>${CC.escapeHtml(h.note || h.comment || h.message || '')}</p><div class="tag">${CC.escapeHtml(h.actor || h.updatedBy || h.user || '')}</div></div>`).join('')}</div>` });
      } catch(e){ CC.toast(e.message||'Unable to load history','error'); }
    });
  }

  window.CCPlacement = { renderAdmin, renderStudent, renderStudentApplications };
})();
