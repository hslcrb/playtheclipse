// Stage based end to end verification of the built PlayTheClipse site.
// Usage: node tools/verify-app.mjs <distDir> <shotDir> <stage>
// Stages: ui, sql, web, misc. Each stage finishes inside one shell session.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(process.argv[2] || 'dist');
const outDir = path.resolve(process.argv[3] || 'shots');
const stage = process.argv[4] || 'ui';
fs.mkdirSync(outDir, { recursive: true });
const logPath = path.join(outDir, `log-${stage}.txt`);
const log = (m) => { fs.appendFileSync(logPath, m + '\n'); };
fs.writeFileSync(logPath, '');
const port = 8100 + Math.floor(Math.random() * 700);

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.jar': 'application/java-archive', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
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

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
const consoleAll = [];
page.on('pageerror', e => { errors.push('PAGEERROR ' + (e && e.stack || e)); log('PAGEERROR ' + (e && e.message || e)); });
page.on('console', m => {
  consoleAll.push(m.type() + ' :: ' + m.text());
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { errors.push('CONSOLE ' + m.text()); log('CONSOLE-ERR ' + m.text()); }
});
page.on('requestfailed', r => {
  if (!/favicon/.test(r.url())) { errors.push('REQFAIL ' + r.url()); log('REQFAIL ' + r.url()); }
});

