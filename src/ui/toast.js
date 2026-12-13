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

/** Satın almada butondan fışkıran küçük kalpler. */
export function burstAt(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const d = 30 + Math.random() * 25;
    const node = el('div.burst', { style: { left: `${x}px`, top: `${y}px`, '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d}px` } }, '♥');
    node.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    node.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    document.body.append(node);
    setTimeout(() => node.remove(), 650);
  }
}
