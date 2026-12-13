import { el } from './dom.js';
import { t } from '../core/i18n.js';

export function createSettings(root, { onSound, onLang, onReset }) {
  let key = '';
  return {
    update(state, lang) {
      const k = `${lang}|${state.settings.sound}`;
      if (k === key) return;
      key = k;
      root.replaceChildren(
        el('div.setting', {}, el('span', {}, t(lang, 'settings.sound')),
          el('button.toggle', { onClick: () => onSound(!state.settings.sound) }, t(lang, state.settings.sound ? 'on' : 'off'))),
        el('div.setting', {}, el('span', {}, t(lang, 'settings.lang')),
          el('div.seg', {},
            el(`button${lang === 'tr' ? '.active' : ''}`, { onClick: () => onLang('tr') }, 'Türkçe'),
            el(`button${lang === 'en' ? '.active' : ''}`, { onClick: () => onLang('en') }, 'English'))),
        el('button.danger', { onClick: () => { if (confirm(t(lang, 'settings.resetConfirm'))) onReset(); } }, t(lang, 'settings.reset')),
      );
    },
  };
}
