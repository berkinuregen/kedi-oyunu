import { el } from './dom.js';
import { formatNumber } from '../core/format.js';
import { productionPerSec } from '../core/economy.js';
import { t } from '../core/i18n.js';

export function createHud(root) {
  const count = el('div.hud-count');
  const label = el('div.hud-label');
  const rate = el('div.hud-rate');
  root.append(el('div.hud-main', {}, el('span.hud-heart', {}, '♥'), count), label, rate);
  let last = '';
  return {
    update(state, lang) {
      const text = formatNumber(state.purrs);
      if (text !== last) {
        count.textContent = text;
        count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump');
        last = text;
      }
      label.textContent = t(lang, 'purrs');
      rate.textContent = t(lang, 'perSec', { n: formatNumber(productionPerSec(state)) });
    },
  };
}
