import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createNativeHostFixture } from './native-host-fixture.mjs';

const base = process.env.PTC_URL || 'http://127.0.0.1:8123';
const useNative = process.env.PTC_NATIVE_QA === '1';
if (useNative && !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Native QA accepts only the local test build.');

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({ viewport: { width: 1450, height: 940 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('requestfailed', r => console.error(r.url(), r.failure()?.errorText));
const fixture = useNative ? createNativeHostFixture() : null;
const timeout = { timeout: 100000 };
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
    console.log('QA engine: actual host JAR on local JVM (without CheerpJ)');
  }
  for (const id of ['Practice0609', 'sched_20260715', 'shop_30213']) {
    assert.equal(await page.locator(`[data-path="${id}/WebContent/index.jsp"]`).count(), 1, id);
  }
  await page.getByRole('button', { name: /예제 프로젝트/ }).click();
  await page.getByRole('combobox', { name: '예제 프로젝트' }).selectOption('sched_20260715');
  await page.getByRole('button', { name: 'Load Example', exact: true }).click();
  await page.waitForFunction(() => window.__ptc.state.activePath === 'sched_20260715-2/WebContent/index.jsp');
  console.log('PASS catalog / default trees / editable duplicate');
  await page.keyboard.press('Control+F11');
  const browserPage = page.locator('.editor-host[data-browser]');
  const preview = browserPage.frameLocator('iframe');
  await preview.getByRole('heading', { name: '회원 일정 관리', exact: true }).waitFor(timeout);
  await preview.getByRole('link', { name: '일정현황' }).click();
  await preview.getByText('한글 창제', { exact: true }).waitFor(timeout);
  await preview.getByRole('link', { name: '일정등록' }).click();
  await preview.getByLabel('일정일자').fill('20261125');
  await preview.getByLabel('회원번호').fill('M0001');
  await preview.getByLabel('일정메모').fill('브라우저 등록 확인');
  await preview.getByRole('button', { name: '등록', exact: true }).click();
  await preview.getByText('일정을 등록했습니다.', { exact: true }).waitFor(timeout);
  await preview.getByRole('link', { name: '일정현황' }).click();
  await preview.getByText('브라우저 등록 확인', { exact: true }).waitFor(timeout);
  console.log('PASS JSP include, relative links, POST, and persisted JDBC result');

  await page.evaluate(() => window.__ptc.runWebFile('sched_20260715/WebContent/datelist.jsp'));
  await preview.getByText('한글 창제', { exact: true }).waitFor(timeout);
  assert.equal(await preview.getByText('브라우저 등록 확인').count(), 0);
  await page.evaluate(() => window.__ptc.runWebFile('Practice0609/WebContent/datelist.jsp'));
  await preview.getByRole('heading', { name: '일정현황', exact: true }).waitFor(timeout);
  await page.evaluate(() => window.__ptc.runWebFile('shop_30213/WebContent/index.jsp'));
  await preview.getByRole('link', { name: '회원목록' }).click(timeout);
  await preview.getByText('김행복', { exact: true }).waitFor(timeout);
  await preview.getByRole('link', { name: '회원매출' }).click();
  await preview.getByText('김행복', { exact: true }).waitFor(timeout);
  console.log('PASS all three contexts, SQL isolation, shopping listing and sales');

  await page.evaluate(() => window.__ptc.runWebFile('StudentWeb/WebContent/index.jsp'));
  await page.waitForFunction(() => window.__ptc.state.webAddress === 'http://localhost:8080/app/index.jsp', null, timeout);
  assert.deepEqual(errors, []);
  console.log('PASS legacy StudentWeb route');

  await page.evaluate(async () => {
    const workbench = window.__ptc;
    const fs = workbench.state.ws;
    fs.createProject('VfsTest', 'web');
    fs.createFile('VfsTest/WebContent/index.jsp', '<!doctype html><html><head><link rel="stylesheet" href="<%=request.getContextPath()%>/theme/site.css"><script src="scripts/site.js" defer></script></head><body><% request.setAttribute("title", "가상 파일 헤더"); %><jsp:include page="parts/header.jsp"/></body></html>');
    fs.createFile('VfsTest/WebContent/parts/header.jsp', '<h1><%=request.getAttribute("title")%></h1>');
    fs.createFile('VfsTest/WebContent/theme/site.css', '@import "palette.css";');
    fs.createFile('VfsTest/WebContent/theme/palette.css', 'h1 { color: rgb(12, 34, 56); }');
    fs.createFile('VfsTest/WebContent/scripts/site.js', 'document.body.dataset.fileScript = "ready";');
    fs.createFile('VfsTest/WebContent/WEB-INF/hidden.txt', 'not public');
    await workbench.runWebFile('VfsTest/WebContent/index.jsp');
  });
  await preview.getByRole('heading', { name: '가상 파일 헤더' }).waitFor(timeout);
  assert.equal(await preview.getByRole('heading', { name: '가상 파일 헤더' }).evaluate(h => getComputedStyle(h).color), 'rgb(12, 34, 56)');
  await preview.locator('body[data-file-script=ready]').waitFor(timeout);
  await page.evaluate(async () => {
    const workbench = window.__ptc;
    workbench.state.ws.write('VfsTest/WebContent/parts/header.jsp', '<h1>편집 직후 헤더</h1>');
    await workbench.runWebFile('VfsTest/WebContent/index.jsp');
  });
  await preview.getByRole('heading', { name: '편집 직후 헤더' }).waitFor(timeout);
  await page.evaluate(() => window.__ptc.navigateWeb('http://localhost:8080/app/VfsTest/WEB-INF/hidden.txt'));
  await preview.getByRole('heading', { name: /404/ }).waitFor(timeout);
  console.log('PASS browser VFS: JSP editing, linked CSS+@import, linked JS and direct private-resource denial');

  await page.evaluate(() => window.__ptc.runWebFile('sched_20260715/WebContent/date.jsp'));
  await preview.getByText('일자(YYYYMMDD), 회원번호, 메모를 모두 입력하세요.', { exact: true }).waitFor(timeout);
  const opened = page.context().waitForEvent('page');
  await browserPage.getByText('Open snapshot', { exact: true }).click();
  const snapshot = await opened;
  const snapshotBody = snapshot.frameLocator('iframe');
  await snapshotBody.getByText('일자(YYYYMMDD), 회원번호, 메모를 모두 입력하세요.', { exact: true }).waitFor(timeout);
  await snapshotBody.getByRole('link', { name: '돌아가기' }).waitFor(timeout);
  assert.equal(await snapshot.evaluate(() => document.characterSet), 'UTF-8');
  assert.equal(await snapshotBody.locator('html').evaluate(el => el.ownerDocument.characterSet), 'UTF-8');
  await snapshot.close();
  console.log('PASS actual snapshot new tab / UTF-8 wrapper and inner document');
} catch (e) {
  const debug = await page.evaluate(() => {
    const s = window.__ptc?.state;
    return { problems: s?.problems, console: s?.console.slice(-12), address: s?.webAddress,
      status: [...document.querySelectorAll('.web-status')].map(x => x.textContent) };
  }).catch(() => null);
  console.error(JSON.stringify(debug));
  throw e;
} finally {
  await browser.close();
  fixture?.clean();
}
