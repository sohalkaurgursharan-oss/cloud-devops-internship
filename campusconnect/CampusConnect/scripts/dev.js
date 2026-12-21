const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');

const root = path.join(__dirname, '..');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const isWin = process.platform === 'win32';
const port = Number(process.env.PORT || 3000);
const uiPort = Number(process.env.DEV_UI_PORT || 3001);

function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { cwd: root, stdio: 'inherit', shell: isWin, ...opts });
  child.on('exit', (code) => {
    if (opts.exitOnFail && code && code !== 0) process.exit(code);
  });
  child.on('error', (err) => {
    console.error('[dev] spawn error:', err.message);
  });
  return child;
}

function waitForPort(targetPort, host = '127.0.0.1', timeoutMs = 60000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    (function check() {
      const socket = net.connect(targetPort, host);
      socket.once('connect', () => { socket.destroy(); resolve(); });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) return reject(new Error(`Timeout waiting for port ${targetPort}`));
        setTimeout(check, 400);
      });
    })();
  });
}

async function main() {
  const hasDeps = fs.existsSync(path.join(root, 'node_modules')) && fs.existsSync(path.join(root, 'node_modules', 'express'));
  if (!hasDeps) {
    console.log('[dev] Installing dependencies (npm install)...');
    const inst = spawnSync(npmCmd, ['install'], { cwd: root, stdio: 'inherit', shell: false });
    if (inst.status !== 0) process.exit(inst.status || 1);
  }
  console.log('[dev] Starting automated dev environment (build watch + server auto-restart + browser reload)...');
  console.log(`[dev] App: http://localhost:${port} | Dev UI (auto-reload proxy): http://localhost:${uiPort}`);

  // Initial build
  await new Promise((resolve, reject) => {
    const b = spawn(process.execPath, [path.join('scripts', 'build.js')], { cwd: root, stdio: 'inherit', shell: false });
    b.on('error', reject);
    b.on('exit', (code) => code === 0 ? resolve() : reject(new Error('Initial build failed')));
  });

  const procs = [];
  const buildWatch = run(process.execPath, [path.join('scripts', 'build.js'), '--watch'], { env: { ...process.env } });
  procs.push(buildWatch);

  // nodemon watches backend and dist output
  const nodemonArgs = [
    'nodemon',
    '--quiet',
    '--watch', 'server.js',
    '--watch', 'db.js',
    '--watch', 'src',
    '--watch', 'scripts',
    '--watch', 'dist',
    '--ext', 'js,json,html,css',
    '--delay', '300ms',
    'server.js'
  ];
  const server = run(npxCmd, nodemonArgs, { env: { ...process.env, PORT: String(port) } });
  procs.push(server);

  // browser-sync proxies app for frontend auto-reload when dist changes
  try {
    await waitForPort(port);
    const bsArgs = [
      'browser-sync', 'start',
      '--proxy', `localhost:${port}`,
      '--port', String(uiPort),
      '--files', 'dist/**/*',
      '--no-open',
      '--no-ui',
      '--reload-delay', '300'
    ];
    const bs = run(npxCmd, bsArgs, { env: process.env });
    procs.push(bs);
  } catch (e) {
    console.warn('[dev] BrowserSync auto-reload not started:', e.message);
    console.warn('[dev] Server still running with nodemon + build watch. Open http://localhost:' + port);
  }

  function shutdown() {
    console.log('\n[dev] Shutting down...');
    procs.forEach(p => { try { if (!p.killed) p.kill('SIGINT'); } catch (_) {} });
    setTimeout(() => process.exit(0), 300);
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch(err => { console.error(err); process.exit(1); });
