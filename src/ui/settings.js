import { el } from './dom.js';
import { t } from '../core/i18n.js';

export function createSettings(root, { onSound, onLang, onReset, onResetLayout, onCheat }) {
  let key = '';
  return {
    update(state, lang) {
      const k = `${lang}|${state.settings.sound}`;
      if (k === key) return;
      key = k;
      root.replaceChildren(
        el('div.setting', {}, el('span', {}, t(lang, 'settings.sound')),
          el(`button.toggle${state.settings.sound ? '' : '.off'}`, { onClick: () => onSound(!state.settings.sound) }, t(lang, state.settings.sound ? 'on' : 'off'))),
        el('div.setting', {}, el('span', {}, t(lang, 'settings.lang')),
          el('div.seg', {},
            el(`button${lang === 'tr' ? '.active' : ''}`, { onClick: () => onLang('tr') }, 'Türkçe'),
            el(`button${lang === 'en' ? '.active' : ''}`, { onClick: () => onLang('en') }, 'English'))),
        ...(onCheat ? // test paneli yalnızca main.js onCheat verince (TEST_TOOLS)
           [el('div.setting.cheat', {}, el('span', {}, 'Test'),
          el('div.seg', {}, ...[['+1K', 1e3], ['+1M', 1e6], ['+1B', 1e9], ['×10', 'x10'], ['+1 pati', 'paw'], ['günü ilerlet', 'day'], ['altın kedi çağır', 'golden'], ['+5 bedava sepet', 'basket']].map(([label, v]) =>
            el('button', { onClick: () => onCheat(v) }, label))))] : []),
        el('button.secondary.layout-reset', { onClick: () => onResetLayout?.() }, t(lang, 'settings.resetLayout')),
        el('button.danger', { onClick: () => { if (confirm(t(lang, 'settings.resetConfirm'))) onReset(); } }, t(lang, 'settings.reset')),
        el('p.credits', {}, t(lang, 'settings.credits')), // kedi paketi lisansı atıf istiyor
      );
    },
  };
}
