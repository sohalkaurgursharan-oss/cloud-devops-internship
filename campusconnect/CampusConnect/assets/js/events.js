(function () {
  function eventForm(e, onSave) {
    CC.openModal({
      title: e ? "Edit Event" : "Create Event",
      bodyHtml: `<form id="event-form" class="form"><div class="form-grid">
        <div class="form-group" style="grid-column:1/-1"><label>Title *</label><input name="title" value="${CC.escapeHtml(e?.title||"")}" required></div>
        <div class="form-group"><label>Type *</label><select name="type">${["Workshop","Seminar","Cultural","Technical","Sports"].map(t=>`<option ${e?.type===t?"selected":""}>${t}</option>`).join("")}</select></div>
        <div class="form-group"><label>Date *</label><input type="date" name="date" value="${CC.escapeHtml(e?.date||"")}" required></div>
        <div class="form-group"><label>Time</label><input name="time" value="${CC.escapeHtml(e?.time||"")}" placeholder="10:00 AM"></div>
        <div class="form-group"><label>Venue *</label><input name="venue" value="${CC.escapeHtml(e?.venue||"")}" required></div>
        <div class="form-group"><label>Organizer</label><input name="organizer" value="${CC.escapeHtml(e?.organizer||"")}"></div>
        <div class="form-group" style="grid-column:1/-1"><label>Description *</label><textarea name="description" required>${CC.escapeHtml(e?.description||"")}</textarea></div>
      </div><div id="ev-err" class="form-error"></div></form>`,
      footerHtml: `<button class="btn btn-outline" id="ev-cancel">Cancel</button><button class="btn btn-primary" id="ev-save">Save</button>`,
      onMount: (close, root) => {
        root.querySelector("#ev-cancel").onclick = close;
        root.querySelector("#ev-save").onclick = () => {
          const fd = new FormData(root.querySelector("#event-form"));
          const data = Object.fromEntries(fd.entries());
          if (!data.title || !data.date || !data.venue || !data.description) { root.querySelector("#ev-err").textContent = "Please fill required fields."; return; }
          if (e) CCStorage.update("events", e.id, data); else CCStorage.add("events", { ...data, id: CC.uid("EVT"), registrations: [] });
          CC.toast(e ? "Event updated." : "Event created.", "success"); close(); onSave();
        };
      }
    });
  }

  function renderAdmin() {
    CC.setPageTitle("Event Management");
    function draw() {
      const events = CCStorage.getAll("events").sort((a,b)=> (a.date||"").localeCompare(b.date||""));
      CC.setContent(`
        <div class="page-header"><h2>Events</h2><button class="btn btn-primary" id="add-event">+ Create Event</button></div>
        <div class="card section"><div class="card-title">Event Calendar-style View</div>
          <div class="calendar">${events.map(ev=>`<div class="card event-card hover-lift"><div class="card-header"><div class="card-title">${CC.escapeHtml(ev.title)}</div><span class="pill">${CC.escapeHtml(ev.type)}</span></div>
            <div class="event-meta"><div>📅 ${CC.formatDate(ev.date)} ${CC.escapeHtml(ev.time||"")}</div><div>📍 ${CC.escapeHtml(ev.venue)}</div><div>👥 ${ (ev.registrations||[]).length } registered</div></div>
            <p class="muted">${CC.escapeHtml(ev.description)}</p>
            <div class="table-actions" style="margin-top:10px"><button class="btn btn-sm btn-light" data-view="${ev.id}">View</button><button class="btn btn-sm btn-outline" data-edit="${ev.id}">Edit</button><button class="btn btn-sm btn-danger" data-del="${ev.id}">Delete</button></div>
          </div>`).join("") || CC.emptyState("No events")}</div></div>`);
      CC.byId("add-event").onclick = () => eventForm(null, draw);
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewEvent(b.dataset.view));
      CC.qsa("[data-edit]").forEach(b=>b.onclick=()=>eventForm(CCStorage.getById("events", b.dataset.edit), draw));
      CC.qsa("[data-del]").forEach(b=>b.onclick=()=>deleteEvent(b.dataset.del, draw));
    }
    draw();
  }

  function renderStudent() {
    CC.setPageTitle("Events");
    const user = CCAuth.currentUser();
    function draw() {
      const events = CCStorage.getAll("events").sort((a,b)=> (a.date||"").localeCompare(b.date||""));
      CC.setContent(`<div class="page-header"><h2>Upcoming Events</h2></div>
        <div class="calendar">${events.map(ev=>{
          const regs = ev.registrations || [];
          const registered = regs.includes(user.studentId);
          return `<div class="card event-card hover-lift"><div class="card-header"><div class="card-title">${CC.escapeHtml(ev.title)}</div><span class="pill">${CC.escapeHtml(ev.type)}</span></div>
            <div class="event-meta"><div>📅 ${CC.formatDate(ev.date)} ${CC.escapeHtml(ev.time||"")}</div><div>📍 ${CC.escapeHtml(ev.venue)}</div><div>Organizer: ${CC.escapeHtml(ev.organizer||"-")}</div></div>
            <p>${CC.escapeHtml(ev.description)}</p>
            <div class="table-actions" style="margin-top:10px"><button class="btn btn-sm btn-light" data-view="${ev.id}">Details</button><button class="btn btn-sm ${registered?"btn-success":"btn-primary"}" data-reg="${ev.id}" ${registered?"disabled":""}>${registered?"Registered":"Register"}</button></div>
          </div>`;
        }).join("") || CC.emptyState("No events available")}</div>`);
      CC.qsa("[data-view]").forEach(b=>b.onclick=()=>viewEvent(b.dataset.view));
      CC.qsa("[data-reg]").forEach(b=>b.onclick=()=>register(b.dataset.reg, draw));
    }
    draw();
  }

  function register(eventId, refresh) {
    const user = CCAuth.currentUser();
    const ev = CCStorage.getById("events", eventId); if (!ev) return;
    const regs = ev.registrations || [];
    if (regs.includes(user.studentId)) { CC.toast("Already registered.", "info"); return; }
    regs.push(user.studentId);
    CCStorage.update("events", eventId, { registrations: regs });
    CC.toast("Registered for event (demo).", "success"); refresh();
  }

  async function deleteEvent(id, refresh) {
    const ok = await CC.confirmDialog("Delete this event?"); if (!ok) return;
    CCStorage.remove("events", id); CC.toast("Event deleted.", "success"); refresh();
  }

  function viewEvent(id) {
    const ev = CCStorage.getById('events', id); if (!ev) return;
    const regs = ev.registrations || [];
    const body = `
      ${CC.profileHero({
        name: ev.title, id: ev.id,
        subtitle: `${CC.escapeHtml(ev.type || 'Event')} • ${CC.formatDate(ev.date)} ${CC.escapeHtml(ev.time || '')}`,
        badgesHtml: `${CC.badge(ev.type || 'Event','info')} ${CC.badge(regs.length + ' Registered','success')}`,
        meta: [
          { label: 'Event ID', value: ev.id }, { label: 'Venue', value: ev.venue || '-' },
          { label: 'Organizer', value: ev.organizer || '-' }, { label: 'Date & Time', value: `${CC.formatDate(ev.date)} ${ev.time || ''}`.trim() }
        ],
        iconText: 'EV'
      })}
      <div class="profile-stats">
        ${CC.profileStat('👥', regs.length, 'Registrations')}
        ${CC.profileStat('📅', CC.formatDate(ev.date), 'Event Date')}
        ${CC.profileStat('📍', ev.venue || '-', 'Venue')}
        ${CC.profileStat('🏷️', ev.type || '-', 'Type')}
      </div>
      <div class="info-grid">
        <div class="info-card"><h4>🎉 Event Details</h4><div class="kv-list">
          ${CC.kv('Title', ev.title)}${CC.kv('Type', ev.type)}${CC.kv('Date', CC.formatDate(ev.date))}${CC.kv('Time', ev.time)}${CC.kv('Venue', ev.venue)}${CC.kv('Organizer', ev.organizer)}
        </div></div>
        <div class="info-card"><h4>📝 Description</h4><p style="white-space:pre-wrap; line-height:1.7">${CC.escapeHtml(ev.description || 'No description provided.')}</p></div>
      </div>`;
    CC.openModal({ title: ev.title, bodyHtml: body });
  }

  window.CCEvents = { renderAdmin, renderStudent };
})();
