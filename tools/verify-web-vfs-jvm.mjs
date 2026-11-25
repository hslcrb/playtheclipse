import assert from 'node:assert/strict';
import { createNativeHostFixture } from './native-host-fixture.mjs';
import * as vfs from '../src/web/js/web-project.js';
import { translateJsp } from '../src/web/js/jsp.js';

const project = { name: 'VfsDemo', kind: 'web', files: [
  { path: 'WebContent/index.jsp', text: '<%@ page contentType="text/html;charset=UTF-8" %>before<% request.setAttribute("title", "UTF-8 한글"); %><jsp:include page="<%= request.getParameter("fragment") %>" />after|<%= request.getContextPath() %>|<%= new java.util.Scanner(application.getResourceAsStream("/WEB-INF/name.txt"), "UTF-8").nextLine() %>|<%= application.getResourceAsStream("/WEB-INF/binary.bin").read() %>' },
  { path: 'WebContent/parts/header.jsp', text: '<%@ page contentType="text/plain" %><% response.setStatus(418); %><h1><%= request.getAttribute("title") %></h1><jsp:include page="../footer.jsp"/>' },
  { path: 'WebContent/footer.jsp', text: '<footer>footer</footer>' },
  { path: 'WebContent/WEB-INF/name.txt', text: 'server-side virtual file' },
  { path: 'WebContent/WEB-INF/binary.bin', text: '/wA=', encoding: 'base64' },
  { path: 'WebContent/cycle.jsp', text: '<jsp:include page="cycle.jsp"/>' }
]};
assert.equal(typeof vfs.createWebFileSystem, 'function');
const fs = vfs.createWebFileSystem(project);
const jsp = Object.create(null);
const files = fs.entries();
const sources = files.filter(f => f.path.endsWith('.jsp')).map(f => {
  const translated = translateJsp(f.text, f.path);
  jsp[f.path] = translated.className;
  return { path: 'src/jsp/' + translated.className.split('.')[1] + '.java', text: translated.source };
});
const { call, clean } = createNativeHostFixture();
const request = (target, query) => call({ mode: 'web', sources, web: {
  className: jsp[target], uri: '/app/VfsDemo/' + target, contextPath: '/app/VfsDemo', target, query, jsp,
  resources: Object.fromEntries(files.map(f => [f.path, f.encoding === 'base64' ? { base64: f.text } : f.text]))
} });
try {
  const result = request('index.jsp','fragment=parts%2Fheader.jsp');
  assert.equal(result.status, 200, JSON.stringify(result));
  assert.match(result.contentType, /^text\/html/);
  assert.equal(result.body, 'before<h1>UTF-8 한글</h1><footer>footer</footer>after|/app/VfsDemo|server-side virtual file|255');
  const missing = request('index.jsp', 'fragment=missing.jsp');
  assert.equal(missing.status, 500);
  assert.match(missing.error, /missing.jsp/);
  const cycle = request('cycle.jsp');
  assert.equal(cycle.status, 500);
  assert.match(cycle.error, /cycle.jsp/);
  console.log('PASS native JVM runtime dispatch, request sharing, nested JSP, resource stream, context, and include metadata isolation');
} finally { clean(); }
