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
export function pixelFit(img, box, refSrc) {
  // refSrc: katı ölçek bu görselin boyutundan hesaplanır (kademeler arasında ikon boyu zıplamasın)
  const ref = refSrc ? new Image() : null;
  if (ref) ref.src = refSrc;
  const apply = () => {
    // kademe görseli en çok +4 px büyür: ölçek ona göre seçilir, hem sığar hem kademeler arasında zıplamaz
    const rw = ref ? ref.naturalWidth + 4 : img.naturalWidth;
    const rh = ref ? ref.naturalHeight + 4 : img.naturalHeight;
    const k = Math.max(1, Math.floor(Math.min(box / rw, box / rh)));
    img.style.width = `${img.naturalWidth * k}px`;
    img.style.height = `${img.naturalHeight * k}px`;
  };
  const ready = () => img.complete && img.naturalWidth && (!ref || (ref.complete && ref.naturalWidth));
  // img başına TEK dinleyici: tekrar çağrı eskisini söker, yüklenince kendini de söker
  img._fitOff?.();
  if (ready()) apply();
  else {
    const once = () => { if (ready()) { off(); apply(); } };
    const off = () => { img.removeEventListener('load', once); ref?.removeEventListener('load', once); img._fitOff = null; };
    img._fitOff = off;
    img.addEventListener('load', once);
    ref?.addEventListener('load', once);
  }
  return img;
}

/** Görsele kaynak verir; kademe görseli yüklenemezse BİR kez kademe 0 görseline düşer (döngü yok). data-want istenen yolu tutar. */
export function setArtSrc(img, src, fallbackSrc) {
  img.dataset.want = src;
  img.onerror = () => { img.onerror = null; if (fallbackSrc && fallbackSrc !== src) img.setAttribute('src', fallbackSrc); };
  img.setAttribute('src', src);
  return img;
}