const steps = [];
async function step(name, fn) {
  const t0 = Date.now();
  log('START ' + name);
  try {
    await fn();
    steps.push({ stage, name, ok: true, ms: Date.now() - t0 });
    log(`OK ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    steps.push({ stage, name, ok: false, ms: Date.now() - t0, error: String(e && e.message || e) });
    log(`FAIL ${name}: ${e && e.message || e}`);
    try { await page.screenshot({ path: path.join(outDir, `fail-${stage}-${steps.length}.png`) }); } catch (ignore) {}
  }
}

const shot = (n) => page.screenshot({ path: path.join(outDir, n) });

await step('load workbench', async () => {
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ptcReady === true, null, { timeout: 25000 });
  await page.waitForTimeout(300);
  await shot(stage === 'ui' ? '01-welcome.png' : `ready-${stage}.png`);
});

if (stage === 'ui') {
  await step('open HelloWasm.java', async () => {
    await page.locator('[data-path="HelloJava/src/HelloWasm.java"]').dblclick();
    await page.waitForSelector('.ed-tab.active', { timeout: 8000 });
  });
  await step('run Java (Ctrl+F11)', async () => {
    await page.keyboard.press('Control+F11');
    await page.waitForFunction(() => {
      const t = document.querySelector('.b-view[data-view=console] .console');
      return t && /1부터 10까지의 합: 55/.test(t.textContent);
    }, null, { timeout: 240000 });
    await page.evaluate(() => window.__ptc.setBottomView('console'));
    await page.waitForTimeout(200);
    await shot('02-java-run.png');
  });
  await step('JDBC report', async () => {
    await page.locator('[data-path="HelloJava/src/StudentReport.java"]').dblclick();
    await page.waitForTimeout(400);
    await page.keyboard.press('Control+F11');
    await page.waitForFunction(() => {
      const t = document.querySelector('.b-view[data-view=console] .console');
      return t && /Oracle Student DB 연결 성공/.test(t.textContent) && /조회 완료/.test(t.textContent);
    }, null, { timeout: 240000 });
    await page.evaluate(() => window.__ptc.setBottomView('console'));
    await page.waitForTimeout(200);
    await shot('03-jdbc-run.png');
  });
}

if (stage === 'sql') {
  await step('database perspective', async () => {
    await page.locator('.persp-tab[data-persp=db]').click();
    await page.waitForTimeout(500);
    await page.locator('[data-ds=conn]').click();
    await page.waitForFunction(() => window.__ptc.state.db.ready === true, null, { timeout: 240000 });
    await page.locator('[data-ds=schema]').click();
    await page.locator('[data-ds=tables]').click();
    await page.waitForTimeout(400);
    await shot('04-datasource.png');
  });
  await step('sql scrapbook query', async () => {
    await page.evaluate(() => window.__ptc.openScrapbook('SELECT STUDENT_NO, NAME, DEPT, GRADE FROM STUDENT WHERE GRADE = 3 ORDER BY STUDENT_NO;'));
    await page.waitForTimeout(600);
    await page.keyboard.press('Control+Enter');
    await page.waitForFunction(() => {
      const g = document.querySelector('.scrap-results .grid');
      return g && /김민준/.test(g.textContent);
    }, null, { timeout: 240000 });
    await page.waitForTimeout(300);
    await shot('05-sql-scrapbook.png');
  });
  await step('aggregate and join SQL', async () => {
    const sql = "SELECT DEPTNO, COUNT(*) AS CNT, ROUND(AVG(SAL),2) AS AVG_SAL FROM EMP GROUP BY DEPTNO ORDER BY DEPTNO;\n" +
      "SELECT S.NAME, C.TITLE, E.SCORE FROM ENROLL E JOIN STUDENT S ON S.STUDENT_NO=E.STUDENT_NO JOIN COURSE C ON C.COURSE_NO=E.COURSE_NO WHERE E.SCORE >= 90 ORDER BY E.SCORE DESC;\n" +
      "SELECT STUDENT_NO, NAME, DECODE(GRADE,1,'신입',2,'재학',3,'졸업반') AS G, NVL(PHONE,'없음') AS TEL, TO_CHAR(BIRTH,'YYYY-MM-DD') AS B FROM STUDENT WHERE DEPT LIKE '%빅데이터%' ORDER BY STUDENT_NO;";
    await page.evaluate(async (s) => { await window.__ptc.runSql(s); }, sql);
    await page.waitForFunction(() => {
      const host = document.querySelector('.b-view[data-view=sqlresults] .b-view-body');
      return host && /AVG_SAL/.test(host.textContent) && /김민준/.test(host.textContent);
    }, null, { timeout: 240000 });
    await page.waitForTimeout(300);
    await shot('06-sql-results.png');
  });
  await step('insert and update through SQL', async () => {
    const sql = "INSERT INTO STUDENT (STUDENT_NO, NAME, DEPT, GRADE, BIRTH) VALUES ('2024099','테스트학생','빅데이터정보과',1, TO_DATE('2007-05-05','YYYY-MM-DD'));\n" +
      "UPDATE ENROLL SET SCORE = 99 WHERE ENROLL_NO = 8;\n" +
      "SELECT COUNT(*) AS 전체인원 FROM STUDENT;";
    await page.evaluate(async (s) => { await window.__ptc.runSql(s); }, sql);
    await page.waitForFunction(() => /전체인원/.test(document.querySelector('.b-view[data-view=sqlresults] .b-view-body').textContent), null, { timeout: 120000 });
    await shot('07-sql-dml.png');
  });
}

if (stage === 'web') {
  await step('start Tomcat server', async () => {
    await page.locator('.persp-tab[data-persp=jee]').click();
    await page.waitForTimeout(300);
    await page.locator('[data-cmd=run-server]').click();
    await page.waitForFunction(() => window.__ptc.state.server.running === true, null, { timeout: 30000 });
    await page.waitForTimeout(500);
  });
  await step('run JSP page with SQL query', async () => {
    await page.evaluate(() => window.__ptc.runWebFile('StudentWeb/WebContent/students.jsp'));
    await page.waitForFunction(() => {
      const f = document.querySelector('.editor-host.active .web-frame') || document.querySelector('.web-frame');
      return f && f.srcdoc && /JSP 학생 목록/.test(f.srcdoc) && /김민준/.test(f.srcdoc);
    }, null, { timeout: 240000 });
    await page.evaluate(() => window.__ptc.setBottomView('browser'));
    await page.waitForTimeout(400);
    await shot('08-jsp-run.png');
  });
  await step('servlet request with query parameter', async () => {
    await page.evaluate(() => window.__ptc.navigateWeb('http://localhost:8080/app/student?dept=빅데이터'));
    await page.waitForFunction(() => {
      const f = document.querySelector('.editor-host.active .web-frame') || document.querySelector('.web-frame');
      return f && /학생 명단 \(Servlet/.test(f.srcdoc) && /총 4명|총 [0-9]+명/.test(f.srcdoc);
    }, null, { timeout: 240000 });
    await page.evaluate(() => window.__ptc.setBottomView('browser'));
    await page.waitForTimeout(300);
    await shot('09-servlet-run.png');
  });
  await step('session visit counter increments', async () => {
    const before = await page.evaluate(() => window.__ptc.state.server.sessionId);
    await page.evaluate(() => window.__ptc.navigateWeb('http://localhost:8080/app/student?dept=빅데이터'));
    await page.waitForFunction(() => {
      const f = document.querySelector('.editor-host.active .web-frame') || document.querySelector('.web-frame');
      return f && /방문 2회/.test(f.srcdoc);
    }, null, { timeout: 120000 });
    const after = await page.evaluate(() => window.__ptc.state.server.sessionId);
    log('session ' + before + ' -> ' + after);
    await shot('10-servlet-session.png');
  });
  await step('index.jsp home page', async () => {
    await page.evaluate(() => window.__ptc.navigateWeb('http://localhost:8080/app/'));
    await page.waitForFunction(() => {
      const f = document.querySelector('.editor-host.active .web-frame') || document.querySelector('.web-frame');
      return f && /Apache Tomcat 8.5/.test(f.srcdoc);
    }, null, { timeout: 120000 });
    await page.waitForTimeout(300);
    await shot('11-index-jsp.png');
  });
}

if (stage === 'misc') {
  await step('compile error in Problems view', async () => {
    await page.evaluate(async () => {
      window.__ptc.state.ws.createFile('HelloJava/src/Broken.java', 'public class Broken {\n    public static void main(String[] args) {\n        int x = 10\n        System.out.println(undefinedVar);\n    }\n}\n');
      await window.__ptc.openFileByPath('HelloJava/src/Broken.java');
      await window.__ptc.runFile('HelloJava/src/Broken.java');
    });
    await page.waitForFunction(() => document.querySelectorAll('.problem-row').length > 0, null, { timeout: 240000 });
    await page.evaluate(() => window.__ptc.setBottomView('problems'));
    await page.waitForTimeout(500);
    await shot('12-problems.png');
  });
  await step('autocomplete in editor', async () => {
    await page.locator('[data-path="HelloJava/src/HelloWasm.java"]').dblclick();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const rec = window.__ptc.state.editors.get('HelloJava/src/HelloWasm.java');
      rec.editor.setCursor(3, 9);
    });
    await page.keyboard.press('Control+Space');
    await page.waitForSelector('.ed-complete:not([hidden])', { timeout: 5000 });
    await shot('13-completion.png');
    await page.keyboard.press('Escape');
  });
  await step('workspace ZIP export and import round trip', async () => {
    const result = await page.evaluate(async () => {
      const mod = await import('./js/project.js');
      const files = window.__ptc.state.ws.exportFiles();
      const blob = mod.makeZip(files);
      const file = new File([blob], 'ws.zip', { type: 'application/zip' });
      const back = await mod.readZip(file);
      const first = back[0];
      return { count: files.length, back: back.length, first: first && first.name, matches: back.find(e => e.name === files[0].name)?.text === files[0].text };
    });
    if (!result.matches || result.back !== result.count) throw new Error('ZIP round trip mismatch ' + JSON.stringify(result));
    log('zip round trip ' + JSON.stringify(result));
  });
  await step('dark theme', async () => {
    await page.evaluate(() => window.__ptc.applyTheme(true));
    await page.waitForTimeout(600);
    await shot('14-dark.png');
    await page.evaluate(() => window.__ptc.applyTheme(false));
  });
  await step('about page', async () => {
    await page.evaluate(() => window.__ptc.showAbout());
    await page.waitForTimeout(400);
    await shot('15-about.png');
  });
}

const result = { stage, steps, errors, consoleTail: consoleAll.slice(-25) };
fs.writeFileSync(path.join(outDir, `result-${stage}.json`), JSON.stringify(result, null, 2));
log('SUMMARY ' + JSON.stringify({ ok: steps.every(s => s.ok), errors: errors.length }));
await browser.close();
server.close();
process.exit(steps.every(s => s.ok) && errors.length === 0 ? 0 : 1);
