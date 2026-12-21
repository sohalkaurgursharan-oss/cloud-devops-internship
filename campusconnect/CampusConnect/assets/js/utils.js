(function () {
  window.CC = window.CC || {};
  CC._charts = CC._charts || [];

  CC.escapeHtml = function (str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  CC.formatDate = function (dateStr) {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
  };

  CC.formatDateTime = function (dateStr) {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleString("en-IN", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  CC.todayISO = function () {
    return new Date().toISOString().slice(0, 10);
  };

  CC.uid = function (prefix) {
    return prefix + Math.random().toString(36).slice(2, 8).toUpperCase() + Date.now().toString().slice(-4);
  };

  // Generate next sequential ID for a collection using a consistent prefix/series.
  // opts: { pad, start, yearly, year, prefixOverride }
  CC.nextId = function (collection, prefix, pad = 3, opts = {}) {
    try {
      const items = (window.CCStorage && CCStorage.getAll) ? CCStorage.getAll(collection) : [];
      let pfx = opts.prefixOverride || prefix;
      if (opts.yearly) pfx = (opts.prefixOverride || prefix) + String(opts.year || new Date().getFullYear());
      // For student-like IDs (STU + year + seq), infer dominant existing prefix to keep series consistent
      if (opts.inferPrefix) {
        const counts = {};
        (items || []).forEach(it => {
          const id = String((it && it.id) || '');
          const m = id.match(/^([A-Za-z]+[0-9]{4,})(\d+)$/);
          if (m && id.toUpperCase().startsWith(String(prefix).toUpperCase())) counts[m[1].toUpperCase()] = (counts[m[1].toUpperCase()] || 0) + 1;
        });
        const best = Object.keys(counts).sort((a,b)=>counts[b]-counts[a] || b.localeCompare(a))[0];
        if (best) pfx = best;
      }
      const esc = pfx.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('^' + esc + '(\\d+)$', 'i');
      let max = opts.start ? (opts.start - 1) : 0;
      let width = pad;
      (items || []).forEach(it => {
        const id = String((it && it.id) || '');
        const m = id.match(re);
        if (m) {
          const n = parseInt(m[1], 10);
          if (Number.isFinite(n) && n > max) max = n;
          if (m[1].length > width) width = m[1].length;
        }
      });
      const next = String(max + 1).padStart(width, '0');
      return pfx + next;
    } catch (_) {
      return prefix + String(Date.now()).slice(-6);
    }
  };

  CC.debounce = function (fn, wait = 250) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  };

  CC.toast = function (message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const icons = { success: "✓", error: "✕", warning: "!", warn: "!", info: "i" };
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.innerHTML = `<span class="toast-icon" aria-hidden="true">${icons[type] || icons.info}</span><span>${CC.escapeHtml(message)}</span>`;
    container.appendChild(t);
    setTimeout(() => {
      t.style.opacity = "0";
      t.style.transform = "translateY(-6px)";
      setTimeout(() => t.remove(), 250);
    }, 3200);
  };

  CC.confirmDialog = function (message) {
    return new Promise((resolve) => {
      const root = document.getElementById("modal-root");
      root.innerHTML = `
        <div class="modal-backdrop" id="confirm-backdrop">
          <div class="modal" role="dialog" aria-modal="true">
            <div class="modal-header"><h3>Confirm Action</h3></div>
            <div class="modal-body"><p>${CC.escapeHtml(message)}</p></div>
            <div class="modal-footer">
              <button class="btn btn-outline" id="confirm-cancel">Cancel</button>
              <button class="btn btn-danger" id="confirm-ok">Confirm</button>
            </div>
          </div>
        </div>`;
      const close = (val) => { root.innerHTML = ""; resolve(val); };
      root.querySelector("#confirm-cancel").onclick = () => close(false);
      root.querySelector("#confirm-ok").onclick = () => close(true);
      root.querySelector("#confirm-backdrop").onclick = (e) => { if (e.target.id === "confirm-backdrop") close(false); };
    });
  };

  CC.openModal = function ({ title, bodyHtml, footerHtml, onMount }) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3>${CC.escapeHtml(title || "")}</h3>
            <button class="icon-btn" id="modal-close" aria-label="Close">&times;</button>
          </div>
          <div class="modal-body">${bodyHtml || ""}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
        </div>
      </div>`;
    const close = () => { root.innerHTML = ""; };
    root.querySelector("#modal-close").onclick = close;
    root.querySelector("#modal-backdrop").onclick = (e) => { if (e.target.id === "modal-backdrop") close(); };
    if (CC.initPasswordToggles) CC.initPasswordToggles(root);
    if (onMount) onMount(close, root);
    return close;
  };

  CC.closeModal = function () {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  };

  CC.percent = function (part, total) {
    if (!total) return 0;
    return Math.round((part / total) * 100);
  };

  CC.badge = function (text, type = "muted") {
    return `<span class="badge badge-${type}">${CC.escapeHtml(text)}</span>`;
  };

  CC.statusBadge = function (status) {
    const map = {
      Present: "success", Active: "success", Available: "success", Selected: "success",
      Absent: "danger", Rejected: "danger", Issued: "warning", "Under Review": "warning",
      Applied: "info", Shortlisted: "info", "Interview Scheduled": "info"
    };
    return CC.badge(status, map[status] || "muted");
  };

  CC.byId = (id) => document.getElementById(id);
  CC.qs = (sel, root = document) => root.querySelector(sel);
  CC.qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  CC.emptyState = function (title, subtitle, icon = "📂") {
    return `<div class="empty-state"><div class="icon">${icon}</div><h3>${CC.escapeHtml(title || "No data found")}</h3><p>${CC.escapeHtml(subtitle || "Try adjusting your filters or add new records.")}</p></div>`;
  };

  CC.loadingState = function (label = "Loading data...") {
    return `<div class="card"><div class="skeleton skeleton-line" style="width:40%"></div><div class="skeleton skeleton-line" style="width:70%"></div><div class="skeleton skeleton-line" style="width:55%"></div><p class="muted" style="margin-top:10px">${CC.escapeHtml(label)}</p></div>`;
  };

  CC.required = function (value) {
    return value !== null && value !== undefined && String(value).trim() !== "";
  };

  CC.destroyCharts = function () {
    (CC._charts || []).forEach(c => { try { c.destroy(); } catch (_) {} });
    CC._charts = [];
  };

  CC.setContent = function (html) {
    CC.destroyCharts();
    const content = document.getElementById("content");
    if (content) { content.innerHTML = html; if (CC.initPasswordToggles) CC.initPasswordToggles(content); }
  };

  CC.setPageTitle = function (title) {
    const el = document.getElementById("page-title");
    if (el) el.textContent = title;
    document.title = `CampusConnect | ${title}`;
  };

  CC.setBreadcrumbs = function (items) {
    const el = document.getElementById("breadcrumbs");
    if (!el) return;
    const list = Array.isArray(items) ? items : [];
    el.innerHTML = list.map((it, i) => `<span>${CC.escapeHtml(it)}</span>${i < list.length - 1 ? ' <span aria-hidden="true">/</span> ' : ''}`).join("");
  };

  CC.progressRing = function (pct, label) {
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const fill = p < 60 ? 'var(--danger)' : (p < 75 ? 'var(--warning)' : 'var(--success)');
    return `<div class="progress-ring" style="--pct:${p};--fill:${fill}" role="img" aria-label="${CC.escapeHtml(label || 'Progress')} ${p}%"><span>${p}%</span></div>`;
  };

  CC.initTheme = function () {
    const saved = localStorage.getItem('cc_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    return theme;
  };

  CC.toggleTheme = function () {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('cc_theme', next);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = next === 'dark' ? '☀️' : '🌙';
    return next;
  };

  CC.downloadBlob = function (filename, content, type = 'text/plain') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  CC.initPasswordToggles = function (root = document) {
    root.querySelectorAll('.password-toggle').forEach(btn => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', () => {
        const input = root.querySelector('#' + btn.dataset.target) || btn.parentElement.querySelector('input');
        if (!input) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.textContent = show ? '🙈' : '👁';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        btn.setAttribute('title', show ? 'Hide password' : 'Show password');
      });
    });
  };

  CC.makeChart = function (canvasId, config) {
    const el = document.getElementById(canvasId);
    if (!el || !window.Chart) return null;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    Chart.defaults.color = isDark ? '#cbd5e1' : '#475569';
    Chart.defaults.borderColor = isDark ? '#334155' : '#e2e8f0';
    const chart = new Chart(el, config);
    CC._charts.push(chart);
    return chart;
  };

  CC.initials = function (name, fallback = "?") {
    const s = String(name || "").trim();
    if (!s) return fallback;
    const parts = s.split(/\s+/).filter(Boolean);
    return parts.map(p => p[0]).slice(0, 2).join("").toUpperCase() || fallback;
  };

  CC.kv = function (label, value, empty = "-") {
    const v = (value === null || value === undefined || value === "") ? empty : value;
    return `<div class="kv-row"><div class="k">${CC.escapeHtml(label)}</div><div class="v">${CC.escapeHtml(String(v))}</div></div>`;
  };

  CC.profileHero = function ({ name, id, subtitle, badgesHtml = "", meta = [], avatarClass = "avatar-xl", iconText }) {
    const metaHtml = (meta || []).map(m => `<div class="meta-item"><span class="label">${CC.escapeHtml(m.label||'')}</span><span class="value">${m.html || CC.escapeHtml(String(m.value ?? '-'))}</span></div>`).join("");
    return `<div class="profile-hero">
      <div class="profile-hero-main">
        <div class="profile-identity">
          <div class="brand-mark ${avatarClass}">${CC.escapeHtml(iconText || CC.initials(name, id || '?'))}</div>
          <div class="profile-title">
            <h2>${CC.escapeHtml(name || 'Profile')}</h2>
            <div class="profile-subtitle">${subtitle || ''}</div>
          </div>
        </div>
        <div class="profile-badges">${badgesHtml}</div>
      </div>
      ${metaHtml ? `<div class="profile-meta-grid">${metaHtml}</div>` : ''}
    </div>`;
  };

  CC.profileStat = function (icon, num, label) {
    return `<div class="profile-stat"><div class="icon">${icon||'•'}</div><div><div class="num">${CC.escapeHtml(String(num ?? 0))}</div><div class="lbl">${CC.escapeHtml(label||'')}</div></div></div>`;
  };

  try { CC.initTheme(); } catch (_) {}
})();
