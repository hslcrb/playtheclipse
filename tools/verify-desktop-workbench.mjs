import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createNativeHostFixture } from './native-host-fixture.mjs';

const base = process.env.PTC_URL || 'http://127.0.0.1:8123';
const local = ['127.0.0.1','localhost'].includes(new URL(base).hostname);
const winter = process.env.PTC_DESKTOP_SAMPLE === 'winter';
const bridgeOnly = process.env.PTC_DESKTOP_BRIDGE_QA === '1';
if (bridgeOnly && !local) throw new Error('Use the bridge fixture only on the local build.');

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({ viewport: { width: 1250, height: 780 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('requestfailed', r => console.log('request failed:', r.url(), r.failure()?.errorText));
let fixture;
try {
  if (bridgeOnly) {
    fixture = createNativeHostFixture();
    await page.exposeFunction('nativeCompileFixture', fixture.call);
    // Only the independently loaded GUI runtime is substituted. The actual
    // ECJ compiles the Swing main; assertions cover transfer, not Swing paint.
    await page.route('http://127.0.0.1:8124/vendor/cj4loader.js', route => route.fulfill({
      contentType: 'text/javascript',
      body: `window.cheerpjInit = async () => {};
      window.cheerpOSAddStringFile = (path, data) => { window.lastArchive = {path, bytes: data.length}; };
      window.cheerpjCreateDisplay = (w,h,parent) => { parent.dataset.adapterConnected = [w,h].join(','); };
      window.cheerpjRunMain = async (name,path) => {
        const main = document.getElementById('virtual-display');
        main.dataset.actualClass = name;
        main.dataset.actualJar = path + ':' + window.lastArchive.bytes;
        return 0;
      };`
    }));
  }
  await page.goto(base);
  await page.waitForFunction(() => window.__ptcReady === true);
  if (bridgeOnly) await page.evaluate(() => {
    const host = window.__ptc.state.host;
    host.compileDesktop = async sources => {
      const result = await window.nativeCompileFixture({ mode: 'compile', captureArchive: true, sources });
      return { ...result, ...(result.archiveFixture ? { jar: Uint8Array.from(result.archiveFixture).buffer } : {}) };
    };
  });
  if (winter) {
    const card = page.getByRole('button', { name: /Silent Night/ });
    await card.locator('img').evaluate(async i => { await i.decode(); });
    assert.equal(await card.locator('img').evaluate(i => i.naturalWidth), 800);
    await card.click();
  } else await page.getByRole('button', { name: /가상 데스크톱/ }).click();
  const iframe = page.getByTitle('Java 가상 데스크톱');
  await iframe.waitFor({ timeout: 120000 });
  const child = new URL(await iframe.getAttribute('src'));
  assert.notEqual(child.origin, new URL(base).origin);
  assert.equal(await iframe.getAttribute('sandbox'), 'allow-scripts allow-same-origin');
  const contents = page.frameLocator('iframe[title="Java 가상 데스크톱"]');
  await contents.locator('#virtual-display').waitFor({ timeout: 110000 });
  if (bridgeOnly) {
    assert.equal(await contents.locator('#virtual-display').getAttribute('data-adapter-connected'), '-1,-1');
    assert.equal(await contents.locator('#virtual-display').getAttribute('data-actual-class'), winter ? 'ChristmasTree' : 'SwingDesktopDemo');
    assert.match(await contents.locator('#virtual-display').getAttribute('data-actual-jar'), /^\/str\/desktop-app\.jar:[1-9]\d+/);
  } else {
    await contents.getByText(winter ? 'Silent Night · 겨울 엽서' : 'PlayTheClipse 가상 창', { exact: true }).waitFor({ timeout: 120000 });
    await contents.locator('canvas').first().waitFor({ timeout: 15000 });
  }
  if (winter) {
    assert.ok(await page.evaluate(() => window.__ptc.state.ws.find('WinterPostcard/src/ChristmasTree.java')?.text.includes('public final class ChristmasTree')));
  }
  await page.getByRole('button', { name: 'Java 앱 중지' }).click();
  assert.equal(await iframe.count(), 0);
  assert.deepEqual(errors, []);
  console.log(bridgeOnly ? 'PASS actual ECJ Swing demo archive + cross-origin desktop adapter + stop/release' :
    'PASS actual CheerpJ Java desktop title, canvas and stop');
} finally {
  fixture?.clean();
  await browser.close();
}
