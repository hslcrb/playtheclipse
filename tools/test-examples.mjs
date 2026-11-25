import test from 'node:test';
import assert from 'node:assert/strict';
import { Workspace, EXAMPLES } from '../src/web/js/project.js';
import { expandJspIncludes, projectUrl, resolveWebRoute } from '../src/web/js/web-project.js';

function workspace(saved) {
  let raw = saved && JSON.stringify(saved);
  globalThis.localStorage = { getItem: () => raw, setItem: (_, value) => { raw = value; } };
  return new Workspace();
}

test('new workspaces ship three editable Dynamic Web Projects', () => {
  const ws = workspace();
  for (const name of ['Practice0609', 'sched_20260715', 'shop_30213']) {
    assert.equal(ws.project(name)?.kind, 'web');
    assert.ok(ws.find(name + '/WebContent/index.jsp')?.text.includes('<jsp:include'));
    assert.ok(ws.project(name).seedText.includes('CREATE TABLE'));
  }
});

test('existing projects are preserved and a template can be reloaded as a separate copy', () => {
  const ws = workspace({ projects: [{ name: 'Practice0609', kind: 'web', files: [{ path: 'WebContent/index.jsp', text: 'my edits' }] }] });
  assert.equal(ws.find('Practice0609/WebContent/index.jsp').text, 'my edits');
  const copy = ws.addExample('Practice0609');
  assert.equal(copy, 'Practice0609-2');
  ws.write(copy + '/WebContent/index.jsp', 'edited copy');
  assert.notEqual(EXAMPLES.Practice0609.files.find(f => f.path.endsWith('/index.jsp')).text, 'edited copy');
  const loaded = new Workspace();
  assert.equal(loaded.find(copy + '/WebContent/index.jsp').text, 'edited copy');
});

test('same filenames route to the requested project and old StudentWeb URLs still work', () => {
  const ws = workspace();
  assert.equal(resolveWebRoute(ws, projectUrl('shop_30213','list.jsp')).project.name, 'shop_30213');
  assert.equal(resolveWebRoute(ws,'http://localhost:8080/app/index.jsp').project.name, 'StudentWeb');
  assert.equal(resolveWebRoute(ws,'https://example.test/app/index.jsp'), null);
  assert.equal(resolveWebRoute(ws,'http://localhost:8080/app/shop_30213/unknown.jsp').target, 'unknown.jsp');
});

test('translation resolves same-project includes and rejects dangling or cyclic declarations', () => {
  const files = new Map([['WebContent/db.jsp', '<% int n = 7; %>'], ['WebContent/header.jsp', '<h1>Sample</h1>']]);
  assert.equal(expandJspIncludes('<%@ include file="db.jsp" %><jsp:include page="header.jsp" /><%=n%>', 'WebContent/index.jsp', files),
    '<% int n = 7; %><h1>Sample</h1><%=n%>');
  assert.throws(() => expandJspIncludes('<%@include file="index.jsp"%>', 'WebContent/index.jsp', files), /순환/);
  assert.throws(() => expandJspIncludes('<jsp:include page="missing.jsp"></jsp:include>', 'WebContent/index.jsp', files), /missing.jsp/);
});

test('legacy migration fills missing examples one time without undoing edits or deletions', () => {
  const ws = workspace({ projects: [{ name: 'sched_20260715', kind: 'web', files: [{ path: 'WebContent/index.jsp', text: 'original' }] }] });
  assert.equal(ws.find('sched_20260715/WebContent/index.jsp').text, 'original');
  assert.ok(ws.project('shop_30213'));
  ws.deleteProject('shop_30213');
  assert.equal(new Workspace().project('shop_30213'), undefined);
});

test('a ZIP with Java first still imports as a Dynamic Web Project', () => {
  const ws = workspace();
  ws.importFiles([{ name: 'Mixed/src/Main.java', text: 'class Main {}' }, { name: 'Mixed/src/main/webapp/index.jsp', text: 'web' }]);
  assert.equal(ws.project('Mixed').kind, 'web');
});

test('relative form destinations stay virtual and preserve UTF-8 GET and POST parameters', async () => {
  const { previewRequest } = await import('../src/web/js/web-project.js');
  const url = 'http://localhost:8080/app/sched_20260715/join.jsp';
  assert.deepEqual(previewRequest(url, 'date.jsp', 'POST', 'memo=%ED%95%9C%EA%B8%80'), {
    address: 'http://localhost:8080/app/sched_20260715/date.jsp', method: 'POST', body: { memo: '한글' }
  });
  assert.deepEqual(previewRequest(url, 'index.jsp', 'GET', 'a=1&a=2'), {
    address: 'http://localhost:8080/app/sched_20260715/index.jsp?a=1&a=2', method: 'GET', body: null
  });
  assert.equal(previewRequest(url, 'https://example.test/'), null);
});

test('two nested JSP files with the same basename compile to distinct servlet names', async () => {
  const { jspClassName } = await import('../src/web/js/jsp.js');
  assert.equal(jspClassName('WebContent/index.jsp'), '_jsp_index');
  assert.notEqual(jspClassName('WebContent/shop/index.jsp'), jspClassName('WebContent/account/index.jsp'));
});
