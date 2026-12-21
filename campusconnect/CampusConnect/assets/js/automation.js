(function () {
  async function api(path, opts) { return CCApi.request(path, opts || {}); }

  async function renderAdmin() {
    if (!CCAuth.requireRole(['admin'])) return;
    CC.setPageTitle('Automation & Operations');
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(['Admin', 'Automation']);
    CC.setContent(CC.loadingState('Loading automation status...'));
    try {
      const [status, automationState, backups] = await Promise.all([
        api('/api/admin/system-status'),
        api('/api/admin/automation'),
        api('/api/admin/backups').catch(()=>[])
      ]);
      draw(status, automationState, Array.isArray(backups) ? backups : []);
    } catch (e) {
      CC.setContent(`<div class="card"><div class="alert danger">Failed to load automation: ${CC.escapeHtml(e.message || e)}</div></div>`);
    }
  }

  function jobBtn(id, label, cls='btn btn-sm btn-outline') {
    return `<button class="${cls}" data-run-job="${id}">${label}</button>`;
  }

  function draw(status, state, backups) {
    const a = status.automation || state || {};
    const c = (a.config || {});
    const lr = a.lastResult || {};
    const counts = status.counts || {};
    const rows = (name) => `<tr><td><strong>${CC.escapeHtml(name)}</strong></td><td>${CC.escapeHtml((a.lastRun||{})[name] || '-')}</td><td>${lr[name] ? (lr[name].ok ? CC.badge('OK','success') : CC.badge('Failed','danger')) : '-'}</td><td><pre style="white-space:pre-wrap;max-width:520px">${CC.escapeHtml(JSON.stringify(lr[name] || {}, null, 0))}</pre></td><td>${jobBtn(name,'Run')}</td></tr>`;
    CC.setContent(`
      <div class="page-header"><h2>Automation & Operations</h2><div class="quick-actions">
        ${jobBtn('run_all_reminders','Run All Reminders','btn btn-primary')}
        ${jobBtn('auto_backup','Run Backup Now','btn btn-outline')}
        <button class="btn btn-light" id="refresh-auto">Refresh</button>
      </div></div>

      <div class="profile-stats">
        ${CC.profileStat('⚙️', a.started ? 'ON' : 'OFF', 'Scheduler')}
        ${CC.profileStat('💾', (status.backups||{}).count || 0, 'Backups')}
        ${CC.profileStat('👥', counts.students || 0, 'Students')}
        ${CC.profileStat('🔗', counts.teacher_assignments || 0, 'Assignments')}
        ${CC.profileStat('📣', counts.notifications || 0, 'Notifications')}
        ${CC.profileStat('🧾', counts.audit_log || 0, 'Audit Logs')}
      </div>

      <div class="grid-2">
        <div class="card section">
          <div class="card-title">Automation Jobs (Scheduled + Manual)</div>
          <p class="muted">Built-in automation: auto-backups, library due/overdue reminders, application deadline reminders, pending verification/correction reminders, and low-attendance alerts.</p>
          <div class="table-wrap"><table><thead><tr><th>Job</th><th>Last Run</th><th>Status</th><th>Last Result</th><th>Action</th></tr></thead><tbody>
            ${rows('auto_backup')}
            ${rows('library_due_reminders')}
            ${rows('application_deadline_reminders')}
            ${rows('pending_items_reminders')}
            ${rows('low_attendance_alerts')}
            ${rows('auto_assign_students')}
          </tbody></table></div>
        </div>

        <div class="card section">
          <div class="card-title">Auto-Assignment (Teacher ↔ Student)</div>
          <p class="muted">Rule-based automation: assign students to teachers/faculty by department. Existing mappings are skipped.</p>
          <div class="form-grid">
            <div class="form-group"><label>Teacher/Faculty ID (optional)</label><input id="aa-teacher" placeholder="Leave blank for all teachers"></div>
            <div class="form-group"><label>Mode</label><select id="aa-mode"><option value="department">Department rule</option></select></div>
          </div>
          <div class="profile-actions" style="margin-top:10px">
            <button class="btn btn-outline" id="aa-dry">Dry Run (Preview)</button>
            <button class="btn btn-primary" id="aa-run">Run Auto-Assign</button>
          </div>
          <div id="aa-result" class="card" style="margin-top:10px;display:none"></div>
          <div class="divider"></div>
          <div class="card-title">Configuration (runtime)</div>
          <div class="form-grid">
            <div class="form-group"><label>Low Attendance Threshold (%)</label><input type="number" id="cfg-th" value="${CC.escapeHtml(String(c.lowAttendanceThreshold ?? 75))}"></div>
            <div class="form-group"><label>Due Soon Days</label><input type="number" id="cfg-due" value="${CC.escapeHtml(String(c.dueSoonDays ?? 2))}"></div>
            <div class="form-group"><label>Deadline Reminder Days</label><input type="number" id="cfg-dead" value="${CC.escapeHtml(String(c.applicationDeadlineDays ?? 3))}"></div>
            <div class="form-group"><label>Auto Backup Enabled</label><select id="cfg-bk"><option value="true" ${c.autoBackup!==false?'selected':''}>true</option><option value="false" ${c.autoBackup===false?'selected':''}>false</option></select></div>
          </div>
          <div class="profile-actions" style="margin-top:10px"><button class="btn btn-sm btn-outline" id="cfg-save">Save Config</button></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card section">
          <div class="card-title">System Status</div>
          <div class="kv-list">
            ${CC.kv('Server Time', status.now)}
            ${CC.kv('Uptime (sec)', status.uptimeSec)}
            ${CC.kv('Environment', status.env)}
            ${CC.kv('Database', (status.db && status.db.path) || '-')}
            ${CC.kv('DB Size (bytes)', (status.db && status.db.sizeBytes) != null ? status.db.sizeBytes : '-')}
            ${CC.kv('Uploads Dir', (status.uploads && status.uploads.dir) || '-')}
            ${CC.kv('Upload Files', (status.uploads && status.uploads.files) != null ? status.uploads.files : '-')}
            ${CC.kv('SSE/Automation', (a.started ? 'Scheduler running' : 'Scheduler stopped'))}
          </div>
          <div class="section-title" style="margin-top:10px">Entity Counts</div>
          <div class="chip-list">${Object.keys(counts).map(k=>`<span class="chip">${CC.escapeHtml(k)}: ${CC.escapeHtml(String(counts[k]))}</span>`).join('')}</div>
        </div>

        <div class="card section">
          <div class="card-title">Backups & Exports</div>
          <p class="muted">Automated and manual SQLite backups are stored in <code>backups/</code>. Use exports for CSV/JSON reports.</p>
          <div class="profile-actions" style="margin-bottom:10px;flex-wrap:wrap">
            ${jobBtn('auto_backup','Create Backup Now','btn btn-sm btn-primary')}
            <button class="btn btn-sm btn-outline" data-export="students">Export Students CSV</button>
            <button class="btn btn-sm btn-outline" data-export="attendance">Export Attendance CSV</button>
            <button class="btn btn-sm btn-outline" data-export="applications">Export Applications CSV</button>
            <button class="btn btn-sm btn-outline" data-export="teacher_assignments">Export Assignments CSV</button>
          </div>
          <div class="list">${(backups||[]).slice(0,10).map(f=>`<div class="list-item"><strong>${CC.escapeHtml(f)}</strong><div class="tag">SQLite backup</div></div>`).join('') || '<p class="muted">No backups yet. Run a backup to create one.</p>'}</div>
          <div class="divider"></div>
          <div class="card-title">More Automation Available</div>
          <ul class="list" style="margin-top:8px">
            <li class="list-item"><strong>Event-driven notifications</strong><div class="tag">SSE + in-app alerts on key updates</div></li>
            <li class="list-item"><strong>Bulk CSV import automation</strong><div class="tag">Validation, upsert, account provisioning, summary</div></li>
            <li class="list-item"><strong>ID auto-generation & lookup auto-fill</strong><div class="tag">Consistent series and teacher/faculty auto-pickup</div></li>
            <li class="list-item"><strong>Audit logging & workflow reminders</strong><div class="tag">Pending docs/corrections and activity tracking</div></li>
          </ul>
        </div>
      </div>
    `);

    CC.qsa('[data-run-job]').forEach(btn => btn.onclick = async () => {
      const job = btn.dataset.runJob;
      const old = btn.textContent; btn.disabled = true; btn.textContent = 'Running...';
      try {
        const res = await api('/api/admin/automation/run', { method:'POST', body: JSON.stringify({ job }) });
        CC.toast(`Job completed: ${job}`, 'success');
        console.log('automation job result', res);
        renderAdmin();
      } catch (e) { CC.toast(e.message || 'Job failed', 'error'); }
      finally { btn.disabled = false; btn.textContent = old; }
    });

    const refresh = CC.byId('refresh-auto'); if (refresh) refresh.onclick = renderAdmin;

    async function runAutoAssign(dryRun) {
      const teacherId = (CC.byId('aa-teacher').value || '').trim() || null;
      const mode = CC.byId('aa-mode').value || 'department';
      const box = CC.byId('aa-result');
      box.style.display = 'block'; box.innerHTML = '<div class="muted">Running...</div>';
      try {
        const res = await api('/api/admin/auto-assign', { method:'POST', body: JSON.stringify({ mode, teacherId, dryRun }) });
        const r = res.result || {};
        box.innerHTML = `<div class="card-title">${dryRun ? 'Dry Run Preview' : 'Auto-Assign Result'}</div>
          <div class="profile-stats" style="margin-top:8px">${CC.profileStat('🔗', r.created || 0, dryRun?'Would Create':'Created')}${CC.profileStat('⚙️', r.mode || mode, 'Mode')}</div>
          ${(r.sample && r.sample.length) ? `<div class="small-note" style="margin-top:8px">Sample: ${CC.escapeHtml(r.sample.slice(0,8).map(x=>`${x.teacherId}->${x.studentId}`).join(', '))}</div>` : '<div class="small-note" style="margin-top:8px">No new mappings needed.</div>'}`;
        if (!dryRun) { CC.toast('Auto-assignment completed.', 'success'); renderAdmin(); }
      } catch (e) { box.innerHTML = `<div class="alert danger">${CC.escapeHtml(e.message || 'Failed')}</div>`; }
    }
    const dry = CC.byId('aa-dry'); if (dry) dry.onclick = () => runAutoAssign(true);
    const runBtn = CC.byId('aa-run'); if (runBtn) runBtn.onclick = () => runAutoAssign(false);

    const cfgSave = CC.byId('cfg-save');
    if (cfgSave) cfgSave.onclick = async () => {
      try {
        await api('/api/admin/automation/config', { method:'POST', body: JSON.stringify({
          lowAttendanceThreshold: Number(CC.byId('cfg-th').value || 75),
          dueSoonDays: Number(CC.byId('cfg-due').value || 2),
          applicationDeadlineDays: Number(CC.byId('cfg-dead').value || 3),
          autoBackup: CC.byId('cfg-bk').value === 'true'
        })});
        CC.toast('Automation config updated (runtime).', 'success');
      } catch (e) { CC.toast(e.message || 'Failed to save config', 'error'); }
    };

    CC.qsa('[data-export]').forEach(btn => btn.onclick = async () => {
      const name = btn.dataset.export;
      try {
        const token = CCApi.getToken();
        const res = await fetch(`/api/reports/export/${encodeURIComponent(name)}?format=csv`, { headers: token ? { 'Authorization': 'Bearer ' + token } : {} });
        if (!res.ok) throw new Error('Export failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${name}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 1000);
        CC.toast('Export downloaded.', 'success');
      } catch (e) { CC.toast(e.message || 'Export failed', 'error'); }
    });
  }

  window.CCAutomation = { renderAdmin };
})();
