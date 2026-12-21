(function () {
  const SESSION_KEY = "cc_session";

  async function login(role, username, password) {
    const data = await CCApi.post('/api/auth/login', { role, username, password });
    CCApi.setToken(data.token || data.accessToken);
    if (CCApi.setRefreshToken) CCApi.setRefreshToken(data.refreshToken || null);
    localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
    return data.user;
  }

  async function logout() {
    try {
      if (CCApi.getRefreshToken && CCApi.getRefreshToken()) await CCApi.post('/api/auth/logout', { refreshToken: CCApi.getRefreshToken() });
    } catch (_) {}
    CCApi.setToken(null);
    if (CCApi.setRefreshToken) CCApi.setRefreshToken(null);
    localStorage.removeItem(SESSION_KEY);
  }

  function currentUser() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function requireRole(roles) {
    const user = currentUser();
    if (!user) return false;
    return roles.includes(user.role);
  }

  async function validateSession() {
    if (!CCApi.getToken()) return null;
    try {
      const data = await CCApi.get('/api/auth/me');
      if (data && data.user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
        return data.user;
      }
    } catch (e) {
      logout();
    }
    return null;
  }

  window.CCAuth = { login, logout, currentUser, requireRole, validateSession };
})();
