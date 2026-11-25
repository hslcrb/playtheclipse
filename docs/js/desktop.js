import { desktopRuntimeUrl, isLaunchRequest } from './desktop-protocol.js';

export class VirtualDesktop {
  constructor(container, onUpdate) {
    this.container = container;
    this.onUpdate = onUpdate;
    this.frame = null;
    this.dispose = null;
  }

  stop() {
    this.dispose?.();
    this.frame?.remove();
    this.dispose = null;
    this.frame = null;
  }

  launch({ jar, mainClass, resources }) {
    const request = { jar, mainClass, resources };
    if (!isLaunchRequest(request)) throw new Error('가상 데스크톱 실행 데이터가 올바르지 않거나 너무 큽니다.');
    const url = desktopRuntimeUrl(location.href);
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), v => v.toString(16).padStart(2, '0')).join('');
    url.hash = new URLSearchParams({ origin: location.origin, nonce }).toString();
    this.stop();
    const frame = document.createElement('iframe');
    frame.className = 'ptc-desktop-frame';
    frame.title = 'Java 가상 데스크톱';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.referrerPolicy = 'no-referrer';
    frame.src = url.href;
    let launchSent = false;
    const onMessage = event => {
      const data = event.data;
      if (this.frame !== frame || event.source !== frame.contentWindow ||
          event.origin !== url.origin || data?.nonce !== nonce) return;
      if (data.ptcDesktop === 'ready' && !launchSent) {
        launchSent = true;
        clearTimeout(timer);
        const transfer = [jar, ...resources.flatMap(f => f.data instanceof ArrayBuffer ? [f.data] : [])];
        frame.contentWindow.postMessage({ ptcDesktop: 'launch', nonce, ...request }, url.origin, transfer);
      } else if (['booting', 'display', 'returned', 'error'].includes(data.ptcDesktop) && launchSent) {
        this.onUpdate(data.ptcDesktop, typeof data.error === 'string' ? data.error.slice(0, 600) : '');
      }
    };
    const timer = setTimeout(() => {
      this.stop();
      this.onUpdate('error', '가상 데스크톱 페이지를 연결하지 못했습니다. 로컬 실행은 npm run start:desktop도 실행하세요.');
    }, 15000);
    window.addEventListener('message', onMessage);
    this.dispose = () => { window.removeEventListener('message', onMessage); clearTimeout(timer); };
    this.frame = frame;
    this.container.append(frame);
  }
}
