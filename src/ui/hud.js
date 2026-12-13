import { el } from './dom.js';
import { formatNumber } from '../core/format.js';
import { productionPerSec, isFrenzy, FRENZY_MULT } from '../core/economy.js';
import { t } from '../core/i18n.js';

export function createHud(root) {
  const count = el('div.hud-count');
  const label = el('div.hud-label');
  const rate = el('div.hud-rate');
  const pawCount = el('span');
  const paws = el('div.hud-paws', {}, pixelPaw(), pawCount);
  const frenzy = el('div.hud-frenzy');
  frenzy.hidden = true;
  root.append(el('div.hud-main', {}, el('span.hud-heart', {}, '♥'), count), label, rate, frenzy, paws);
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
      paws.hidden = !(state.paws > 0);
      pawCount.textContent = formatNumber(state.paws || 0);
      paws.title = t(lang, 'paws');
      frenzy.hidden = !isFrenzy(state);
      if (isFrenzy(state)) frenzy.textContent = t(lang, 'frenzy.badge', { m: FRENZY_MULT, s: Math.ceil((state.frenzyUntil - state.lastSeen) / 1000) });
      rate.textContent = t(lang, 'perSec', { n: formatNumber(productionPerSec(state)) });
    },
  };
}

/** 7×7 piksel pati ikonu (SVG, keskin kenarlı). */
function pixelPaw() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 7 7');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'hud-paw-icon');
  const map = ['.#.#.#.', '.......', '#.....#', '..###..', '.#####.', '.#####.', '..#.#..'];
  map.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1); r.setAttribute('height', 1);
    r.setAttribute('fill', '#ffd666');
    svg.append(r);
  }));
  return svg;
}
