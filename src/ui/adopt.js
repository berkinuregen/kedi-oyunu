import { el } from './dom.js';
import { formatNumber } from '../core/format.js';
import { adoptRow } from '../game.js';
import { t } from '../core/i18n.js';

/** Eşya listesinin altındaki "Kedileri Sahiplendir" kartı. */
export function createAdoptCard({ onAdopt }) {
  const title = el('div.adopt-title');
  const gain = el('div.adopt-gain');
  const hint = el('div.adopt-hint');
  const btn = el('button.adopt-btn', { onClick: () => onAdopt() });
  const node = el('div.adopt-card', {}, el('div.adopt-paw', {}, '🐾'), el('div.row-text', {}, title, gain, hint), btn);
  return {
    node,
    update(state, lang) {
      const r = adoptRow(state, lang);
      title.textContent = r.title;
      gain.textContent = r.enabled
        ? t(lang, 'adopt.gain', { n: formatNumber(r.gain), p: r.bonusPct })
        : t(lang, 'adopt.next', { n: formatNumber(r.remaining) });
      hint.textContent = t(lang, 'adopt.hint');
      btn.textContent = t(lang, 'adopt.button');
      btn.disabled = !r.enabled;
      node.classList.toggle('dim', !r.enabled);
    },
  };
}
