(function () {
  const COLLECTIONS = ['students','faculty','departments','courses','attendance','books','internships','applications','notices','events','teachers','student_progress','teacher_assignments','student_assignments','admission_applications','teacher_recruitment_applications','timetable_slots','exams','exam_results','leave_requests','fee_records','messages','document_vault','event_rsvps'];
  const cache = {};
  let initialized = false;

  function getLocalUser() {
    try { return JSON.parse(localStorage.getItem('cc_session')); } catch { return null; }
  }

  function collectionsForUser() {
    const user = getLocalUser() || (window.CCAuth && CCAuth.currentUser && CCAuth.currentUser());
    const role = user && user.role;
    if (role === 'student') return COLLECTIONS.filter(n => !['teachers','teacher_assignments','admission_applications','teacher_recruitment_applications'].includes(n));
    if (['faculty','teacher','hod'].includes(role)) return COLLECTIONS.filter(n => !['admission_applications','teacher_recruitment_applications','fee_records'].includes(n));
    return COLLECTIONS;
  }

  async function init(force = false) {
    // If no token, cannot load server data; but app flow will show login
    if (!CCApi.getToken()) { initialized = false; return; }
    if (initialized && !force) return;
    await refreshAll();
    initialized = true;
  }

  async function refreshAll() {
    const names = collectionsForUser();
    const results = await Promise.allSettled(names.map(name => CCApi.get('/api/collections/' + name).then(d => [name, d])));
    results.forEach((r, i) => {
      const name = names[i];
      if (r.status === 'fulfilled') {
        const data = r.value[1];
        if (Array.isArray(data)) cache[name] = data;
        else if (data && Array.isArray(data.items)) cache[name] = data.items;
        else cache[name] = [];
      } else {
        // Don't break app bootstrap for forbidden/unavailable collections; keep existing cache or empty
        if (!Array.isArray(cache[name])) cache[name] = [];
      }
    });
  }

  async function refresh(name) {
    if (!COLLECTIONS.includes(name)) return;
    try {
      const data = await CCApi.get('/api/collections/' + name);
      cache[name] = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);
    } catch (e) {
      if (!Array.isArray(cache[name])) cache[name] = [];
      if (e && e.status !== 403) throw e;
    }
  }

  async function reset() {
    // Admin-only server reset not fully implemented; fallback: refresh (shared DB)
    await refreshAll();
  }

  function get(name) { return cache[name] || null; }
  function set(name, value) { cache[name] = value; return value; }
  function getAll(name) { return Array.isArray(cache[name]) ? cache[name] : []; }
  function getById(name, id) { return getAll(name).find(item => item.id === id) || null; }

  // Sync-looking wrappers for compatibility, but perform async API ops in background and update cache optimistically
  function add(name, item) {
    const items = getAll(name);
    items.unshift(item);
    cache[name] = items;
    CCApi.post('/api/collections/' + name, item).then(saved => {
      const idx = getAll(name).findIndex(i => i.id === item.id);
      if (idx !== -1 && saved) { cache[name][idx] = saved; }
    }).catch(e => { console.error(e); CC.toast(e.message, 'error'); refresh(name); });
    return item;
  }

  function update(name, id, updates) {
    const items = getAll(name);
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...updates };
    cache[name] = items;
    CCApi.put('/api/collections/' + name + '/' + encodeURIComponent(id), updates).then(saved => {
      const i = getAll(name).findIndex(x => x.id === id);
      if (i !== -1 && saved) cache[name][i] = saved;
    }).catch(e => { console.error(e); CC.toast(e.message, 'error'); refresh(name); });
    return items[idx];
  }

  function remove(name, id) {
    cache[name] = getAll(name).filter(i => i.id !== id);
    CCApi.del('/api/collections/' + name + '/' + encodeURIComponent(id)).catch(e => { console.error(e); CC.toast(e.message, 'error'); refresh(name); });
    return true;
  }

  function upsert(name, id, record) {
    const existing = getById(name, id);
    if (existing) return update(name, id, record);
    return add(name, record);
  }

  window.CCStorage = { init, reset, refresh, refreshAll, get, set, getAll, getById, add, update, remove, upsert, DATA_FILES: {} };
})();
