// Mobile uses the existing workspace and runtime, not a parallel copy.
const layout = matchMedia('(max-width: 760px), (max-width: 1000px) and (max-height: 540px) and (pointer: coarse)');
const panes = new Set(['files', 'editor', 'outline', 'tools']);

export const isMobileLayout = () => layout.matches;

export function showMobilePane(pane) {
  if (!isMobileLayout() || !panes.has(pane)) return;
  const shell = document.getElementById('shell');
  shell.dataset.mobilePane = pane;
  for (const tab of document.querySelectorAll('#mobile-nav button')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.mobileTarget === pane));
  }
}

export function bindMobileLayout() {
  const viewport = window.visualViewport;
  const shell = document.getElementById('shell');
  if (viewport) {
    const fitKeyboard = () => {
      if (isMobileLayout() && viewport.scale === 1) {
        shell.style.setProperty('--phone-viewport', viewport.height + 'px');
      } else {
        shell.style.removeProperty('--phone-viewport');
      }
    };
    viewport.addEventListener('resize', fitKeyboard, { passive: true });
    layout.addEventListener('change', fitKeyboard);
    fitKeyboard();
  }
  document.getElementById('mobile-nav').addEventListener('click', e => {
    const target = e.target.closest('button[data-mobile-target]');
    if (!target) return;
    if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
    showMobilePane(target.dataset.mobileTarget);
  });
}
