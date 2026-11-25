import assert from 'node:assert/strict';
import test from 'node:test';
import * as vfs from '../src/web/js/web-project.js';

const project = { name: 'demo', kind: 'web', files: [
  { path: 'src/main/webapp/pages/index.jsp', text: 'jsp' },
  { path: 'src/main/webapp/parts/header.jsp', text: 'header' },
  { path: 'src/main/webapp/WEB-INF/private.css', text: 'private' },
  { path: 'src/main/webapp/styles/site.css', text: 'body { color: red }' },
  { path: 'src/secrets.java', text: 'not a web resource' }
]};
test('project VFS resolves nested paths, hides server files and uses an immutable snapshot', () => {
  assert.equal(typeof vfs.createWebFileSystem, 'function');
  const files = vfs.createWebFileSystem(project);
  assert.equal(files.resolve('pages/index.jsp', '../parts/header.jsp'), 'parts/header.jsp');
  assert.equal(files.resolve('pages/index.jsp', '../../parts/header.jsp'), null);
  assert.equal(files.resolve('pages/index.jsp', 'https://example.test/header.jsp'), null);
  assert.equal(files.get('parts/header.jsp').text, 'header');
  assert.equal(files.get('src/secrets.java'), undefined);
  assert.equal(files.getPublic('WEB-INF/private.css'), undefined);
  assert.equal(files.getPublic('styles/site.css').mime, 'text/css');
  const input = project.files[1];
  input.text = 'edited';
  assert.equal(files.get('parts/header.jsp').text, 'header');
  assert.equal(vfs.createWebFileSystem(project).get('parts/header.jsp').text, 'edited');
});

test('a ZIP round trip preserves exact binary image bytes and UTF-8 JSP text', async () => {
  const { makeZip, readZip, Workspace } = await import('../src/web/js/project.js');
  const entries = [
    { name: 'Demo/WebContent/icon.png', text: 'iVBORw0KGgo=', encoding: 'base64' },
    { name: 'Demo/WebContent/index.jsp', text: '<h1>한글</h1>' }
  ];
  const loaded = await readZip(makeZip(entries));
  assert.deepEqual(loaded, entries);
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const ws = new Workspace();
  ws.importFiles(loaded);
  assert.equal(ws.find('Demo/WebContent/icon.png').encoding, 'base64');
  assert.equal(vfs.createWebFileSystem(ws.project('Demo')).getPublic('icon.png').encoding, 'base64');
});
