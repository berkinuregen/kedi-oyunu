import { el, icon, withIcons } from './dom.js';
import { pawRate } from '../core/perks.js';
import { formatNumber } from '../core/format.js';
import { adoptRow } from '../game.js';
import { t } from '../core/i18n.js';

/** Eşya listesinin altındaki "Kedileri Sahiplendir" kartı. */
export function createAdoptCard({ onAdopt }) {
  const title = el('div.adopt-title');
  const gain = el('div.adopt-gain');
  const hint = el('div.adopt-hint');
  const btn = el('button.adopt-btn', { onClick: () => onAdopt() });
  const node = el('div.adopt-card', {}, el('div.adopt-paw', {}, icon('paw', '.x2')), el('div.row-text', {}, title, gain, hint), btn);
  return {
    node,
    update(state, lang) {
      const r = adoptRow(state, lang);
      title.textContent = r.title;
      const g = r.enabled
        ? t(lang, 'adopt.gain', { n: formatNumber(r.gain), p: r.bonusPct })
        : t(lang, 'adopt.next', { n: formatNumber(r.remaining) });
      if (gain.dataset.text !== g) { gain.dataset.text = g; gain.replaceChildren(...withIcons(g)); }
      hint.textContent = t(lang, 'adopt.hint', { p: Math.round(100 * pawRate(state)) });
      btn.textContent = t(lang, 'adopt.button');
      btn.disabled = !r.enabled;
      node.classList.toggle('dim', !r.enabled);
    },
  };
}
