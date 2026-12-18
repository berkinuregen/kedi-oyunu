// Zindan arayüzü: paneldeki sekme (kedi kartı, ekipman, enerji, bölümler) ve tam ekran tur tur dövüş katmanı.
import { el, assetUrl } from './dom.js';
import { t } from '../core/i18n.js';
import { formatNumber } from '../core/format.js';
import BREEDS from '../data/breeds.json';
import { catName } from '../core/names.js';
import {
  ZONES, FLOORS, MAX_ENERGY, MAX_LEVEL, INV_MAX, SLOTS, ENEMIES, activeCat, abilityOf, catStats, levelOf, trainCost,
  syncEnergy, nextEnergyMs, zoneOpen, equippedItems, salvageValue, fightView, autoAction,
} from '../core/dungeon.js';

const RARITY = Object.fromEntries(BREEDS.map((b) => [b.id, b.rarity]));
const pct = (x) => Math.round(x * 100);

function catSprite(breed, frames, cls = '.album-sprite') {
  const s = el(`div${cls}`, { style: { backgroundImage: `url(${assetUrl(`cats/${breed}/idle.png`)})` } });
  s.style.setProperty('--frames', frames); // CSS değişkeni style nesnesiyle atanamaz
  return s;
}

function clock(lang, ms) {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? t(lang, 'dungeon.hm', { h: Math.floor(m / 60), m: m % 60 }) : t(lang, 'dungeon.m', { m });
}

const itemValue = (it) => (it.slot === 'zil' ? `✦ +%${it.value}` : it.slot === 'tasma' ? `❤ +${it.value}` : `🗡 +${it.value}`);
const itemIcon = (slot) => el('span.dg-item-icon', { style: { backgroundImage: `url(${assetUrl(`dungeon/item-${slot}.png`)})` } });
const itemName = (lang, it) => `${t(lang, `rarity.${it.rarity}`)} ${t(lang, `dungeon.slot.${it.slot}`)}`;

function statsRow(st) {
  return el('div.dg-stats', {},
    el('span.dg-s.hp', {}, `❤ ${st.hp}`), el('span.dg-s.atk', {}, `🗡 ${st.atk}`), el('span.dg-s.crit', {}, `✦ %${pct(st.crit)}`));
}

