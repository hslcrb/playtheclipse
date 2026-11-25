// Bridge between the workbench and the client side Wasm JVM.
// Requests go into the CheerpJ /str/ file system, results come back as JSON
// from the persistent /files/ file system.

const HOST_JAR_URL = 'vendor/ptc-host.jar';
const LOADER = 'vendor/cj4loader.js';

export class Host {
  constructor(log) {
    this.log = log || (() => {});
    this.ready = null;
    this.queue = Promise.resolve();
    this.started = false;
    this.calls = 0;
  }

  async ensure() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      this.log('JVM: loading CheerpJ runtime', 'meta');
      if (typeof cheerpjInit !== 'function') {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = LOADER;
          s.onload = resolve;
          s.onerror = () => reject(new Error('Cannot load the CheerpJ loader'));
          document.head.appendChild(s);
        });
      }
      await cheerpjInit({ version: 8, status: 'none' });
      // The page can live in a sub directory (GitHub Pages project site), so the
      // host classes travel through the /str/ file system instead of /app/.
      const res = await fetch(HOST_JAR_URL);
      if (!res.ok) throw new Error('ptc-host.jar 를 불러오지 못했습니다 (' + res.status + ')');
      const bytes = new Uint8Array(await res.arrayBuffer());
      cheerpOSAddStringFile('/str/ptc-host.jar', bytes);
      this.jarPath = '/str/ptc-host.jar';
      this.started = true;
      this.log('JVM: started (Java 8 compatible Wasm runtime, ECJ 3.26.0 compiler inside)', 'meta');
      return true;
    })();
    return this.ready;
  }

  // Runs one host action. Requests are serialised because a JVM has one main at a time.
  call(req) {
    const run = () => this.callNow(req);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  async callNow(req) {
    await this.ensure();
    const mode = req.mode || 'sql';
    const payload = { ...req, mode };
    const t0 = performance.now();
    cheerpOSAddStringFile('/str/ptc-req.json', JSON.stringify(payload));
    let rc;
    try {
      rc = await cheerpjRunMain('ptc.host.Runner', this.jarPath, mode);
    } catch (e) {
      return { ok: false, error: 'The browser JVM failed: ' + (e && e.message ? e.message : e) };
    }
    let text = null;
    try {
      const blob = await cjFileBlob('/files/ptc/resp.json');
      text = await blob.text();
    } catch (e) {
      return { ok: false, error: 'No response from the browser JVM (exit code ' + rc + ').' };
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, error: 'Unreadable response: ' + text.slice(0, 200) };
    }
    if (req.captureArchive && data.ok) {
      try {
        if (rc !== 0) throw new Error('컴파일 런타임 종료 코드: ' + rc);
        const artifact = await cjFileBlob('/files/ptc/classes.jar');
        if (artifact.size < 4 || artifact.size > 8 * 1024 * 1024) throw new Error('JAR 크기 제한: 최대 8 MiB');
        // Capture here, before the queued next compilation can overwrite classes.jar.
        data.jar = await artifact.arrayBuffer();
      } catch (e) { return { ...data, ok: false, error: '가상 데스크톱 JAR: ' + e.message }; }
    }
    data.jvmMs = Math.round(performance.now() - t0);
    this.calls++;
    return data;
  }

  compile(sources, classpath) {
    return this.call({ mode: 'compile', sources, classpath: classpath || this.jarPath });
  }

  compileDesktop(sources) {
    return this.call({ mode: 'compile', sources, captureArchive: true, classpath: this.jarPath });
  }

  run({ sources, mainClass, args, stdin, classpath }) {
    return this.call({ mode: 'run', sources, mainClass, args: args || [], stdin: stdin || '', classpath: classpath || this.jarPath });
  }

  sql(statement) {
    return this.call({ mode: 'sql', sql: statement });
  }

  web({ sources, className, method, uri, query, body, sessionId, cookie, classpath, contextPath, target, jsp, resources }) {
    return this.call({
      mode: 'web',
      sources,
      classpath: classpath || this.jarPath,
      web: { className, method, uri, query, body, sessionId, cookie, contextPath, target, jsp, resources }
    });
  }

  dbinfo() {
    return this.call({ mode: 'dbinfo' });
  }

  resetDb() {
    return this.call({ mode: 'resetdb' });
  }
}

export function classInfo(source, fallback) {
  const pkg = /^\s*package\s+([A-Za-z0-9_.]+)\s*;/m.exec(source);
  const cls = /(?:^|\n)\s*public\s+(?:final\s+|abstract\s+)?(?:class|interface|enum|record)\s+([A-Za-z0-9_]+)/.exec(source)
    || /(?:^|\n)\s*(?:final\s+|abstract\s+)?(?:class|interface|enum|record)\s+([A-Za-z0-9_]+)/.exec(source);
  const name = cls ? cls[1] : fallback;
  return { packageName: pkg ? pkg[1] : '', className: name, qualified: (pkg ? pkg[1] + '.' : '') + name };
}

export function hasMain(source) {
  return /static\s+void\s+main\s*\(\s*(?:final\s+)?String\s*(?:\[\s*\]|\s+\.\.\.)/.test(source);
}
