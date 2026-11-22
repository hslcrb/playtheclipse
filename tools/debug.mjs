import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve('dist');
const port = 8777;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.jar': 'application/java-archive', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(r => server.listen(port, '127.0.0.1', r));

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CERR', m.text()); });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__ptcReady === true, { timeout: 20000 });
const rows = await page.evaluate(() => Array.from(document.querySelectorAll('.tree-row')).map(r => r.textContent));
console.log('rows', JSON.stringify(rows));
const r = await page.evaluate(() => {
  try {
    window.__ptc.openFileByPath('HelloJava/src/HelloWasm.java');
    return { ok: true, size: window.__ptc.state.editors.size, tabs: document.querySelectorAll('.ed-tab').length, area: document.querySelector('#editor-area').innerHTML.slice(0, 300) };
  } catch (e) { return { ok: false, err: String(e && e.stack || e) }; }
});
console.log('direct call', JSON.stringify(r));
const r2 = await page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('.tree-row'));
  const row = rows.find(x => x.textContent.includes('StudentReport'));
  if (!row) return 'no row';
  row.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  return { tabs: document.querySelectorAll('.ed-tab').length, editors: window.__ptc.state.editors.size };
});
console.log('event dispatch', JSON.stringify(r2));
await page.screenshot({ path: 'shots/debug.png' });
await browser.close();
server.close();
