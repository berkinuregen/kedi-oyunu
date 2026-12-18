import { el, assetUrl, icon } from './dom.js';
import { t } from '../core/i18n.js';
import { colonyMultiplier } from '../core/economy.js';
import { ACHIEVEMENTS } from '../core/achievements.js';
import { VENUES } from '../data/items.js';
import { stageKey, starRow } from './basket.js';
import { breedProdMult } from '../core/perks.js';
import { rewardText, perkText } from './basket.js';

export function createAlbum(root, breeds, manifest, { onRename } = {}) {
  let key = '';
  return {
    update(state, lang) {
      const k = `${lang}|${state.breeds.join(',')}|${JSON.stringify(state.stars)}|${state.legacyAdult.join(',')}|${state.venue}|${state.grownCats}|${state.kittens.length}|${state.achievements.join(',')}|${JSON.stringify(state.names || {})}`;
      if (k === key) return;
      key = k;
      const frames = manifest.idle.frames;
      root.replaceChildren(
        el('div.album-count', {}, t(lang, 'album.count', { n: state.breeds.length, total: breeds.length })),
        el('div.album-colony', {}, t(lang, state.grownCats + state.kittens.length === 1 ? 'colony1' : 'colony', {
          n: state.grownCats + state.kittens.length,
          p: Math.round((colonyMultiplier(state) - 1) * 100),
        })),
        el('div.album-grid', {}, breeds.map((b) => {
          const open = state.breeds.includes(b.id);
          const sprite = el('div.album-sprite', { style: {
            backgroundImage: `url(${assetUrl(`cats/${b.id}/idle.png`)})`,
            '--frames': frames,
          } });
          // kart çerçevesi nadirlik renginde; sahip olunmayan cins siluet + havuz durumu
          if (open) {
            return el(`button.album-card.album-owned.r-${b.rarity}`, { 'data-breed': b.id, 'aria-label': t(lang, 'album.rename.aria', { name: state.names?.[b.id] || t(lang, `breed.${b.id}`) }), onClick: () => onRename?.(b.id) },
              sprite,
              el('div.album-name', {}, state.names?.[b.id] || t(lang, `breed.${b.id}`), el('span.album-edit', { 'aria-hidden': 'true' }, ' ✎')),
              state.names?.[b.id] ? el('div.album-breed', {}, t(lang, `breed.${b.id}`)) : null,
              starRow(state.stars?.[b.id] || 0, '.album-stars'),
              el('div.album-stage', {}, t(lang, stageKey(state, b.id))),
              el('div.album-reward', {}, rewardText(lang, b.id, state.stars?.[b.id] || 0)),
              perkText(lang, b.id) ? el('div.album-perk', {}, perkText(lang, b.id)) : null);
          }
          const inPool = VENUES.indexOf(b.pool) <= VENUES.indexOf(state.venue);
          return el(`div.album-card.album-locked.r-${b.rarity}`, { 'data-breed': b.id },
            sprite,
            el(`div.album-name.rarity-text.r-${b.rarity}`, {}, t(lang, `rarity.${b.rarity}`)),
            el(`div.album-pool${inPool ? '.in' : ''}`, {}, inPool ? t(lang, 'album.inPool') : t(lang, 'album.poolAt', { venue: t(lang, `venue.${b.pool}`) })),
            el('div.album-reward', {}, rewardText(lang, b.id, 0)),
            perkText(lang, b.id) ? el('div.album-perk.album-perk-locked', {}, t(lang, 'perk.hidden')) : null);
        })),
        el('div.album-bonus', {}, t(lang, 'achievements.bonus', { p: albumBonusPct(state) })),
        el('div.ach-title', {}, t(lang, 'achievements.title', { k: state.achievements.length, n: ACHIEVEMENTS.length })),
        el('div.ach-grid', {}, ACHIEVEMENTS.map((a) => {
          const won = state.achievements.includes(a.id);
          return el(`div.ach-card${won ? '.ach-won' : ''}`, { 'data-id': a.id },
            el('div.ach-icon', {}, icon(won ? 'trophy' : 'lock')),
            el('div.ach-name', {}, t(lang, `ach.${a.id}.name`)),
            el('div.ach-desc', {}, t(lang, `ach.${a.id}.desc`)));
        })),
      );
      root.querySelectorAll('.album-sprite').forEach((s) => s.style.setProperty('--frames', frames));
    },
  };
}

/** Albümden gelen toplam üretim bonusu (başarımlar × cins bonusları), yüzde olarak. */
export function albumBonusPct(state) {
  return Math.round(((1 + 0.02 * state.achievements.length) * breedProdMult(state) - 1) * 100);
}
