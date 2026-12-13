/** Küçük DOM yardımcısı: el('div.sinif', {özellikler}, ...çocuklar) */
export function el(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}

export const assetUrl = (path) => `${import.meta.env.BASE_URL}assets/${path}`;

/** Piksel ikon: public/assets/ui/icon-<ad>.png, CSS tam sayı katıyla büyütür (.ico, .ico-<ad>, .x3 gibi). */
export function icon(name, extra = '') {
  return el(`span.ico.ico-${name}${extra}`, { 'aria-hidden': 'true' });
}

/** Metindeki ♥ ve ★ işaretlerini piksel ikonlarla değiştirir (yazı tipinde ikisi de yok). */
const GLYPHS = { '♥': 'heart', '★': 'star' };
export function withIcons(text) {
  return String(text).split(/([♥★])/).filter((p) => p !== '').map((p) => (GLYPHS[p] ? icon(GLYPHS[p]) : p));
}

/** Piksel çizimi kutuya sığan en büyük TAM SAYI katıyla büyütür (1.4× gibi kesirli büyütme pikselleri bozar). */
export function pixelFit(img, box) {
  const apply = () => {
    const k = Math.max(1, Math.floor(Math.min(box / img.naturalWidth, box / img.naturalHeight)));
    img.style.width = `${img.naturalWidth * k}px`;
    img.style.height = `${img.naturalHeight * k}px`;
  };
  if (img.complete && img.naturalWidth) apply();
  else img.addEventListener('load', apply, { once: true });
  return img;
}
