import en from '../i18n/en.json';
import tr from '../i18n/tr.json';

const DICTS = { en, tr };

export function detectLang(navigatorLanguage) {
  return typeof navigatorLanguage === 'string' && navigatorLanguage.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function t(lang, key, params = {}) {
  const text = DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in params ? String(params[name]) : m));
}
