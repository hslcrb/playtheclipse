import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const [rootArg, pagePath, shotPath, waitFlag] = process.argv.slice(2);
const root = rootArg || process.cwd();
const port = 8000 + Math.floor(Math.random() * 900);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.jar': 'application/java-archive', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.zip': 'application/zip' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!path.resolve(file).startsWith(path.resolve(root))) { res.writeHead(403); return res.end('no'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const head = { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = Number(m[1]); const end = m[2] ? Number(m[2]) : st.size - 1;
        res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
    }
    res.writeHead(200, { ...head, 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
  });
});
await new Promise(r => server.listen(port, '127.0.0.1', r));

const browser = await chromium.launch({ executablePath: process.env.PTC_BROWSER || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-features=SharedArrayBuffer'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const consoleLines = [];
const errors = [];
page.on('console', m => consoleLines.push(m.type() + ' :: ' + m.text()));
page.on('pageerror', e => errors.push(String((e && e.stack) || e)));
page.on('response', r => { const u=r.url(); if(/wasm|cj3|lts|cheerpj/i.test(u)) consoleLines.push('RESP ' + r.status() + ' ' + u); });
page.on('requestfailed', r => consoleLines.push('REQFAIL ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
let res = null;
const seconds = Number(waitFlag || 120);
for (let i = 0; i < seconds * 2; i++) {
  res = await page.evaluate(() => window.__result || null).catch(() => null);
  if (res && res.done) break;
  await page.waitForTimeout(500);
}
await page.waitForTimeout(500);
if (shotPath) await page.screenshot({ path: shotPath, fullPage: false });
const log = await page.evaluate(() => window.__log || []).catch(() => []);
console.log(JSON.stringify({ result: res, log, console: consoleLines.slice(-60), errors }, null, 1));
await browser.close();
server.close();
