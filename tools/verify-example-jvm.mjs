import assert from 'node:assert/strict';
import { createNativeHostFixture } from './native-host-fixture.mjs';
import { Workspace } from '../src/web/js/project.js';
import { createWebFileSystem, expandJspIncludes, seedExample } from '../src/web/js/web-project.js';
import { translateJsp } from '../src/web/js/jsp.js';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const ws = new Workspace();
const {call, clean} = createNativeHostFixture();
const sources = name => {
  const files = new Map(createWebFileSystem(ws.project(name)).entries().map(f => [f.path, f.text]));
  const jsp = Object.create(null);
  const compiled = Array.from(files, ([path, text]) => ({ path, text })).filter(f => f.path.endsWith('.jsp')).map(f => {
    const unit = translateJsp(expandJspIncludes(f.text, f.path, files), f.path);
    jsp[f.path] = unit.className;
    return { path: 'src/jsp/' + unit.className.split('.')[1] + '.java', text: unit.source };
  });
  return { compiled, jsp, resources: Object.fromEntries(files) };
};
const request = (name, target, body) => {
  const { compiled, jsp, resources } = sources(name);
  const r = call({ mode: 'web', sources: compiled, web: {
    className: 'jsp._jsp_' + target, method: body ? 'POST' : 'GET', uri: '/app/' + name + '/' + target + '.jsp',
    contextPath: '/app/' + name, target: target + '.jsp', body, jsp, resources
  } });
  assert.equal(r.status, 200, JSON.stringify({ name, target, error: r.error, diagnostics: r.diagnostics, compiler: r.compilerOutput }));
  return r.body;
};
try {
  const host = { dbinfo: () => call({ mode: 'dbinfo' }), sql: sql => { const r = call({ mode: 'sql', sql }); if (!r.ok) console.error(r.results?.at(-1)); return r; } };
  for (const id of ['Practice0609', 'sched_20260715', 'shop_30213']) {
    await seedExample(ws.project(id), host);
    assert.ok(request(id, 'index').includes('<nav>'));
  }
  const s = 'sched_20260715';
  assert.match(request(s, 'datelist'), /한글 창제/);
  assert.match(request(s, 'date', { do_date: '20261125', fk_member: 'M0001', do_memo: '한글 검증 등록' }), /일정을 등록했습니다/);
  assert.match(request(s, 'datelist'), /한글 검증 등록/);
  const copy = ws.addExample(s);
  await seedExample(ws.project(copy), host);
  assert.doesNotMatch(request(copy, 'datelist'), /한글 검증 등록/);
  assert.match(request('Practice0609', 'datelist'), /일정현황/);
  assert.match(request('shop_30213', 'list'), /김행복/);
  assert.match(request('shop_30213', 'sales'), /김행복/);
  assert.match(request('shop_30213', 'joinok', {
    custno: '100090', custname: '브라우저 실습', phone: '000-0000-0000', address: '실습용 주소',
    joindate: '20261125', grade: 'A', city: '01'
  }), /회원을 등록했습니다/);
  assert.match(request('shop_30213', 'list'), /브라우저 실습/);
  assert.doesNotMatch(request('Practice0609','list'), /브라우저 실습/);
  await seedExample(ws.project(s), host);
  assert.match(request(s, 'datelist'), /한글 검증 등록/);
  console.log('PASS actual ECJ/JSP, SQL seeds, JDBC GET/POST, and isolated copies');
} finally {
  clean();
}
