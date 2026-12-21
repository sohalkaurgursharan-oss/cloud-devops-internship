(function () {
  const TOKEN_KEY = 'cc_token';
  const REFRESH_KEY = 'cc_refresh_token';
  function getToken() { return localStorage.getItem(TOKEN_KEY); }
  function setToken(t) { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); }
  function getRefreshToken() { return localStorage.getItem(REFRESH_KEY); }
  function setRefreshToken(t) { if (t) localStorage.setItem(REFRESH_KEY, t); else localStorage.removeItem(REFRESH_KEY); }
  function withToken(url) {
    if (!url) return url;
    const t = getToken();
    if (!t) return url;
    if (url.startsWith('/api/uploads/') || url.startsWith('/api/student-assignments/') || url.startsWith('/api/documents/')) return url + (url.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(t);
    return url;
  }
  async function request(path, options = {}, retry = true) {
    const headers = Object.assign({}, options.headers !== undefined ? options.headers : { 'Content-Type': 'application/json' });
    const token = getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(path, { ...options, headers });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
    if (res.status === 401 && retry && getRefreshToken() && !path.includes('/api/auth/login') && !path.includes('/api/auth/refresh')) {
      try {
        const r = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: getRefreshToken() }) });
        const rd = await r.json();
        if (r.ok && (rd.token || rd.accessToken)) { setToken(rd.token || rd.accessToken); return request(path, options, false); }
      } catch (_) {}
      setToken(null); setRefreshToken(null); localStorage.removeItem('cc_session');
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || ('Request failed: ' + res.status);
      const err = new Error(msg); err.status = res.status; err.data = data; throw err;
    }
    return data;
  }
  window.CCApi = {
    getToken, setToken, getRefreshToken, setRefreshToken, request, withToken,
    get: (p) => request(p),
    post: (p, body) => request(p, { method: 'POST', body: JSON.stringify(body) }),
    put: (p, body) => request(p, { method: 'PUT', body: JSON.stringify(body) }),
    patch: (p, body) => request(p, { method: 'PATCH', body: JSON.stringify(body) }),
    del: (p) => request(p, { method: 'DELETE' }),
    upload: (p, formData) => request(p, { method: 'POST', headers: {}, body: formData })
  };
})();
