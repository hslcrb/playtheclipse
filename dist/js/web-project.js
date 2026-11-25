const ORIGIN = 'http://localhost:8080';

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
  return source.replace(/<%--[\s\S]*?--%>|<%@\s*include\s+file\s*=\s*["']([^"']+)["']\s*%>/gi,
    (match, name) => {
      if (!name) return match;
      const relative = resolveWorkspacePath(path, name);
      if (!relative) throw new Error('지원하지 않는 JSP include: ' + name);
      if (next.has(relative)) throw new Error('JSP include 순환: ' + relative);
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

const WEB_PREFIXES = ['WebContent/', 'src/main/webapp/'];
const MIME = Object.freeze({
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', txt: 'text/plain', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  mp3: 'audio/mpeg', mp4: 'video/mp4', ogg: 'audio/ogg', pdf: 'application/pdf'
});

export function resolveWorkspacePath(from, input) {
  if (typeof input !== 'string' || !input || input.startsWith('//') || /[\\:%?#\x00-\x1f\x7f]/.test(input)) return null;
  const parts = (input.startsWith('/') ? [] : from.split('/').slice(0, -1));
  for (const name of input.split('/')) {
    if (!name || name === '.') continue;
    if (name === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(name);
  }
  return parts.join('/') || null;
}

// Editor files are the source of truth; cloning gives each request a coherent
// view without exposing Java sources or crossing into another project.
export function createWebFileSystem(project) {
  const files = new Map();
  for (const f of project.files) {
    const root = WEB_PREFIXES.find(prefix => f.path.startsWith(prefix));
    if (!root) continue;
    const path = resolveWorkspacePath('', f.path.slice(root.length));
    if (!path || files.has(path)) continue;
    const ext = path.split('.').at(-1).toLowerCase();
    const privatePath = /^(?:WEB-INF|META-INF)(?:\/|$)/i.test(path);
    files.set(path, Object.freeze({ path, text: f.text, encoding: f.encoding, ext, mime: Object.hasOwn(MIME, ext) ? MIME[ext] : null, privatePath }));
  }
  return Object.freeze({
    get: path => files.get(path),
    getPublic: path => {
      const file = files.get(path);
      return file && !file.privatePath && (file.mime || file.ext === 'jsp') ? file : undefined;
    },
    resolve: resolveWorkspacePath,
    entries: () => [...files.values()]
  });
}

export function dataUrl(file, text = file.text) {
  if (file.encoding === 'base64') return `data:${file.mime};base64,${file.text}`;
  return `data:${file.mime};charset=utf-8,${encodeURIComponent(text)}`;
}

const localAssetPath = (fs, from, url, contextPath) => {
  if (!url || url.startsWith('#')) return null;
  try {
    const clean = url.split(/[?#]/, 1)[0];
    const scoped = contextPath && clean.startsWith(contextPath + '/') ? clean.slice(contextPath.length) : clean;
    return fs.resolve(from, decodeURIComponent(scoped));
  } catch { return null; }
};

export function embedWebAssets(html, from, fs, contextPath) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const element of doc.querySelectorAll('meta[charset],meta[http-equiv="content-type" i]')) element.remove();
  const charset = doc.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  doc.head.prepend(charset);
  function asset(base, url, visited = new Set()) {
    const path = localAssetPath(fs, base, url, contextPath);
    const file = path && fs.getPublic(path);
    if (!file?.mime || file.mime === 'text/html' || (file.encoding === 'base64' && /^(?:text|application)\/(?:javascript|json|css|html)$/.test(file.mime)) || visited.has(path) || visited.size >= 12) return null;
    if (file.ext !== 'css') return dataUrl(file, file.text);
    const next = new Set(visited).add(path);
    const css = file.text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)|@import\s*(['"])([^'"]+)\3/g,
      (match, quote, uri, importQuote, importUri) => {
        const embedded = asset(path, (uri || importUri).trim(), next);
        if (embedded) return importUri ? '@import "' + embedded + '"' : 'url("' + embedded + '")';
        return /^([a-z][a-z\d+.-]*:|\/\/|#)/i.test((uri || importUri).trim()) ? match
          : importUri ? '@import url("data:text/css,")' : 'url("data:,")';
      });
    return dataUrl(file, css);
  }
  for (const [selector, attribute] of [
    ['script[src], img[src], audio[src], video[src], source[src]', 'src'],
    ['link[rel="stylesheet"][href], link[rel="icon"][href]', 'href'],
    ['video[poster]', 'poster']
  ]) {
    for (const tag of doc.querySelectorAll(selector)) {
      const current = tag.getAttribute(attribute);
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(current)) continue;
      const url = asset(from, current);
      if (url) tag.setAttribute(attribute, url);
      else tag.removeAttribute(attribute);
    }
  }
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

// Blob navigation has no server-provided charset. Add it both to this
// document (before any rendered text) and to the Blob's Content-Type.
export function snapshotDocument(html) {
  const text = html.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>PlayTheClipse snapshot</title></head><body style="margin:0"><iframe title="PlayTheClipse snapshot" sandbox style="border:0;width:100%;height:100dvh" srcdoc="${text}"></iframe></body></html>`;
}
