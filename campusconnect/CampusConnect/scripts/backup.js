const fs = require('fs');
const path = require('path');
require('dotenv').config();
const dbPath = path.resolve(process.env.DB_PATH || './campusconnect.db');
const outDir = path.resolve('./backups');
if (!fs.existsSync(dbPath)) { console.error('Database not found:', dbPath); process.exit(1); }
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const name = `backup-${Date.now()}.db`;
fs.copyFileSync(dbPath, path.join(outDir, name));
console.log('Backup created:', path.join(outDir, name));
