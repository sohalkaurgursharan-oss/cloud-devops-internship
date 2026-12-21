const { spawnSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const isWin = process.platform === 'win32';

function runSync(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: isWin });
  if (r.error) { console.error('[run] Failed:', r.error.message); process.exit(1); }
  if (r.status !== 0) process.exit(r.status || 1);
}

function hasDeps() {
  return fs.existsSync(path.join(root, 'node_modules')) && fs.existsSync(path.join(root, 'node_modules', 'express'));
}

if (!hasDeps()) {
  console.log('[run] Installing dependencies (npm install)...');
  runSync(npmCmd, ['install']);
}

console.log('[run] Building project (npm run build)...');
runSync(npmCmd, ['run', 'build']);

console.log('[run] Starting CampusConnect server...');
const child = spawn(process.execPath, ['server.js'], { cwd: root, stdio: 'inherit', shell: false, env: process.env });
child.on('exit', (code) => process.exit(code || 0));
