import { el, icon, withIcons } from './dom.js';

const MAX_FLOATS = 6;
const MAX_TOASTS = 2; // küçük ekranda üç bildirim sahneyi kapatıyordu

/** Kısa bildirim. HUD'un hemen altındaki #toasts kutusunda çıkar; HUD büyüyünce (pati, coşku rozeti) o da aşağı kayar, rozetleri örtmez. */
export function showToast(text, iconName) {
  // iconName bir ad ya da hazır bir düğüm (ör. eşya görseli) olabilir; ★ piksel ikonla çizilir
  const lead = typeof iconName === 'string' ? icon(iconName, '.x2') : iconName;
  const node = el('div.toast', {}, lead || null, el('span', {}, ...withIcons(text)));
  const box = document.getElementById('toasts') || document.body;
  box.append(node);
  // aynı anda en fazla 2 bildirim: fazlası sahneyi kapatmasın, en eskisi gider
  const all = box.querySelectorAll('.toast');
  for (let i = 0; i < all.length - MAX_TOASTS; i++) all[i].remove();
  setTimeout(() => node.classList.add('out'), 2200);
  setTimeout(() => node.remove(), 2600);
}

/** Dokunulan yerde yukarı süzülen "+N" yazısı. */
export function floatText(x, y, text) {
  // hızlı dokunuşta yazılar aynı noktada yığılmasın: biraz yana kayar, en çok 6 tane kalır
  const dx = Math.round((Math.random() - 0.5) * 28);
  const node = el('div.float-text', { style: { left: `${x + dx}px`, top: `${y}px` } }, text);
  document.body.append(node);
  const all = document.querySelectorAll('.float-text');
  for (let i = 0; i < all.length - MAX_FLOATS; i++) all[i].remove();
  setTimeout(() => node.remove(), 900);
}

/** Satın almada butondan fışkıran küçük kalpler. */
export function burstAt(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const d = 30 + Math.random() * 25;
    const node = el('div.burst', { style: { left: `${x}px`, top: `${y}px`, '--dx': `${Math.cos(a) * d}px`, '--dy': `${Math.sin(a) * d}px` } }, icon('heart'));
    node.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    node.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    document.body.append(node);
    setTimeout(() => node.remove(), 650);
  }
}
