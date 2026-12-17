import { el, icon } from './dom.js';
import { formatNumber } from '../core/format.js';
import { productionPerSec, isFrenzy } from '../core/economy.js';
import { frenzyMult } from '../core/perks.js';
import { t } from '../core/i18n.js';

export function createHud(root) {
  const count = el('div.hud-count');
  const label = el('div.hud-label');
  const rate = el('div.hud-rate');
  const tapRate = el('div.hud-taprate'); // anlık dokunuş mırlaması (dokunmayınca gizli)
  tapRate.hidden = true;
  const pawCount = el('span');
  const paws = el('div.hud-paws', {}, icon('paw'), pawCount);
  const frenzy = el('div.hud-frenzy');
  frenzy.hidden = true;
  root.append(el('div.hud-main', {}, icon('heart', '.x3.hud-heart'), count), label, rate, tapRate, frenzy, paws);
  let last = '';
  return {
    update(state, lang, { tapPerSec = 0 } = {}) {
      const text = formatNumber(state.purrs);
      if (text !== last) {
        count.textContent = text;
        count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump');
        last = text;
      }
      label.textContent = t(lang, 'purrs');
      paws.hidden = !(state.paws > 0);
      pawCount.textContent = formatNumber(state.paws || 0);
      paws.title = t(lang, 'paws');
      frenzy.hidden = !isFrenzy(state);
      if (isFrenzy(state)) frenzy.textContent = t(lang, 'frenzy.badge', { m: frenzyMult(state), s: Math.ceil((state.frenzyUntil - state.lastSeen) / 1000) });
      rate.textContent = t(lang, 'perSec', { n: formatNumber(productionPerSec(state)) });
      tapRate.hidden = !(tapPerSec > 0);
      if (tapPerSec > 0) tapRate.textContent = t(lang, 'tapPerSec', { n: formatNumber(tapPerSec) });
    },
  };
}
