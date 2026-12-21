const fs = require('fs');
const path = require('path');
require('dotenv').config();
const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/restore.js <backup-file-name-or-path>'); process.exit(1); }
const src = path.isAbsolute(file) ? file : path.resolve('./backups', file);
const dbPath = path.resolve(process.env.DB_PATH || './campusconnect.db');
if (!fs.existsSync(src)) { console.error('Backup not found:', src); process.exit(1); }
fs.copyFileSync(src, dbPath);
console.log('Restored database from', src, 'to', dbPath);