export function createDungeonTab(root, { frames, onTrain, onPick, onEnter, onResume, onEquip, onUnequip, onSalvage }) {
  let key = '';
  let view = null; // null | 'pick' | 'details' | yuva adı (çanta)
  const tab = {
    update(state, lang, now) {
      const d = state.dungeon;
      syncEnergy(d, now);
      const cat = activeCat(state);
      const st = catStats(state, cat);
      const lv = levelOf(d.xp[cat]);
      const cost = trainCost(state, cat);
      const wait = nextEnergyMs(d, now);
      const k = [lang, cat, d.xp[cat] || 0, state.stars[cat] || 0, d.energy, Math.ceil(wait / 60000), JSON.stringify(d.best), d.collars.length,
        d.run ? `${d.run.zone}.${d.run.floor}` : '-', state.purrs >= cost, cost, view, state.breeds.length, d.items.length, JSON.stringify(d.equip),
        SLOTS.includes(view) ? trainCost(state, cat) && Math.round(salvageValue(state, { rarity: 'yaygin' })) : 0].join('|');
      if (k === key) return;
      key = k;
      const redraw = (v) => { view = v; key = ''; tab.update(state, lang, now); };
      const ab = abilityOf(cat);
      const xpText = lv.level >= MAX_LEVEL ? t(lang, 'dungeon.maxLevel') : t(lang, 'dungeon.xp', { a: lv.into, b: lv.need });
      const head = el('div.dg-cat', {},
        el('div.dg-cat-top', {},
          catSprite(cat, frames),
          el('div.dg-cat-info', {},
            el('div.dg-name', {}, catName(state, cat) || t(lang, `breed.${cat}`), el('span.dg-breed', {}, t(lang, `breed.${cat}`)), el('span.dg-lv', {}, t(lang, 'dungeon.level', { n: lv.level }))),
            el('div.dg-xpbar', {}, el('div.dg-xpfill', { style: { width: `${lv.need ? (100 * lv.into) / lv.need : 100}%` } }), el('span', {}, xpText)),
            el('button.dg-statbtn', { 'aria-expanded': String(view === 'details'), onClick: () => redraw(view === 'details' ? null : 'details') },
              statsRow(st), el('span.dg-more', {}, view === 'details' ? '▲' : '▼')))),
        view === 'details' ? sources(lang, cat, st) : null,
        el('div.dg-ability', {}, el('b', {}, `${t(lang, `dungeon.ability.${ab}`)}: `), t(lang, `dungeon.ability.${ab}.desc`)),
        el('div.dg-cat-btns', {},
          lv.level < MAX_LEVEL
            ? el('button.primary.dg-train', { disabled: state.purrs < cost || Boolean(d.run), onClick: () => onTrain(cat) }, t(lang, 'dungeon.train', { n: formatNumber(cost) }))
            : null,
          el('button.secondary.dg-pick', { disabled: Boolean(d.run), onClick: () => redraw(view === 'pick' ? null : 'pick') }, t(lang, 'dungeon.pick'))));
      const picker = view === 'pick' && !d.run ? picks(state, lang, frames, (b) => { onPick(b); redraw(null); }) : null;
      const gear = equipBlock(state, lang, cat, view, redraw, { onEquip, onUnequip, onSalvage });
      const energy = el('div.dg-energy', {},
        el('span.dg-dots', {}, Array.from({ length: MAX_ENERGY }, (_, i) => el(`span.dg-dot${i < d.energy ? '.on' : ''}`))),
        el('span', {}, d.energy >= MAX_ENERGY ? t(lang, 'dungeon.energyFull') : t(lang, 'dungeon.energyNext', { time: clock(lang, wait) })));
      const resume = d.run ? el('button.primary.dg-resume', { onClick: onResume },
        t(lang, 'dungeon.resume', { zone: t(lang, `dungeon.zone.${ZONES[d.run.zone].id}`), n: d.run.floor })) : null;
      const zones = el('div.dg-zones', {}, ZONES.map((z, i) => {
        const open = zoneOpen(state, i);
        const best = d.best[z.id] || 0;
        return el(`div.dg-zone${open ? '' : '.locked'}`, { 'data-zone': z.id },
          el('div.dg-zone-bg', { style: { backgroundImage: `url(${assetUrl(`dungeon/bg-${z.id}.png`)})` } }),
          el('div.dg-zone-text', {},
            el('div.dg-zone-name', {}, t(lang, `dungeon.zone.${z.id}`), d.collars.includes(z.id) ? el('span.dg-collar', { title: t(lang, 'dungeon.collar') }, '◆') : null),
            el('div.dg-zone-best', {}, open ? t(lang, 'dungeon.best', { n: best, max: FLOORS }) : t(lang, 'dungeon.locked'))),
          open ? el('button.primary.dg-enter', { disabled: Boolean(d.run) || d.energy < 1, onClick: () => onEnter(i) }, t(lang, 'dungeon.enter')) : null);
      }));
      root.replaceChildren(...[head, picker, gear, energy, resume, zones,
        el('div.dg-help', {}, t(lang, 'dungeon.help', { p: 5 * d.collars.length }))].filter(Boolean));
    },
  };
  return tab;
}

/** Gücün nereden geldiği: nadirlik tabanı, yıldız, seviye, eşya. */
function sources(lang, cat, st) {
  const p = st.parts;
  return el('div.dg-sources', {},
    el('div', {}, t(lang, 'dungeon.src.base', { r: t(lang, `rarity.${RARITY[cat] || 'yaygin'}`), hp: p.baseHp, atk: p.baseAtk })),
    el('div', {}, t(lang, 'dungeon.src.stars', { n: st.stars, m: p.starMult.toFixed(2) })),
    el('div', {}, t(lang, 'dungeon.src.level', { n: st.level, m: p.levelMult.toFixed(2) })),
    el('div', {}, t(lang, 'dungeon.src.gear', { hp: p.equip.hp, atk: p.equip.atk, c: pct(p.equip.crit) })),
    el('div', {}, t(lang, 'dungeon.src.crit')));
}

function picks(state, lang, frames, pick) {
  if (state.breeds.length < 2) return el('div.dg-note', {}, t(lang, 'dungeon.pickOnly'));
  return el('div.album-grid.dg-picker', {}, state.breeds.map((b) => {
    const st = catStats(state, b);
    return el(`button.album-card.r-${RARITY[b]}${b === activeCat(state) ? '.current' : ''}`, { 'data-breed': b, onClick: () => pick(b) },
      catSprite(b, frames), el('div.album-name', {}, catName(state, b) || t(lang, `breed.${b}`)), el('div.album-breed', {}, t(lang, `breed.${b}`)),
      el('div.dg-stat', {}, `${t(lang, 'dungeon.level', { n: st.level })} · ${t(lang, `dungeon.ability.${abilityOf(b)}`)}`),
      el('div.dg-stat', {}, `❤${st.hp} 🗡${st.atk}`));
  }));
}

