import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { translateJsp } from '../src/web/js/jsp.js';
import { SAMPLES } from '../src/web/js/project.js';

const jsp = SAMPLES.web.find(f => f.path.endsWith('students.jsp'));
const out = translateJsp(jsp.text, jsp.path);
fs.mkdirSync('.tmp/jsp', { recursive: true });
fs.writeFileSync('.tmp/jsp/req.json', JSON.stringify({
  mode: 'web',
  classpath: '/workspace/playtheclipse/build/ptc-host.jar',
  sources: [{ path: 'src/jsp/_jsp_students.java', text: out.source }],
  web: { className: 'jsp._jsp_students', method: 'GET', uri: '/app/students.jsp', query: '?grade=3' }
}, null, 1));
fs.rmSync('.tmp/jsp/base', { recursive: true, force: true });
fs.mkdirSync('.tmp/jsp/base', { recursive: true });
execFileSync('/workspace/tools/jdk-linux/bin/java', ['-Dptc.base=/workspace/playtheclipse/.tmp/jsp/base', '-Dptc.req=/workspace/playtheclipse/.tmp/jsp/req.json', '-cp', 'build/ptc-host.jar', 'ptc.host.Runner', 'web'], { stdio: 'inherit' });
const resp = JSON.parse(fs.readFileSync('.tmp/jsp/base/resp.json', 'utf8'));
console.log('ok', resp.ok, 'status', resp.status, 'error', resp.error);
if (resp.diagnostics) console.log(JSON.stringify(resp.diagnostics, null, 1));
console.log((resp.body || '').slice(0, 600));
console.log('--- generated source ---');
console.log(out.source.slice(0, 1200));
