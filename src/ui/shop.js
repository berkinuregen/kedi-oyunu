import { el, assetUrl } from './dom.js';
import { formatNumber } from '../core/format.js';
import { tapUpgradeCost } from '../core/economy.js';
import { shopRows, upgradeRows, tapRow as tapInfo } from '../game.js';
import { t } from '../core/i18n.js';
import { createAdoptCard } from './adopt.js';

export function createShop(root, { onBuy, onBuyTap, onBuyUpgrade, onAdopt }) {
  const adoptCard = createAdoptCard({ onAdopt });
  let key = '';
  let rows = {};
  let tapRow = null;
  let strip = null;
  let stripKey = '';

  function rowNode({ icon, onClick }) {
    const name = el('div.row-name');
    const desc = el('div.row-effect');
    const detail = el('div.row-detail');
    const owned = el('div.row-owned');
    const cost = el('span.row-cost');
    const btn = el('button.row-buy', { onClick }, el('span.row-heart', {}, '♥'), cost);
    const img = el('img.row-icon', { src: icon, alt: '' });
    const node = el('div.row', {}, el('div.row-icon-wrap', {}, img), el('div.row-text', {}, name, desc, detail), owned, btn);
    return { node, name, desc, detail, owned, cost, btn, img };
  }

  function build(state, lang) {
    root.replaceChildren();
    strip = el('div.upgrade-strip');
    stripKey = '';
    root.append(strip);
    tapRow = rowNode({ icon: assetUrl('cats/sarman/meow.png'), onClick: (e) => onBuyTap(e) });
    tapRow.img.classList.add('row-icon-sprite');
    root.append(tapRow.node);
    rows = {};
    for (const r of shopRows(state, lang)) {
      rows[r.id] = rowNode({ icon: assetUrl(`items/${r.id}.png`), onClick: (e) => onBuy(r.id, e) });
      root.append(rows[r.id].node);
    }
    root.append(adoptCard.node);
  }

  /** Geliştirmeler şeridi: yalnızca satırlar değişince yeniden kurulur, aksi halde yalnızca düğmeler güncellenir. */
  function updateStrip(state, lang) {
    const list = upgradeRows(state, lang);
    const k = list.map((u) => `${u.id}:${u.tier}`).join(',');
    if (k !== stripKey) {
      stripKey = k;
      strip.replaceChildren();
      if (list.length) {
        strip.append(el('div.upgrade-title', {}, t(lang, 'upgrades.title')));
        for (const u of list) {
          const cost = el('span.row-cost');
          const btn = el('button.row-buy', { onClick: (e) => onBuyUpgrade(u.id, e) }, el('span.row-heart', {}, '♥'), cost);
          const img = el('img.row-icon', { src: assetUrl(`items/${u.id}.png`), alt: '' });
          strip.append(el('div.upgrade-row', { 'data-item': u.id },
            el('div.row-icon-wrap', {}, img),
            el('div.row-text', {}, el('div.row-name', {}, u.name)),
            btn));
        }
      }
    }
    strip.querySelectorAll('.upgrade-row').forEach((node, i) => {
      const u = list[i];
      node.querySelector('.row-cost').textContent = formatNumber(u.cost);
      node.querySelector('.row-buy').disabled = !u.affordable;
    });
  }

  return {
    update(state, lang) {
      const k = `${lang}|${state.venue}`;
      if (k !== key) { build(state, lang); key = k; }
      updateStrip(state, lang);
      adoptCard.update(state, lang);
      const tapCost = tapUpgradeCost(state.tapLevel);
      tapRow.name.textContent = t(lang, 'tapUpgrade.name');
      tapRow.desc.textContent = tapInfo(state, lang).effect;
      tapRow.detail.textContent = t(lang, 'tapUpgrade.desc');
      tapRow.owned.textContent = t(lang, 'level', { n: state.tapLevel });
      tapRow.cost.textContent = formatNumber(tapCost);
      tapRow.btn.disabled = state.purrs < tapCost;
      for (const r of shopRows(state, lang)) {
        const v = rows[r.id];
        v.name.textContent = r.locked ? r.lockedLabel : r.name;
        v.desc.textContent = r.locked ? '' : r.effect;
        v.detail.textContent = r.locked ? '' : r.detail;
        v.owned.textContent = r.owned ? t(lang, 'owned', { n: r.owned }) : '';
        v.cost.textContent = r.locked ? '🔒' : formatNumber(r.cost);
        v.btn.disabled = !r.affordable;
        v.node.classList.toggle('locked', r.locked);
      }
    },
  };
}
