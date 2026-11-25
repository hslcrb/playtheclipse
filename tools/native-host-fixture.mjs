import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Test harness for audited fixtures only. Never register this in the web app.
export function createNativeHostFixture() {
  const scratch = mkdtempSync(join(tmpdir(), 'ptc-examples-'));
  const classpath = resolve('vendor/ptc-host.jar');
  const reqPath = join(scratch, 'request.json');
  const respPath = join(scratch, 'resp.json');
  return {
    call(req) {
      rmSync(respPath, { force: true });
      writeFileSync(reqPath, JSON.stringify({ ...req, classpath }));
      execFileSync('java', ['-Djava.security.manager=disallow', '-Dptc.base=' + scratch, '-Dptc.req=' + reqPath,
        '-cp', classpath, 'ptc.host.Runner', req.mode], { timeout: 22000, stdio: ['ignore', 'pipe', 'pipe'] });
      const result = JSON.parse(readFileSync(respPath, 'utf8'));
      if (req.captureArchive && result.ok) result.archiveFixture = Array.from(readFileSync(join(scratch, 'classes.jar')));
      return result;
    },
    clean() { rmSync(scratch, { recursive: true, force: true }); }
  };
}
