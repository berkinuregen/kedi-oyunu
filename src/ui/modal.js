import { el } from './dom.js';

/** Tek butonlu pencere; butona basılınca kapanır. */
export function showModal({ title, body, button, image }) {
  return new Promise((resolve) => {
    const close = () => { overlay.classList.add('closing'); setTimeout(() => overlay.remove(), 180); resolve(); };
    const overlay = el('div.modal-overlay', {},
      el('div.modal', {},
        image ? el('div.modal-image', {}, image) : null,
        el('h2', {}, title),
        el('p', {}, body),
        el('button.primary', { onClick: close }, button)));
    document.body.append(overlay);
  });
}
