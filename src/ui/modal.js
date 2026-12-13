import { el } from './dom.js';

/** Tek butonlu pencere; butona basılınca kapanır. */
/** `cancel` verilirse ikinci bir düğme eklenir; pencere onayda true, vazgeçmede false ile çözülür. */
export function showModal({ title, body, button, image, cancel, extra }) {
  return new Promise((resolve) => {
    const close = (ok) => { overlay.classList.add('closing'); setTimeout(() => overlay.remove(), 180); resolve(ok); };
    const overlay = el('div.modal-overlay', {},
      el('div.modal', {},
        image ? el('div.modal-image', {}, image) : null,
        el('h2', {}, title),
        el('p', {}, body),
        extra || null,
        el('div.modal-buttons', {},
          cancel ? el('button.secondary', { onClick: () => close(false) }, cancel) : null,
          el('button.primary', { onClick: () => close(true) }, button))));
    document.body.append(overlay);
  });
}
