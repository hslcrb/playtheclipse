import { isLaunchRequest, isWorkbenchOrigin, projectMountPath } from './desktop-protocol.js';

const params = new URLSearchParams(location.hash.slice(1));
const parentOrigin = params.get('origin');
const nonce = params.get('nonce');
const warning = document.getElementById('runtime-warning');
const display = document.getElementById('virtual-display');
const validParent = window.parent !== window && parentOrigin !== location.origin &&
  isWorkbenchOrigin(parentOrigin) && /^[a-f0-9]{32}$/.test(nonce || '');
const send = (type, detail = {}) => window.parent.postMessage({ ptcDesktop: type, nonce, ...detail }, parentOrigin);
let launched = false;
let failed = false;

function fail(e) {
  if (failed) return;
  failed = true;
  const error = e instanceof Error ? e.message : String(e);
  warning.hidden = false;
  warning.textContent = 'Java 앱 실행 실패: ' + error;
  send('error', { error });
}
function loadCheerpJ() {
  const script = document.createElement('script');
  script.src = new URL('../vendor/cj4loader.js', import.meta.url);
  return new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = () => reject(new Error('CheerpJ 로더를 불러오지 못했습니다.'));
    document.head.appendChild(script);
  });
}

if (!validParent) {
  warning.textContent = '이 화면은 PlayTheClipse 워크벤치에서 열어 주세요.';
} else {
  window.addEventListener('message', async event => {
    const request = event.data;
    if (event.source !== window.parent || event.origin !== parentOrigin ||
        request?.nonce !== nonce || request.ptcDesktop !== 'launch' || launched) return;
    launched = true;
    if (!isLaunchRequest(request)) { fail(new Error('클래스 또는 가상 파일 데이터가 올바르지 않습니다.')); return; }

    const timer = setTimeout(() => fail(new Error('브라우저 JVM을 시작하지 못했습니다. 네트워크를 확인하고 새로 실행하세요.')), 90000);
    try {
      send('booting');
      await loadCheerpJ();
      await cheerpjInit({ version: 8, status: 'none', clipboardMode: 'java', enableInputMethods: true });
      if (failed) return;
      cheerpOSAddStringFile('/str/desktop-app.jar', new Uint8Array(request.jar));
      for (const file of request.resources) {
        cheerpOSAddStringFile(projectMountPath(file.path),
          file.data instanceof ArrayBuffer ? new Uint8Array(file.data) : file.data);
      }
      display.hidden = false;
      warning.hidden = true;
      cheerpjCreateDisplay(-1, -1, display);
      clearTimeout(timer);
      send('display');
      const rc = await cheerpjRunMain(request.mainClass, '/str/desktop-app.jar');
      if (rc !== 0) throw new Error('Java 종료 코드: ' + rc);
      send('returned');
    } catch (e) { fail(e); }
    finally { clearTimeout(timer); }
  });
  send('ready');
}
