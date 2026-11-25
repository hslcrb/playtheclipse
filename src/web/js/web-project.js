const ORIGIN = 'http://localhost:8080';
const WEB_ROOT = 'WebContent/';

export function webTarget(path) {
  return path.replace(/^(?:WebContent|src\/main\/webapp)\//, '');
}

export function projectUrl(project, target = '') {
  const context = project === 'StudentWeb' ? '' : encodeURIComponent(project) + '/';
  return ORIGIN + '/app/' + context + target.split('/').map(encodeURIComponent).join('/');
}

export function resolveWebRoute(ws, address) {
  try {
    const url = new URL(address);
    if (url.origin !== ORIGIN || url.username || url.password) return null;
    if (url.pathname !== '/app' && !url.pathname.startsWith('/app/')) return null;
    const parts = url.pathname.slice(5).split('/').map(decodeURIComponent);
    if (parts.some(p => p === '..' || p === '.' || /[/\\\u0000-\u001f]/.test(p))) return null;
    const project = !parts[0] ? null : ws.project(parts[0]);
    if (project?.kind === 'web') parts.shift();
    const selected = project?.kind === 'web' ? project : ws.project('StudentWeb');
    if (!selected || selected.kind !== 'web') return null;
    const target = parts.join('/') + (!parts.at(-1) ? 'index.jsp' : '');
    return { project: selected, target, url };
  } catch {
    return null;
  }
}

// Literal JSP fragments only. Resolve within the project; never fetch a URL.
export function expandJspIncludes(source, path, files, stack = new Set()) {
  if (stack.has(path) || stack.size >= 24) throw new Error('JSP include 순환 또는 깊이 제한: ' + path);
  const next = new Set(stack).add(path);
  return source.replace(/<%--[\s\S]*?--%>|<%@\s*include\s+file\s*=\s*["']([^"']+)["']\s*%>|<jsp:include\s+page\s*=\s*["']([^"']+)["']\s*(?:\/>|>\s*<\/jsp:include\s*>)/gi,
    (match, directive, action) => {
      const name = directive || action;
      if (!name) return match;
      if (!/^[\w./-]+$/.test(name) || name.split('/').some(p => p === '..' || p === '.')) {
        throw new Error('지원하지 않는 JSP include: ' + name);
      }
      const root = path.startsWith('src/main/webapp/') ? 'src/main/webapp/' : WEB_ROOT;
      const relative = name[0] === '/' ? root + name.slice(1) : path.slice(0, path.lastIndexOf('/') + 1) + name;
      if (next.has(relative)) throw new Error("JSP include 순환: " + relative);
      const value = files.get(relative);
      if (value === undefined) throw new Error('JSP include 파일이 없습니다: ' + relative);
      return expandJspIncludes(value, relative, files, next);
    });
}

export function previewRequest(current, destination, method = 'GET', params = '') {
  try {
    const url = new URL(destination || current, current);
    if (url.origin !== ORIGIN || !url.pathname.startsWith('/app/') || url.username || url.password) return null;
    if (!['GET', 'POST'].includes(method) || typeof params !== 'string' || params.length > 32000) return null;
    const data = new URLSearchParams(params);
    if (method === 'GET' && params) url.search = data.toString();
    url.hash = '';
    return { address: url.href, method, body: method === 'POST' ? Object.fromEntries(data) : null };
  } catch {
    return null;
  }
}

export async function seedExample(project, host) {
  if (!project.seedTables?.length || !project.seedText) return;
  const snapshot = await host.dbinfo();
  if (!snapshot?.ok) throw new Error(snapshot?.error || '예제 데이터베이스 상태를 읽지 못했습니다.');
  const names = new Set((snapshot.tables || []).map(t => t.name.toUpperCase()));
  const existing = project.seedTables.filter(t => names.has(t.toUpperCase())).length;
  if (existing === project.seedTables.length) return;
  if (existing) throw new Error('예제 테이블이 일부만 남아 있습니다. 기존 데이터 보호를 위해 새 예제 복사본을 불러오세요.');
  const result = await host.sql(project.seedText);
  const failure = result?.results?.find(r => r.error || r.ok === false);
  if (!result?.ok || failure) throw new Error(failure?.error || result?.error || '예제 SQL 초기화에 실패했습니다.');
}
