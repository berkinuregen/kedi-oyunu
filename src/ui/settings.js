import { el } from './dom.js';
import { t, LANGS } from '../core/i18n.js';

export function createSettings(root, { onSound, onMusic, onNotify, onLang, onReset, onResetLayout, onCheat }) {
  let key = '';
  return {
    update(state, lang) {
      const k = `${lang}|${state.settings.sound}|${state.settings.music}|${state.settings.notify}`;
      if (k === key) return;
      key = k;
      root.replaceChildren(
        el('div.setting', {}, el('span', {}, t(lang, 'settings.sound')),
          el(`button.toggle${state.settings.sound ? '' : '.off'}`, { onClick: () => onSound(!state.settings.sound) }, t(lang, state.settings.sound ? 'on' : 'off'))),
        el('div.setting', {}, el('span', {}, t(lang, 'settings.music')),
          el(`button.toggle${state.settings.music ? '' : '.off'}`, { onClick: () => onMusic(!state.settings.music) }, t(lang, state.settings.music ? 'on' : 'off'))),
        onNotify ? el('div.setting', {}, el('span', {}, t(lang, 'settings.notify')),
          el(`button.toggle${state.settings.notify ? '' : '.off'}`, { onClick: () => onNotify(!state.settings.notify) }, t(lang, state.settings.notify ? 'on' : 'off'))) : null,
        el('div.setting.lang-setting', {}, el('span', {}, t(lang, 'settings.lang')),
          el('div.seg.lang-seg', {}, ...LANGS.map(([code, name]) =>
            el(`button${lang === code ? '.active' : ''}`, { 'data-lang': code, onClick: () => onLang(code) }, name)))),
        ...(onCheat ? // test paneli yalnızca main.js onCheat verince (TEST_TOOLS)
           [el('div.setting.cheat', {}, el('span', {}, 'Test'),
          el('div.seg', {}, ...[['+1K', 1e3], ['+1M', 1e6], ['+1B', 1e9], ['×10', 'x10'], ['+1 pati', 'paw'], ['günü ilerlet', 'day'], ['altın kedi çağır', 'golden'], ['+5 bedava sepet', 'basket']].map(([label, v]) =>
            el('button', { onClick: () => onCheat(v) }, label))))] : []),
        el('button.secondary.layout-reset', { onClick: () => onResetLayout?.() }, t(lang, 'settings.resetLayout')),
        el('button.danger', { onClick: () => { if (confirm(t(lang, 'settings.resetConfirm'))) onReset(); } }, t(lang, 'settings.reset')),
        el('p.credits', {}, t(lang, 'settings.credits')), // kedi paketi lisansı atıf istiyor
        el('p.credits.studio', {}, `Meowtown v${__APP_VERSION__} · © 2026 Çokobik Games`),
      );
    },
  };
}
