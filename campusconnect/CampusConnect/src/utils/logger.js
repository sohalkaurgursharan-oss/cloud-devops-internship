const fs = require('fs');
const path = require('path');
const config = require('../config/env');

const levels = { error: 0, warn: 1, info: 2, debug: 3 };
const logDir = path.join(config.rootDir, 'logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
const logFile = path.join(logDir, 'app.log');

function should(level) { return (levels[level] ?? 2) <= (levels[config.logLevel] ?? 2); }
function write(level, message, meta = {}) {
  if (!should(level)) return;
  const entry = { ts: new Date().toISOString(), level, message, ...meta };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line); else console.log(line);
  try { fs.appendFileSync(logFile, line + '\n'); } catch (_) {}
}
module.exports = {
  error: (m, meta) => write('error', m, meta),
  warn: (m, meta) => write('warn', m, meta),
  info: (m, meta) => write('info', m, meta),
  debug: (m, meta) => write('debug', m, meta),
};
