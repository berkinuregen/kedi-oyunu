import { el, assetUrl, icon } from './dom.js';
import { t } from '../core/i18n.js';
import { colonyMultiplier } from '../core/economy.js';
import { ACHIEVEMENTS } from '../core/achievements.js';

export function createAlbum(root, breeds, manifest) {
  let key = '';
  return {
    update(state, lang) {
      const k = `${lang}|${state.breeds.join(',')}|${state.grownCats}|${state.kittens.length}|${state.achievements.join(',')}`;
      if (k === key) return;
      key = k;
      const frames = manifest.idle.frames;
      root.replaceChildren(
        el('div.album-count', {}, t(lang, 'album.count', { n: state.breeds.length, total: breeds.length })),
        el('div.album-colony', {}, t(lang, 'colony', {
          n: state.grownCats + state.kittens.length,
          p: Math.round((colonyMultiplier(state) - 1) * 100),
        })),
        el('div.album-grid', {}, breeds.map((b) => {
          const open = state.breeds.includes(b.id);
          return el(`div.album-card${open ? '' : '.album-locked'}`, {},
            el('div.album-sprite', { style: {
              backgroundImage: `url(${assetUrl(`cats/${b.id}/idle.png`)})`,
              '--frames': frames,
            } }),
            el('div.album-name', {}, open ? t(lang, `breed.${b.id}`) : t(lang, 'album.locked')));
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

/** Albümden gelen toplam üretim bonusu (başarımlar × cinsler), yüzde olarak. */
export function albumBonusPct(state) {
  return Math.round(((1 + 0.02 * state.achievements.length) * (1 + 0.01 * state.breeds.length) - 1) * 100);
}
