import { el } from './dom.js';

export function showToast(text) {
  const node = el('div.toast', {}, text);
  document.body.append(node);
  setTimeout(() => node.classList.add('out'), 2200);
  setTimeout(() => node.remove(), 2600);
}

/** Dokunulan yerde yukarı süzülen "+N" yazısı. */
export function floatText(x, y, text) {
  const node = el('div.float-text', { style: { left: `${x}px`, top: `${y}px` } }, text);
  document.body.append(node);
  setTimeout(() => node.remove(), 900);
}
