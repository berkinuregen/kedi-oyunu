// Zindan arayüzü: paneldeki sekme (kedi, eğitim, enerji, bölümler) ve tam ekran dövüş katmanı.
import { el, assetUrl } from './dom.js';
import { t } from '../core/i18n.js';
import { formatNumber } from '../core/format.js';
import BREEDS from '../data/breeds.json';

const RARITY = Object.fromEntries(BREEDS.map((b) => [b.id, b.rarity]));
import {
  ZONES, FLOORS, MAX_ENERGY, MAX_TRAINING, TACTICS, ENEMIES, activeCat, catPower, maxHp, trainCost,
  syncEnergy, nextEnergyMs, zoneOpen, currentEnemy,
} from '../core/dungeon.js';

function catSprite(breed, frames, cls = '.album-sprite') {
  const s = el(`div${cls}`, { style: { backgroundImage: `url(${assetUrl(`cats/${breed}/idle.png`)})` } });
  s.style.setProperty('--frames', frames); // CSS değişkeni style nesnesiyle atanamaz
  return s;
}

function clock(lang, ms) {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? t(lang, 'dungeon.hm', { h: Math.floor(m / 60), m: m % 60 }) : t(lang, 'dungeon.m', { m });
}

export function createDungeonTab(root, { frames, onTrain, onPick, onEnter, onResume }) {
  let key = '';
  let picking = false;
  const tab = {
    update(state, lang, now) {
      const d = state.dungeon;
      syncEnergy(d, now);
      const cat = activeCat(state);
      const cost = trainCost(state, cat);
      const lvl = d.training[cat] || 0;
      const wait = nextEnergyMs(d, now);
      const k = [lang, cat, lvl, state.stars[cat] || 0, d.energy, Math.ceil(wait / 60000), JSON.stringify(d.best), d.collars.length,
        d.run ? `${d.run.zone}.${d.run.floor}` : '-', state.purrs >= cost, picking, state.breeds.length].join('|');
      if (k === key) return;
      key = k;
      const head = el('div.dg-cat',
        {},
        catSprite(cat, frames),
        el('div.dg-cat-info', {},
          el('div.dg-name', {}, t(lang, `breed.${cat}`)),
          el('div.dg-stat', {}, t(lang, 'dungeon.power', { n: Math.round(catPower(state, cat)) })),
          el('div.dg-stat', {}, t(lang, 'dungeon.training', { n: lvl, max: MAX_TRAINING })),
          el('div.dg-cat-btns', {},
            lvl < MAX_TRAINING
              ? el('button.primary.dg-train', { disabled: state.purrs < cost, onClick: () => onTrain(cat) }, t(lang, 'dungeon.train', { n: formatNumber(cost) }))
              : null,
            state.breeds.length > 1 && !d.run ? el('button.secondary.dg-pick', { onClick: () => { picking = !picking; key = ''; tab.update(state, lang, now); } }, t(lang, 'dungeon.pick')) : null)));
      const picker = picking && !d.run ? el('div.album-grid.dg-picker', {}, state.breeds.map((b) => el(`button.album-card.r-${RARITY[b]}`, {
        'data-breed': b,
        onClick: () => { onPick(b); picking = false; key = ''; tab.update(state, lang, now); },
      }, catSprite(b, frames), el('div.album-name', {}, t(lang, `breed.${b}`)), el('div.dg-stat', {}, t(lang, 'dungeon.power', { n: Math.round(catPower(state, b)) }))))) : null;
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
      root.replaceChildren(...[head, picker, energy, resume, zones,
        el('div.dg-help', {}, t(lang, 'dungeon.help', { p: 5 * d.collars.length }))].filter(Boolean));
    },
  };
  return tab;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Dövüş katmanı. Koşu bitene ya da oyuncu dönene dek açık kalır.
 * fightFn(tactic) → fight() sonucu; leaveFn() → ganimet; onDone() kapanınca.
 */
export function openDungeonRun({ state, lang, frames, fightFn, leaveFn, onDone }) {
  const d = state.dungeon;
  const cat = d.cat;
  const overlay = el('div.dungeon-overlay');
  const close = () => { overlay.remove(); onDone(); };
  let busy = false;

  function hpBar(cls, now, max) {
    return el(`div.dg-hp${cls}`, {}, el('div.dg-hp-fill', { style: { width: `${Math.max(0, (100 * now) / max)}%` } }), el('span', {}, `${Math.max(0, Math.round(now))}`));
  }

  function render() {
    const r = d.run;
    const enemy = currentEnemy(state);
    const zone = ZONES[r.zone];
    const max = maxHp(state, cat);
    const catEl = el('div.dg-fighter.dg-me', {}, catSprite(cat, frames, '.album-sprite.dg-cat-sprite'));
    const foe = el(`div.dg-fighter.dg-foe${enemy.boss ? '.boss' : ''}`, {}, el('div.dg-enemy', { style: { backgroundImage: `url(${assetUrl(`dungeon/${enemy.type}.png`)})` } }));
    const catHp = hpBar('.me', r.hp, max);
    const foeHp = hpBar('.foe', enemy.hp, enemy.hp);
    const tactics = el('div.dg-tactics', {}, TACTICS.map((tc) => el(`button.primary.dg-tactic`, { 'data-tactic': tc, onClick: () => act(tc) },
      el('b', {}, t(lang, `dungeon.tactic.${tc}`)), el('small', {}, t(lang, `dungeon.tactic.${tc}.desc`)))));
    overlay.style.backgroundImage = `url(${assetUrl(`dungeon/bg-${zone.id}.png`)})`;
    overlay.replaceChildren(el('div.dg-box', {},
      el('div.dg-title', {}, `${t(lang, `dungeon.zone.${zone.id}`)} · ${t(lang, 'dungeon.floor', { n: r.floor, max: FLOORS })}`),
      el('div.dg-loot', {}, t(lang, 'dungeon.loot', { n: formatNumber(r.loot) })),
      el('div.dg-arena', {}, el('div.dg-side', {}, catEl, catHp), el('div.dg-vs', {}, 'VS'), el('div.dg-side', {}, foe, foeHp)),
      el('div.dg-enemy-name', {}, (enemy.boss ? `${t(lang, 'dungeon.boss')} ` : '') + t(lang, `dungeon.enemy.${enemy.type}`)),
      el('div.dg-hint', {}, t(lang, `dungeon.hint.${ENEMIES[enemy.type].weak}`)),
      tactics,
      el('button.secondary.dg-leave', { onClick: () => { if (!busy) result(t(lang, 'dungeon.left', { n: formatNumber(leaveFn()) }), true); } }, t(lang, 'dungeon.leave'))));
    return { catEl, foe, catHp, foeHp, max, enemy };
  }

  function float(target, text, cls = '') {
    const f = el(`div.dg-float${cls}`, {}, text);
    target.append(f);
    setTimeout(() => f.remove(), 700);
  }

  async function act(tactic) {
    if (busy) return;
    busy = true;
    const v = render();
    overlay.querySelectorAll('.dg-tactics button, .dg-leave').forEach((b) => { b.disabled = true; });
    overlay.querySelector(`[data-tactic="${tactic}"]`)?.classList.add('chosen');
    let catHp = d.run.hp;
    let foeHp = v.enemy.hp;
    const res = fightFn(tactic);
    const fast = res.turns.length > 8 ? 220 : 380;
    for (const turn of res.turns) {
      const [att, def] = turn.who === 'cat' ? [v.catEl, v.foe] : [v.foe, v.catEl];
      att.classList.remove('lunge'); void att.offsetWidth; att.classList.add('lunge');
      await wait(fast / 2);
      def.classList.remove('hit'); void def.offsetWidth; def.classList.add('hit');
      float(def, `-${formatNumber(turn.dmg)}`);
      if (turn.stun) float(v.foe, '★', '.stun');
      if (turn.who === 'cat') foeHp -= turn.dmg; else catHp -= turn.dmg;
      v.foeHp.firstChild.style.width = `${Math.max(0, (100 * foeHp) / v.enemy.hp)}%`;
      v.foeHp.lastChild.textContent = Math.max(0, Math.round(foeHp));
      v.catHp.firstChild.style.width = `${Math.max(0, (100 * catHp) / v.max)}%`;
      v.catHp.lastChild.textContent = Math.max(0, Math.round(catHp));
      await wait(fast / 2);
    }
    await wait(300);
    busy = false;
    if (!res.won) result(t(lang, 'dungeon.lost', { n: formatNumber(res.loot) }), true);
    else if (res.cleared) result(t(lang, res.collar ? 'dungeon.cleared' : 'dungeon.clearedAgain', { n: formatNumber(res.loot), p: 5 }), true, true);
    else result(t(lang, 'dungeon.won', { n: formatNumber(res.gained) }), false);
  }

  function result(text, end, party = false) {
    const box = overlay.querySelector('.dg-box');
    const panel = el(`div.dg-result${party ? '.party' : ''}`, {},
      el('p', {}, text),
      end
        ? el('button.primary.dg-ok', { onClick: close }, 'OK')
        : el('div.dg-result-btns', {},
          el('button.primary.dg-next', { onClick: () => render() }, t(lang, 'dungeon.next')),
          el('button.secondary.dg-back', { onClick: () => result(t(lang, 'dungeon.left', { n: formatNumber(leaveFn()) }), true) }, t(lang, 'dungeon.back'))));
    box.querySelector('.dg-result')?.remove();
    box.querySelectorAll('.dg-tactics, .dg-leave, .dg-hint').forEach((n) => n.remove());
    box.append(panel);
  }

  document.body.append(overlay);
  render();
  return overlay;
}
