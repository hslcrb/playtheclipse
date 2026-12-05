// Builds the static site into dist/. No bundler is required: the workbench is
// plain ES modules, so the build copies sources, libraries and documents.
import fs from 'node:fs';
import path from 'node:path';
import { compileHistory, writeHistory } from './tools/build-integrated-history.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// Validate before deleting any existing output.
const history = compileHistory(fs.readFileSync(path.join(root, 'docs/INTEGRATED-HISTORY.md'), 'utf8'));
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

copyDir(path.join(root, 'src/web'), dist);
copyFile(path.join(root, 'vendor/cj4loader.js'), path.join(dist, 'vendor/cj4loader.js'));
copyFile(path.join(root, 'vendor/ptc-host.jar'), path.join(dist, 'vendor/ptc-host.jar'));

for (const doc of ['README.md', 'LICENSE', 'NOTICE.md', 'THIRD-PARTY.md']) {
  const p = path.join(root, doc);
  if (fs.existsSync(p)) copyFile(p, path.join(dist, doc));
}

const version = {
  name: 'PlayTheClipse',
  version: '1.0.0',
  build: new Date().toISOString(),
  compiler: 'Eclipse Compiler for Java 3.26.0',
  jvm: 'CheerpJ 4.3 (Wasm)',
  database: 'Oracle syntax compatible client side engine, seeded with SCOTT and student schema',
  web: 'Tomcat 8.5 compatible browser runtime (JSP translation, servlets, sessions)'
};
fs.writeFileSync(path.join(dist, 'version.json'), JSON.stringify(version, null, 2));
// GitHub Pages: keep Jekyll from touching the output.
fs.writeFileSync(path.join(dist, '.nojekyll'), '');

function sizeOf(dir) {
  let total = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else total += fs.statSync(p).size;
    }
  };
  walk(dir);
  return total;
}

// GitHub Pages serves the docs/ folder of the main branch. Hand written
// documents live in docs/ as well, so they are carried into dist/ before the
// generated site replaces the folder. This keeps DEVLOG.md and ARCHITECTURE.md
// alive across builds.
const docs = path.join(root, 'docs');
const keptDocs = [];
if (fs.existsSync(docs)) {
  for (const name of fs.readdirSync(docs)) {
    if (name.endsWith('.md') && name !== 'README.md') keptDocs.push(name);
  }
  for (const name of keptDocs) copyFile(path.join(docs, name), path.join(dist, name));
}
writeHistory(history, path.join(dist, 'history'));
fs.rmSync(docs, { recursive: true, force: true });
copyDir(dist, docs);

console.log('dist built: ' + (sizeOf(dist) / 1024 / 1024).toFixed(2) + ' MB');
console.log('docs refreshed for GitHub Pages, kept ' + (keptDocs.length ? keptDocs.join(', ') : 'no extra documents'));
