// Verifies the deployed GitHub Pages site end to end in headless Chromium.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const url = process.argv[2] || 'https://hslcrb.github.io/playtheclipse/';
const outDir = path.resolve(process.argv[3] || 'shots-live');
fs.mkdirSync(outDir, { recursive: true });
const logPath = path.join(outDir, 'log.txt');
const log = (m) => { fs.appendFileSync(logPath, m + '\n'); console.log(m); };
fs.writeFileSync(logPath, '');

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
const responses = [];
page.on('pageerror', e => { errors.push('PAGEERROR ' + (e && e.message || e)); log('PAGEERROR ' + (e && e.message || e)); });
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { errors.push('CONSOLE ' + m.text()); log('CONSOLE-ERR ' + m.text()); } });
page.on('response', r => { if (r.url().startsWith(url)) responses.push(r.status() + ' ' + r.url()); });

const steps = [];
async function step(name, fn) {
  const t0 = Date.now();
  log('START ' + name);
  try {
    await fn();
    steps.push({ name, ok: true, ms: Date.now() - t0 });
    log(`OK ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    steps.push({ name, ok: false, ms: Date.now() - t0, error: String(e && e.message || e) });
    log(`FAIL ${name}: ${e && e.message || e}`);
    await page.screenshot({ path: path.join(outDir, 'fail-' + steps.length + '.png') }).catch(() => {});
  }
}
const shot = (n) => page.screenshot({ path: path.join(outDir, n) });

await step('live page loads', async () => {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.__ptcReady === true, null, { timeout: 30000 });
  await page.waitForTimeout(400);
  await shot('20-live-welcome.png');
});

await step('live Java compile and run', async () => {
  await page.locator('[data-path="HelloJava/src/HelloWasm.java"]').dblclick();
  await page.waitForSelector('.ed-tab.active', { timeout: 10000 });
  await page.keyboard.press('Control+F11');
  await page.waitForFunction(() => {
    const t = document.querySelector('.b-view[data-view=console] .console');
    return t && /1부터 10까지의 합: 55/.test(t.textContent);
  }, null, { timeout: 240000 });
  await page.evaluate(() => window.__ptc.setBottomView('console'));
  await page.waitForTimeout(300);
  await shot('21-live-java.png');
});

await step('live JDBC report', async () => {
  await page.locator('[data-path="HelloJava/src/StudentReport.java"]').dblclick();
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+F11');
  await page.waitForFunction(() => {
    const t = document.querySelector('.b-view[data-view=console] .console');
    return t && /Oracle Student DB 연결 성공/.test(t.textContent);
  }, null, { timeout: 240000 });
  await page.evaluate(() => window.__ptc.setBottomView('console'));
  await page.waitForTimeout(300);
  await shot('22-live-jdbc.png');
});

await step('live SQL in the scrapbook', async () => {
  await page.locator('.persp-tab[data-persp=db]').click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__ptc.openScrapbook('SELECT DEPTNO, COUNT(*) AS CNT, ROUND(AVG(SAL),2) AS AVG_SAL FROM EMP GROUP BY DEPTNO ORDER BY DEPTNO;'));
  await page.waitForTimeout(500);
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => {
    const g = document.querySelector('.scrap-results .grid');
    return g && /AVG_SAL/.test(g.textContent);
  }, null, { timeout: 240000 });
  await page.waitForTimeout(300);
  await shot('23-live-sql.png');
});

await step('live JSP and servlet on Tomcat', async () => {
  await page.locator('.persp-tab[data-persp=jee]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-cmd=run-server]').click();
  await page.waitForFunction(() => window.__ptc.state.server.running === true, null, { timeout: 30000 });
  await page.evaluate(() => window.__ptc.runWebFile('StudentWeb/WebContent/students.jsp'));
  await page.waitForFunction(() => {
    const f = document.querySelector('.editor-host.active .web-frame');
    return f && f.srcdoc && /JSP 학생 목록/.test(f.srcdoc);
  }, null, { timeout: 240000 });
  await page.waitForTimeout(300);
  await shot('24-live-jsp.png');
  await page.evaluate(() => window.__ptc.navigateWeb('http://localhost:8080/app/student?dept=빅데이터'));
  await page.waitForFunction(() => {
    const f = document.querySelector('.editor-host.active .web-frame');
    return f && /학생 명단 \(Servlet/.test(f.srcdoc);
  }, null, { timeout: 240000 });
  await page.waitForTimeout(300);
  await shot('25-live-servlet.png');
});

const summary = { url, steps, errors, responses: responses.slice(0, 40), shots: fs.readdirSync(outDir).sort() };
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(summary, null, 2));
log('SUMMARY ' + JSON.stringify({ ok: steps.every(s => s.ok), errors: errors.length }));
await browser.close();
process.exit(steps.every(s => s.ok) && errors.length === 0 ? 0 : 1);