/** Üç yuva; yuvaya dokununca o yuvanın eşyaları (tak / çıkar / boz) açılır. */
function equipBlock(state, lang, cat, view, redraw, { onEquip, onUnequip, onSalvage }) {
  const d = state.dungeon;
  const eq = equippedItems(state, cat);
  const slots = el('div.dg-slots', {}, SLOTS.map((s) => el(`button.dg-slot${eq[s] ? `.r-${eq[s].rarity}` : '.empty'}${view === s ? '.open' : ''}`,
    { 'data-slot': s, onClick: () => redraw(view === s ? null : s) },
    itemIcon(s), el('span.dg-slot-text', {}, el('b', {}, t(lang, `dungeon.slot.${s}`)), el('span', {}, eq[s] ? itemValue(eq[s]) : t(lang, 'dungeon.slot.empty'))))));
  const title = el('div.dg-gear-title', {}, el('span', {}, t(lang, 'dungeon.gear')), el('span', {}, t(lang, 'dungeon.bag', { n: d.items.length, max: INV_MAX })));
  if (!SLOTS.includes(view)) return el('div.dg-gear', {}, title, slots);
  const wornBy = (id) => Object.entries(d.equip).find(([, v]) => v[view] === id)?.[0];
  const list = d.items.filter((i) => i.slot === view).sort((a, b) => b.value - a.value);
  const rows = list.length ? list.map((it) => {
    const who = wornBy(it.id);
    return el(`div.dg-item.r-${it.rarity}`, { 'data-item': it.id },
      itemIcon(it.slot),
      el('div.dg-item-text', {}, el('b', {}, itemName(lang, it)), el('span', {}, itemValue(it)),
        who ? el('small', {}, t(lang, 'dungeon.worn', { cat: catName(state, who) || t(lang, `breed.${who}`) })) : null),
      who === cat
        ? el('button.secondary.dg-unequip', { disabled: Boolean(d.run), onClick: () => onUnequip(cat, view) }, t(lang, 'dungeon.unequip'))
        : el('button.primary.dg-equip', { disabled: Boolean(d.run), onClick: () => onEquip(cat, it.id) }, t(lang, 'dungeon.equip')),
      el('button.secondary.dg-salvage', { disabled: Boolean(d.run), onClick: () => onSalvage(it.id) }, t(lang, 'dungeon.salvage', { n: formatNumber(salvageValue(state, it)) })));
  }) : [el('div.dg-note', {}, t(lang, 'dungeon.bagEmpty'))];
  return el('div.dg-gear', {}, title, slots, el('div.dg-items', {}, rows));
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Düşmanın sıradaki hamlesi ve beklenen hasarı. */
function intentText(lang, v) {
  const a = Math.round(v.enemy.atk);
  if (v.intent === 'attack' && v.enemy.trait === 'hizli') return t(lang, 'dungeon.intent.attack2', { n: Math.round(a * 0.6) });
  if (v.intent === 'attack') return t(lang, 'dungeon.intent.attack', { n: a });
  if (v.intent === 'heavy') return t(lang, 'dungeon.intent.heavy', { n: a * 2 });
  if (v.intent === 'super') return t(lang, 'dungeon.intent.super', { n: a * 3 });
  return t(lang, `dungeon.intent.${v.intent}`);
}

/**
 * Dövüş katmanı: her tur oyuncu bir hamle seçer. actFn(action) → act() sonucu; leaveFn() → ganimet; onDone() kapanınca.
 */
export function openDungeonRun({ state, lang, frames, actFn, leaveFn, onDone }) {
  const overlay = el('div.dungeon-overlay');
  const close = () => { overlay.remove(); onDone(); };
  let busy = false;
  let auto = false;
  let leaving = false; // tur sürerken "Ganimetle dön"e basıldı: tur bitince dön
  let ui = null;
  const leave = () => { auto = false; leaving = false; result(t(lang, 'dungeon.left', { n: formatNumber(leaveFn()) }), true); };

  function hpBar(cls, now, max) {
    return el(`div.dg-hp${cls}`, {}, el('div.dg-hp-fill', { style: { width: `${Math.max(0, (100 * now) / max)}%` } }), el('span', {}, `${Math.max(0, Math.round(now))}/${max}`));
  }
  function setHp(bar, now, max) {
    bar.firstChild.style.width = `${Math.max(0, (100 * now) / max)}%`;
    bar.lastChild.textContent = `${Math.max(0, Math.round(now))}/${max}`;
  }

  function render() {
    const v = fightView(state);
    const zone = ZONES[v.zone];
    const fx = [v.fx.invis && `👻${v.fx.invis}`, v.fx.shield && `🛡${v.fx.shield}`].filter(Boolean).join(' ');
    const foeFx = [v.fx.scared && `😱${v.fx.scared}`, v.fx.bleed && `🩸${v.fx.bleed}`].filter(Boolean).join(' ');
    const catEl = el('div.dg-fighter.dg-me', {}, catSprite(v.cat, frames, '.album-sprite.dg-cat-sprite'));
    const foe = el(`div.dg-fighter.dg-foe${v.enemy.boss ? '.boss' : ''}`, {}, el('div.dg-enemy', { style: { backgroundImage: `url(${assetUrl(`dungeon/${v.enemy.type}.png`)})` } }));
    const catHp = hpBar('.me', v.catHp, v.catMax);
    const foeHp = hpBar('.foe', v.foeHp, v.enemy.maxHp);
    const danger = v.intent === 'heavy' || v.intent === 'super';
    const intent = el(`div.dg-intent.i-${v.intent}${danger ? '.danger' : ''}`, {}, intentText(lang, v));
    const ab = v.ability;
    const btn = (action, name, desc, disabled = false) => el(`button.primary.dg-act.a-${action}`, { 'data-action': action, disabled, onClick: () => turn(action) },
      el('b', {}, name), el('small', {}, desc));
    const actions = el('div.dg-actions', {},
      btn('pence', t(lang, 'dungeon.act.pence'), t(lang, 'dungeon.act.pence.desc', { n: v.atk })),
      btn('kacin', t(lang, 'dungeon.act.kacin'), t(lang, 'dungeon.act.kacin.desc')),
      btn('miyav', t(lang, 'dungeon.act.miyav'), t(lang, 'dungeon.act.miyav.desc')),
      btn('yetenek', t(lang, `dungeon.ability.${ab}`), v.abilityUsed ? t(lang, 'dungeon.act.used') : t(lang, `dungeon.ability.${ab}.desc`), v.abilityUsed));
    const autoBtn = el(`button.secondary.dg-auto${auto ? '.on' : ''}`, {
      'aria-pressed': String(auto),
      onClick: () => {
        auto = !auto;
        autoBtn.classList.toggle('on', auto);
        autoBtn.setAttribute('aria-pressed', String(auto));
        if (auto && !busy) turn(autoAction(state));
      },
    }, t(lang, 'dungeon.auto'));
    overlay.style.backgroundImage = `url(${assetUrl(`dungeon/bg-${zone.id}.png`)})`;
    overlay.replaceChildren(el('div.dg-box', {},
      el('div.dg-title', {}, `${t(lang, `dungeon.zone.${zone.id}`)} · ${t(lang, 'dungeon.floor', { n: v.floor, max: FLOORS })}`),
      el('div.dg-loot', {}, t(lang, 'dungeon.loot', { n: formatNumber(v.loot) })),
      el('div.dg-arena', {},
        el('div.dg-side', {}, el('div.dg-fx', {}, fx), catEl, catHp, el('div.dg-side-stats', {}, `🗡${v.atk} ✦%${pct(v.crit)}`)),
        el('div.dg-side', {}, intent, el('div.dg-fx', {}, foeFx), foe, foeHp, el('div.dg-side-stats', {}, `🗡${Math.round(v.enemy.atk)}`))),
      el('div.dg-enemy-name', {}, (v.enemy.boss ? `${t(lang, 'dungeon.boss')} ` : '') + t(lang, `dungeon.enemy.${v.enemy.type}`)),
      el('div.dg-hint', {}, t(lang, `dungeon.trait.${ENEMIES[v.enemy.type].trait}`)),
      actions,
      el('div.dg-run-btns', {}, autoBtn,
        el('button.secondary.dg-leave', { onClick: () => { auto = false; if (busy) leaving = true; else leave(); } }, t(lang, 'dungeon.leave')))));
    ui = { v, catEl, foe, catHp, foeHp };
    return ui;
  }

  function float(target, text, cls = '') {
    const f = el(`div.dg-float${cls}`, {}, text);
    target.append(f);
    setTimeout(() => f.remove(), 800);
  }
  const bump = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

  async function turn(action) {
    if (busy) return;
    busy = true;
    const { v, catEl, foe, catHp, foeHp } = ui;
    overlay.querySelectorAll('.dg-actions button').forEach((b) => { b.disabled = true; });
    overlay.querySelector(`[data-action="${action}"]`)?.classList.add('chosen');
    let hpC = v.catHp;
    let hpF = v.foeHp;
    const res = actFn(action);
    if (!res) { busy = false; render(); return; }
    const step = auto ? 200 : 300;
    for (const e of res.events) {
      const mine = e.who === 'cat';
      if (e.kind === 'hit') {
        bump(mine ? catEl : foe, 'lunge');
        await wait(step / 2);
        const def = mine ? foe : catEl;
        bump(def, 'hit');
        float(def, `-${formatNumber(e.dmg)}${e.crit ? '!' : ''}`, e.crit ? '.crit' : e.heavy ? '.heavy' : '');
        if (mine) hpF -= e.dmg; else hpC -= e.dmg;
      } else if (e.kind === 'bleed') { float(foe, `-${e.dmg}`, '.bleed'); hpF -= e.dmg; }
      else if (e.kind === 'heal') { float(mine ? catEl : foe, `+${e.heal}`, '.heal'); if (mine) hpC += e.heal; else hpF += e.heal; }
      else if (e.kind === 'miss') float(mine ? foe : catEl, t(lang, 'dungeon.fx.miss'), '.miss');
      else if (e.kind === 'ability') float(catEl, t(lang, `dungeon.ability.${e.ability}`), '.ability');
      else float(mine ? catEl : foe, t(lang, `dungeon.fx.${e.kind}`), '.status');
      setHp(foeHp, Math.min(hpF, v.enemy.maxHp), v.enemy.maxHp);
      setHp(catHp, Math.min(hpC, v.catMax), v.catMax);
      await wait(step);
    }
    await wait(150);
    busy = false;
    if (res.outcome !== null) leaving = false;
    if (res.outcome === 'lost') { auto = false; result(t(lang, 'dungeon.lost', { n: formatNumber(res.loot) }), true); }
    else if (res.outcome === 'cleared') {
      auto = false;
      result(winText(res) + t(lang, res.collar ? 'dungeon.cleared' : 'dungeon.clearedAgain', { n: formatNumber(res.loot), p: 5 }), true, true, res);
    } else if (res.outcome === 'won') result(winText(res), false, false, res);
    else if (leaving) leave();
    else {
      render();
      if (auto) setTimeout(() => { if (auto && !busy && overlay.isConnected && state.dungeon.run) turn(autoAction(state)); }, 250);
    }
  }

  function winText(res) {
    return `${t(lang, 'dungeon.won', { xp: res.xp, n: formatNumber(res.gained) })} ${res.levelUp ? `${t(lang, 'dungeon.levelUp', { n: res.levelUp })} ` : ''}`;
  }

  function result(text, end, party = false, res = null) {
    const box = overlay.querySelector('.dg-box');
    const drop = res?.item ? el(`div.dg-item.dg-drop.r-${res.item.rarity}`, {}, itemIcon(res.item.slot),
      el('div.dg-item-text', {}, el('b', {}, itemName(lang, res.item)), el('span', {}, itemValue(res.item)),
        el('small', {}, res.salvaged ? t(lang, 'dungeon.itemSalvaged', { n: formatNumber(res.salvaged) }) : t(lang, 'dungeon.itemGot')))) : null;
    const panel = el(`div.dg-result${party ? '.party' : ''}${res?.levelUp ? '.lvup' : ''}`, {},
      ...[el('p', {}, text), drop,
        end
          ? el('button.primary.dg-ok', { onClick: close }, 'OK')
          : el('div.dg-result-btns', {},
            el('button.primary.dg-next', { onClick: () => { render(); if (auto) turn(autoAction(state)); } }, t(lang, 'dungeon.next')),
            el('button.secondary.dg-back', { onClick: leave }, t(lang, 'dungeon.back')))].filter(Boolean));
    box.querySelector('.dg-result')?.remove();
    box.querySelectorAll('.dg-actions, .dg-run-btns, .dg-hint, .dg-intent').forEach((n) => n.remove());
    box.append(panel);
  }

  document.body.append(overlay);
  render();
  return overlay;
}
