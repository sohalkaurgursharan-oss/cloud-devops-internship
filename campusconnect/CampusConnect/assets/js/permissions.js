(function () {
  const ROLE_ORDER = ['admin', 'hod', 'teacher', 'faculty', 'student'];

  function renderAdmin() {
    if (!CCAuth.requireRole(["admin"])) return;
    CC.setPageTitle("Roles & Powers");
    if (CC.setBreadcrumbs) CC.setBreadcrumbs(["Admin", "Roles & Powers"]);
    CC.setContent(`<div class="card section"><p class="muted">Loading role permissions…</p></div>`);

    (async () => {
      let data;
      try {
        data = await CCApi.get('/api/auth/permissions');
      } catch (e) {
        CC.setContent(`<div class="card alert danger"><strong>Unable to load role permissions.</strong><p class="muted">${CC.escapeHtml(e.message || 'Please try again.')}</p></div>`);
        return;
      }
      const roles = data.roles || {};
      const ordered = ROLE_ORDER.filter(k => roles[k]).concat(Object.keys(roles).filter(k => !ROLE_ORDER.includes(k)));
      const powerIds = [];
      ordered.forEach(k => (roles[k].powers || []).forEach(p => { if (!powerIds.includes(p.id)) powerIds.push(p.id); }));
      const labelFor = (id) => {
        for (const k of ordered) {
          const found = (roles[k].powers || []).find(p => p.id === id);
          if (found) return found.label;
        }
        return id;
      };
      const signs = { admin: '🛡️', hod: '🎓', teacher: '🧑‍🏫', faculty: '👩‍🏫', student: '📚' };

      const cards = ordered.map(k => {
        const r = roles[k];
        return `<div class="info-card">
          <h4>${signs[k] || '•'} ${CC.escapeHtml(r.label || k)}</h4>
          <p class="muted">${CC.escapeHtml(r.description || '')}</p>
          <div class="chip-list" style="margin-top:10px">${(r.powers || []).map(p => `<span class="chip" title="${CC.escapeHtml(p.label)}">${CC.escapeHtml(p.label)}</span>`).join('') || '<span class="muted">No additional powers</span>'}</div>
        </div>`;
      }).join('');

      const matrixHead = ordered.map(k => `<th>${signs[k] || ''} ${CC.escapeHtml((roles[k].label || k).split(' ')[0])}</th>`).join('');
      const matrixRows = powerIds.map(pid => {
        const cells = ordered.map(k => {
          const has = (roles[k].powers || []).some(p => p.id === pid);
          return `<td style="text-align:center">${has ? '<span class="badge success">✓</span>' : '<span class="muted">—</span>'}</td>`;
        }).join('');
        return `<tr><td>${CC.escapeHtml(labelFor(pid))}</td>${cells}</tr>`;
      }).join('');

      CC.setContent(`
        <div class="page-header"><h2>Roles & Powers</h2><button class="btn btn-outline" id="perm-refresh">Refresh</button></div>
        <div class="card section"><p class="muted">Each portal role has its own configured powers. This matrix is enforced by the API (RBAC) and reflected in each role's navigation and profile actions.</p></div>
        <div class="info-grid">${cards}</div>
        <div class="card section" style="margin-top:16px"><div class="card-title">Power Matrix</div>
          <div class="table-wrap"><table><thead><tr><th>Power</th>${matrixHead}</tr></thead><tbody>${matrixRows}</tbody></table></div>
        </div>`);
      CC.byId('perm-refresh').onclick = () => renderAdmin();
    })();
  }

  window.CCPermissions = { renderAdmin };
})();
