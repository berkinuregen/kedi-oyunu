import en from '../i18n/en.json';
import tr from '../i18n/tr.json';
import es from '../i18n/es.json';
import de from '../i18n/de.json';
import fr from '../i18n/fr.json';
import pt from '../i18n/pt.json';
import it from '../i18n/it.json';

const DICTS = { en, tr, es, de, fr, pt, it };

/** Ayarlardaki dil düğmeleri: kod ve dilin kendi adıyla adı. */
export const LANGS = [
  ['tr', 'Türkçe'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['pt', 'Português'], ['it', 'Italiano'],
];
export const isLang = (code) => code in DICTS;

/** Cihaz dili desteklenen bir dilse onu, değilse İngilizceyi seçer ('pt-BR' → 'pt'). */
export function detectLang(navigatorLanguage) {
  const code = typeof navigatorLanguage === 'string' ? navigatorLanguage.toLowerCase().slice(0, 2) : '';
  return isLang(code) ? code : 'en';
}

export function t(lang, key, params = {}) {
  const text = DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}
