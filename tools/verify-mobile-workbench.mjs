// Run on the built site. Set PTC_NATIVE_QA=1 for local verification without the CheerpJ CDN.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createNativeHostFixture } from './native-host-fixture.mjs';

const base = process.env.PTC_URL || 'http://127.0.0.1:8123/';
const native = process.env.PTC_NATIVE_QA === '1';
if (native && !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) {
  throw new Error('Native QA accepts only a trusted localhost test build.');
}
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});

const noDocumentOverflow = async page =>
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Document overflowed the phone width');
const selected = async (page, target) =>
  assert.equal(await page.locator('#shell').getAttribute('data-mobile-pane'), target);
const open = async (page, target) => page.locator('[data-mobile-target="' + target + '"]').tap();

try {
  for (const viewport of [{width: 320, height: 700}, {width: 390, height: 844}, {width: 844, height: 390}]) {
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
    const fixture = native ? createNativeHostFixture() : null;
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      await page.goto(base);
      await page.waitForFunction(() => window.__ptcReady);
      if (fixture) {
        await page.exposeFunction('verifyNativeHost', fixture.call);
        await page.evaluate(() => {
          const host = window.__ptc.state.host;
          let queue = Promise.resolve();
          host.call = req => {
            const next = queue.then(() => window.verifyNativeHost(req));
            queue = next.catch(() => {});
            return next;
          };
        });
      }
      await selected(page,'files');
      await noDocumentOverflow(page);
      if (viewport.width === 320) {
        await page.screenshot({path:'/tmp/ptc-mobile-files-320.png'});
      }

      await page.locator('#view-explorer [data-path="HelloJava/src/HelloWasm.java"]').tap();
      await selected(page,'editor');
      const editor = page.locator('.editor-host.active textarea.ed-input');
      assert.ok(await editor.isVisible());
      await editor.fill((await editor.inputValue()) + '\n// Touch workspace check\n');
      await page.locator('#toolbar [data-cmd="save"]').tap();
      await open(page,'outline');
      assert.ok(await page.locator('#view-outline').isVisible());
      await page.locator('#view-outline .tree-row').getByText('main()', {exact:true}).tap();
      await selected(page,'editor');
      assert.ok((await editor.inputValue()).includes('Touch workspace check'));

      await page.locator('#menubar [data-menu="file"]').tap();
      await page.locator('#menu-popup .menu-entry').filter({hasText:/^New/}).tap();
      assert.ok(await page.locator('#menu-popup').getByText('Java Project',{exact:true}).isVisible());
      await page.locator('#menu-popup .mobile-menu-back').tap();
      assert.ok(await page.locator('#menu-popup').getByText('New',{exact:true}).isVisible());
      await open(page,'files');
      await page.locator('#view-explorer [data-path="Practice0609/WebContent/index.jsp"] .mobile-row-actions').tap();
      assert.ok(await page.locator('#context-menu').getByText('Run on Server',{exact:true}).isVisible());
      if(viewport.width === 390) {
        await page.locator('#context-menu').getByText('Run on Server',{exact:true}).tap();
        await page.frameLocator('#editor-area .web-frame').getByRole('heading',{name:'일정 관리 실습'}).waitFor({timeout: 90000});
        await selected(page,'editor');
        await page.screenshot({path:'/tmp/ptc-mobile-preview-390.png'});
        await page.frameLocator('#editor-area .web-frame').getByRole('link',{name:'일정현황'}).tap();
        await page.frameLocator('#editor-area .web-frame').getByRole('heading',{name:'일정현황'}).waitFor({timeout: 90000});
        await open(page,'tools');
        await page.locator('.b-tab[data-view="sqlresults"]').tap();
        await page.getByRole('button',{name:'Open SQL Scrapbook'}).tap();
        await selected(page,'editor');
        await page.getByRole('button',{name:/Execute SQL/}).tap();
        await page.locator('.b-view[data-view="sqlresults"] .grid tbody tr').first().waitFor({timeout:15000});
        await selected(page,'tools');
      }
      await open(page,'tools');
      assert.ok(await page.locator('#bottom-panel').isVisible());
      for (const id of ['console','servers','sqlresults','browser','problems']) {
        await page.locator('.b-tab[data-view="' + id + '"]').tap();
        assert.ok(await page.locator('.b-view[data-view="' + id + '"].active').isVisible());
      }
      await noDocumentOverflow(page);
      assert.deepEqual(errors,[]);
      console.log('PASS touch views, menu, file, save, outline and every tool tab at',viewport);
    } finally {
      fixture?.clean();
      await page.close();
    }
  }

  const desktop = await browser.newPage({viewport:{width:1280,height:860}});
  await desktop.goto(base);
  await desktop.waitForFunction(() => window.__ptcReady);
  for (const id of ['view-explorer','view-outline','editor-stack','bottom-panel'])
    assert.ok(await desktop.locator('#' + id).isVisible());
  assert.ok(await desktop.locator('#mobile-nav').isHidden());
  await desktop.locator('#view-explorer [data-path="HelloJava/src/HelloWasm.java"]').dblclick();
  assert.ok(await desktop.locator('.editor-host.active textarea.ed-input').isVisible());
  console.log('PASS desktop retains all panes and double-click opening');
} finally {
  await browser.close();
}
