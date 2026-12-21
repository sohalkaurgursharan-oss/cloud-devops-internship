const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

function toInt(v, d) { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; }
function toBool(v, d = false) {
  if (v === undefined || v === null || v === '') return d;
  return String(v).toLowerCase() === 'true' || String(v) === '1';
}

const root = path.join(__dirname, '..', '..');
const config = {
  env: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 3000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'campusconnect-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  dbPath: path.resolve(root, process.env.DB_PATH || './campusconnect.db'),
  uploadDir: path.resolve(root, process.env.UPLOAD_DIR || './uploads'),
  uploadMaxBytes: toInt(process.env.UPLOAD_MAX_BYTES, 10 * 1024 * 1024),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  rateLimitWindowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: toInt(process.env.RATE_LIMIT_MAX, 5000),
  authRateLimitMax: toInt(process.env.AUTH_RATE_LIMIT_MAX, 200),
  logLevel: process.env.LOG_LEVEL || 'info',
  enableSwagger: toBool(process.env.ENABLE_SWAGGER, true),
  enableSse: toBool(process.env.ENABLE_SSE, true),
  databaseClient: process.env.DATABASE_CLIENT || 'sqlite',
  rootDir: root,
};

module.exports = config;
