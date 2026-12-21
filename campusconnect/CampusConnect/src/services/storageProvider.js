const fs = require('fs');
const path = require('path');
const config = require('../config/env');

function ensureDir() { if (!fs.existsSync(config.uploadDir)) fs.mkdirSync(config.uploadDir, { recursive: true }); }
function resolve(filename) { return path.join(config.uploadDir, path.basename(filename)); }
function exists(filename) { return fs.existsSync(resolve(filename)); }
function remove(filename) { try { fs.unlinkSync(resolve(filename)); } catch (_) {} }
function url(filename) { return `/api/uploads/${encodeURIComponent(path.basename(filename))}`; }

module.exports = { ensureDir, resolve, exists, remove, url, dir: () => config.uploadDir };
