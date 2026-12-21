const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const watch = process.argv.includes('--watch');
const noMinify = process.argv.includes('--no-minify');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else copyFile(s, d);
  }
}

function rmDirSafe(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

async function build() {
  const start = Date.now();
  rmDirSafe(dist);
  ensureDir(dist);

  // Static app files
  ['index.html', 'manifest.webmanifest', 'sw.js', 'LICENSE'].forEach(f => {
    const src = path.join(root, f);
    if (fs.existsSync(src)) copyFile(src, path.join(dist, f));
  });

  // Folders
  copyDir(path.join(root, 'assets'), path.join(dist, 'assets'));
  copyDir(path.join(root, 'data'), path.join(dist, 'data'));
  copyDir(path.join(root, 'docs'), path.join(dist, 'docs'));

  // Try to minify CSS/JS with esbuild if available (build step uses NPM tooling)
  let esbuild = null;
  if (!noMinify) { try { esbuild = require('esbuild'); } catch (_) {} }
  if (noMinify) console.log('[build] minification skipped (--no-minify)');
  if (esbuild) {
    const cssFiles = [];
    const jsFiles = [];
    function collect(dir, base = '') {
      if (!fs.existsSync(dir)) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const rel = path.join(base, e.name);
        const full = path.join(dir, e.name);
        if (e.isDirectory()) collect(full, rel);
        else if (e.name.endsWith('.css')) cssFiles.push(rel);
        else if (e.name.endsWith('.js')) jsFiles.push(rel);
      }
    }
    collect(path.join(dist, 'assets'), 'assets');
    for (const rel of cssFiles) {
      try {
        await esbuild.build({
          entryPoints: [path.join(dist, rel)],
          outfile: path.join(dist, rel),
          allowOverwrite: true,
          minify: true,
          bundle: false,
          legalComments: 'none',
          logLevel: 'silent',
        });
      } catch (e) {
        console.warn(`[build] CSS minify skipped for ${rel}: ${e.message}`);
      }
    }
    for (const rel of jsFiles) {
      try {
        await esbuild.build({
          entryPoints: [path.join(dist, rel)],
          outfile: path.join(dist, rel),
          allowOverwrite: true,
          minify: true,
          bundle: false,
          format: 'iife',
          legalComments: 'none',
          logLevel: 'silent',
        });
      } catch (e) {
        console.warn(`[build] JS minify skipped for ${rel}: ${e.message}`);
      }
    }
  } else {
    console.log('[build] esbuild not available, copied assets without minification');
  }

  const ms = Date.now() - start;
  console.log(`[build] dist ready in ${ms}ms`);
}

function startWatch() {
  let chokidar;
  try { chokidar = require('chokidar'); } catch (e) {
    console.error('[build] chokidar not installed. Run npm install.');
    process.exit(1);
  }
  const paths = ['index.html', 'manifest.webmanifest', 'sw.js', 'assets', 'data', 'docs'].map(p => path.join(root, p));
  let timer = null;
  const run = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await build(); console.log('[build] rebuilt after changes'); } catch (e) { console.error('[build] failed', e); }
    }, 150);
  };
  build().then(() => {
    chokidar.watch(paths, { ignoreInitial: true }).on('all', run);
    console.log('[build] watching for changes...');
  }).catch(err => { console.error(err); process.exit(1); });
}

if (watch) startWatch(); else build().catch(err => { console.error(err); process.exit(1); });
