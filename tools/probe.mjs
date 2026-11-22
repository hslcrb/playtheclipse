import { chromium } from 'playwright';

const url = process.argv[2];
const out = process.argv[3];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
const consoleLines = [];
const errors = [];
page.on('console', m => consoleLines.push(m.location().url.split('/').pop() + ' :: ' + m.text()));
page.on('pageerror', e => errors.push(String(e && e.message || e)));
page.on('requestfailed', r => consoleLines.push('REQFAIL ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
let res = null;
for (let i = 0; i < 240; i++) {
  res = await page.evaluate(() => window.__result || null).catch(() => null);
  if (res && res.done) break;
  await page.waitForTimeout(500);
}
if (out) await page.screenshot({ path: out, fullPage: true });
console.log(JSON.stringify({ result: res, log: await page.evaluate(() => window.__log || []), console: consoleLines, errors }, null, 1));
await browser.close();
