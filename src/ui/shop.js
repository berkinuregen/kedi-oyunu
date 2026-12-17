import { el, assetUrl, icon, pixelFit, setArtSrc } from './dom.js';
import { formatNumber } from '../core/format.js';
import { tapUpgradeCost } from '../core/economy.js';
import { shopRows, upgradeRows, venueRow, tapRow as tapInfo } from '../game.js';
import { t } from '../core/i18n.js';
import { itemArt } from '../data/items.js';
import { createAdoptCard } from './adopt.js';

const BUY_MODES = [1, 10, 'max'];

export function createShop(root, { onBuy, onBuyTap, onBuyUpgrade, onAdopt, onMoveVenue }) {
  const adoptCard = createAdoptCard({ onAdopt });
  let key = '';
  let rows = {};
  let tapRow = null;
  let modeBar = null;
  let mode = 1; // toplu alım kipi
  const rowCount = {}; // satır → şu an alınacak adet

  let venueNode = null; // sıradaki mekân satırı (otelde yok)
  let strip = null;
  let stripKey = '';

  /** Satır: ikon kutusu, yazılar, adet ve fiyat düğmesi (kilitliyken kalp yerine kilit ikonu). */
  function rowNode({ src, refSrc, art, onClick }) {
    const name = el('div.row-name');
    const desc = el('div.row-effect');
    const detail = el('div.row-detail');
    const owned = el('div.row-owned');
    const cost = el('span.row-cost');
    const btn = el('button.row-buy', { onClick }, icon('heart'), icon('lock'), cost);
    const img = art || pixelFit(setArtSrc(el('img.row-icon', { alt: '' }), src, refSrc), 44, refSrc);
    const node = el('div.row', {}, el('div.row-icon-wrap', {}, img), el('div.row-text', {}, name, desc, detail), owned, btn);
    return { node, name, desc, detail, owned, cost, btn, img };
  }

  function build(state, lang) {
    root.replaceChildren();
    strip = el('div.upgrade-strip');
    stripKey = '';
    root.append(strip);
    // sevgi eli: miyavlayan sarmanın ilk karesi, 2× büyütülmüş (CSS .row-icon-cat)
    const cat = el('div.row-icon-cat', { style: { backgroundImage: `url(${assetUrl('cats/sarman/idle.png')})` } });
    tapRow = rowNode({ art: cat, onClick: (e) => onBuyTap(e) });
    root.append(tapRow.node);
    // sıradaki mekân (eşyalardan sonra eklenir): küçük resmi mekânın zemininden bir kesit
    const vr = venueRow(state, lang);
    venueNode = null;
    if (vr) {
      const art = el('div.row-icon-venue', { style: { backgroundImage: `url(${assetUrl(`venues/${vr.venue}.png`)})` } });
      venueNode = rowNode({ art, onClick: (e) => onMoveVenue(e) });
      venueNode.node.classList.add('venue-row');
    }
    // toplu alım kipi: ×1 / ×10 / Max (yalnızca arayüzde, kayda yazılmaz)
    modeBar = el('div.seg.buy-mode', {}, ...BUY_MODES.map((m) =>
      el('button', { 'data-mode': String(m), onClick: () => { mode = m; } }, m === 'max' ? t(lang, 'buy.max') : `×${m}`)));
    root.append(modeBar);
    rows = {};
    for (const r of shopRows(state, lang, mode)) {
      rows[r.id] = rowNode({ src: assetUrl(itemArt(r.id, state.upgrades?.[r.id] || 0)), refSrc: assetUrl(itemArt(r.id, 0)), onClick: (e) => onBuy(r.id, rowCount[r.id] || 1, e) });
      root.append(rows[r.id].node);
    }
    // sıradaki mekân eşyaların altında: alınabilecek ilk eşya küçük ekranda da görünsün
    if (venueNode) root.append(venueNode.node);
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
        // kısa kutucuklar yan yana kayar: dört geliştirme dükkânı aşağı itmez
        const tiles = el('div.upgrade-list');
        strip.append(el('div.upgrade-title', {}, t(lang, 'upgrades.title')), tiles);
        for (const u of list) {
          const cost = el('span.row-cost');
          const btn = el('button.row-buy', { onClick: (e) => onBuyUpgrade(u.id, e) }, icon('heart'), cost);
          // şimdiki kademe → ok → alınacak kademe (44 px kutuda tam piksel: küçük eşyalar 2× büyür, farkı okunur)
          const ref = assetUrl(itemArt(u.id, 0));
          const cur = pixelFit(setArtSrc(el('img.row-icon', { alt: '' }), assetUrl(itemArt(u.id, u.tier - 1)), ref), 44, ref);
          const next = pixelFit(setArtSrc(el('img.row-icon', { alt: '' }), assetUrl(itemArt(u.id, u.tier)), ref), 44, ref);
          tiles.append(el('div.upgrade-row', { 'data-item': u.id },
            el('div.upgrade-head', {},
              el('div.upgrade-art', {}, el('div.row-icon-wrap', {}, cur), el('span.upgrade-arrow', {}, '→'), el('div.row-icon-wrap', {}, next)),
              el('div.row-name', {}, u.name)),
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
      const vr = venueRow(state, lang);
      if (venueNode && vr) {
        venueNode.name.textContent = vr.name;
        venueNode.desc.textContent = vr.effect;
        venueNode.detail.textContent = vr.detail;
        venueNode.cost.textContent = formatNumber(vr.cost);
        venueNode.btn.disabled = !vr.affordable;
      }
      modeBar.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === String(mode)));
      for (const r of shopRows(state, lang, mode)) {
        const v = rows[r.id];
        rowCount[r.id] = r.count;
        v.name.textContent = r.locked ? r.lockedLabel : r.name;
        v.desc.textContent = r.locked ? '' : r.effect;
        v.detail.textContent = r.locked ? '' : r.detail;
        v.owned.textContent = r.owned ? t(lang, 'owned', { n: r.owned }) : '';
        v.cost.textContent = r.locked ? '' : (r.count > 1 ? `×${r.count} ` : '') + formatNumber(r.cost);
        v.btn.disabled = !r.affordable;
        v.node.classList.toggle('locked', r.locked);
        // geliştirme alınınca ikon yeni kademe görseline geçer
        const want = assetUrl(itemArt(r.id, state.upgrades?.[r.id] || 0));
        // data-want: düşmüş (404) ikon her güncellemede yeniden istenmesin
        if (v.img.dataset.want !== want) { const ref = assetUrl(itemArt(r.id, 0)); setArtSrc(v.img, want, ref); pixelFit(v.img, 44, ref); }
      }
    },
  };
}
