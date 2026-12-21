const jwt = require('jsonwebtoken');
const config = require('../config/env');
const ApiError = require('../utils/apiError');
const { get } = require('../../db');

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, username: user.username, role: user.role, name: user.name, ref_id: user.ref_id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}
function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, username: user.username, type: 'refresh' }, config.jwtSecret, { expiresIn: config.jwtRefreshExpiresIn });
}

async function auth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : (req.query && req.query.token) || null;
  if (!token) return next(new ApiError(401, 'Authentication required'));
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (payload.type === 'refresh') return next(new ApiError(401, 'Invalid token type'));
    req.user = { id: payload.sub, username: payload.username, role: payload.role, name: payload.name, ref_id: payload.ref_id };
    const dbUser = await get('SELECT id, username, role, is_active FROM users WHERE username = ?', [payload.username]);
    if (!dbUser || dbUser.is_active === 0) return next(new ApiError(401, 'User no longer active'));
    next();
  } catch {
    next(new ApiError(401, 'Invalid or expired token'));
  }
}

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(new ApiError(403, 'Forbidden'));
    next();
  };
}

module.exports = { auth, requireRole, signAccessToken, signRefreshToken };
