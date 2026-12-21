(function () {
  const RSVPS = "event_rsvps";
  const EVENTS = "events";
  let eventFilter = "";

  function me() { return CCAuth.currentUser() || {}; }
  function uid(user) { return String((user && (user.ref_id || user.username)) || ""); }
  function e(v) { return CC.escapeHtml(v); }
  async function reload() { try { await Promise.all([CCStorage.refresh(RSVPS), CCStorage.refresh(EVENTS)]); } catch (_) {} }
  function canCheckIn() { return ["admin", "hod", "teacher", "faculty"].includes(me().role); }

  function header(title, subtitle, actions) {
    CC.setPageTitle(title);
    CC.setBreadcrumbs(["Events", title]);
    return `<div class="page-header"><div><h2>${e(title)}</h2><p class="muted">${e(subtitle)}</p></div><div class="toolbar">${actions || ""}</div></div>`;
  }

  function statusBadge(status) {
    const map = { Going: "success", Maybe: "warning", "Not Going": "danger" };
    return CC.badge(status || "Going", map[status] || "muted");
  }

  function eventOptions(events, selected) {
    return events.map(v => `<option value="${e(v.id)}" ${selected === v.id ? "selected" : ""}>${e(v.title)} (${e(CC.formatDate(v.date))})</option>`).join("");
  }

  function rsvpTable(rows, checkIn) {
    if (!rows.length) return CC.emptyState("No RSVPs yet", "Student responses will appear here.", "🎟️");
    return `<div class="table-wrap"><table><thead><tr><th>Event</th><th>Attendee</th><th>Role</th><th>Response</th><th>Check-in</th><th>Attendance</th>${checkIn ? "<th>Action</th>" : ""}</tr></thead><tbody>
      ${rows.map(r => `<tr>
        <td>${e(r.eventTitle || r.eventId)}</td>
        <td><strong>${e(r.userName || r.userId)}</strong><div class="muted small">${e(r.userId)}</div></td>
        <td>${e(r.userRole || "-")}</td>
        <td>${statusBadge(r.status)}</td>
        <td>${r.checkedIn ? CC.badge("Checked in", "success") : CC.badge("Not checked in", "muted")}<div class="muted small">${e(CC.formatDateTime(r.checkedInAt))}</div></td>
        <td>${r.attended ? CC.badge("Attended", "success") : CC.badge("Absent", "danger")}</td>
        ${checkIn ? `<td>${r.checkedIn ? `<button class="btn btn-sm btn-outline" data-undo-checkin="${e(r.id)}">Undo</button>` : `<button class="btn btn-sm btn-primary" data-checkin="${e(r.id)}">Check in</button>`}</td>` : ""}
      </tr>`).join("")}
    </tbody></table></div>`;
  }

  async function renderStudent() {
    const identity = uid(me());
    CC.setContent(`${header("Event RSVP", "Register your attendance for campus events.", `<button class="btn btn-outline" id="ev-refresh">Refresh</button>`)}`);
    await reload();
    const events = CCStorage.getAll(EVENTS);
    const rsvps = CCStorage.getAll(RSVPS);
    const mine = rsvps.filter(r => r.userId === identity);
    const cards = events.map(ev => {
      const mineForEvent = mine.find(r => r.eventId === ev.id);
      const count = rsvps.filter(r => r.eventId === ev.id && r.status === "Going").length;
      return `<div class="card" style="margin-bottom:12px">
        <div class="card-header"><div><h3>${e(ev.title)}</h3><div class="muted small">${e(ev.type || "-")} · ${e(CC.formatDate(ev.date))} · ${e(ev.time || "-")} · ${e(ev.venue || "-")}</div></div>
          <div>${mineForEvent ? statusBadge(mineForEvent.status) : CC.badge("Not responded", "muted")}</div></div>
        <p>${e(ev.description || "-")}</p>
        <div class="muted small">${count} going</div>
        <div class="toolbar" style="margin-top:10px">
          <button class="btn btn-sm btn-primary" data-rsvp="${e(ev.id)}" data-status="Going">Going</button>
          <button class="btn btn-sm btn-outline" data-rsvp="${e(ev.id)}" data-status="Maybe">Maybe</button>
          <button class="btn btn-sm btn-outline" data-rsvp="${e(ev.id)}" data-status="Not Going">Not Going</button>
          ${mineForEvent && mineForEvent.checkedIn ? CC.badge("Checked in", "success") : ""}
        </div>
      </div>`;
    }).join("");
    CC.setContent(`${header("Event RSVP", "Register your attendance for campus events.", `<button class="btn btn-outline" id="ev-refresh">Refresh</button>`)}
      <div class="card">${cards || CC.emptyState("No events scheduled", "Check back soon for upcoming events.", "🎉")}</div>`);
    CC.byId("ev-refresh").onclick = () => renderStudent();
    CC.qsa("[data-rsvp]").forEach(b => b.onclick = async () => {
      try {
        await CCApi.post(`/api/events/${encodeURIComponent(b.dataset.rsvp)}/rsvp`, { status: b.dataset.status });
        await reload(); CC.toast("RSVP saved", "success"); renderStudent();
      } catch (err) { CC.toast(err.message, "error"); }
    });
  }

  function renderAdmin(mode) {
    const events = CCStorage.getAll(EVENTS);
    let rows = CCStorage.getAll(RSVPS);
    if (eventFilter) rows = rows.filter(r => r.eventId === eventFilter);
    const checkIn = canCheckIn();
    CC.setContent(`${header("Event Attendance", "Track RSVPs, check in attendees and record attendance.",
      `<button class="btn btn-outline" id="ev-refresh">Refresh</button>`)}
      <div class="filters"><select id="ev-filter"><option value="">All events</option>${eventOptions(events, eventFilter)}</select>
        <button class="btn btn-outline" id="ev-apply">Apply</button></div>
      <div class="card">${rsvpTable(rows, checkIn)}</div>`);
    CC.byId("ev-refresh").onclick = async () => { await reload(); renderAdmin(mode); };
    CC.byId("ev-apply").onclick = () => { eventFilter = CC.byId("ev-filter").value; renderAdmin(mode); };
    CC.qsa("[data-checkin]").forEach(b => b.onclick = async () => {
      try {
        await CCApi.post(`/api/rsvps/${encodeURIComponent(b.dataset.checkin)}/checkin`, { attended: true });
        await reload(); CC.toast("Attendee checked in", "success"); renderAdmin(mode);
      } catch (err) { CC.toast(err.message, "error"); }
    });
    CC.qsa("[data-undo-checkin]").forEach(b => b.onclick = async () => {
      try {
        await CCApi.post(`/api/rsvps/${encodeURIComponent(b.dataset.undoCheckin)}/checkin`, { checkedIn: false });
        await reload(); CC.toast("Check-in reversed", "success"); renderAdmin(mode);
      } catch (err) { CC.toast(err.message, "error"); }
    });
  }

  window.CCEventAttendance = {
    renderAdmin: () => renderAdmin("admin"),
    renderStaff: () => renderAdmin("staff"),
    renderStudent: () => renderStudent()
  };
})();
