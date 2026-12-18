/** Kedi Sepeti arayüzü: albüm üstündeki kart, oranlar penceresi ve tam ekran açılış katmanı. */
import BREEDS from '../data/breeds.json';
import { VENUES } from '../data/items.js';
import { el, assetUrl, icon, withIcons } from './dom.js';
import { showModal } from './modal.js';
import { t } from '../core/i18n.js';
import { formatNumber } from '../core/format.js';
import { pityAt, bonusFor, PERKS } from '../core/perks.js';
import { RARITIES, MAX_STARS, basketOdds, basketPool, basketPrice } from '../core/basket.js';

const BREED_BY_ID = Object.fromEntries(BREEDS.map((b) => [b.id, b]));

// ---------- saf yardımcılar (birim testli) ----------

/** Tam sayı yüzde, dile göre: %7 / 7% */
export function pctInt(lang, fraction) {
  const n = Math.round(fraction * 100);
  return lang === 'tr' ? `%${n}` : `${n}%`;
}

/** "+%7 üretim": cinsin verilen yıldızdaki üretim bonusu. */
export function rewardText(lang, breed, stars = 0) {
  return t(lang, 'reward.prod', { p: pctInt(lang, bonusFor(breed, stars)) });
}

/** Cinsin özelliği ("Dokunuşlar ×2") ya da özelliği yoksa null. */
export function perkText(lang, breed) {
  const perk = PERKS[breed];
  if (!perk) return null;
  return t(lang, `perk.${perk.kind}`, { v: perk.value, p: pctInt(lang, perk.value) });
}

/** Garanti sayacı yazısı: kaç sepet sonra yeni kedi kesin? Havuzda yeni kedi kalmadıysa garanti yok. */
export function pityLabel(state, lang) {
  const unowned = basketPool(state).filter((id) => !state.breeds.includes(id));
  if (unowned.length === 0) return t(lang, 'basket.pityDone');
  const n = Math.max(1, pityAt(state) + 1 - (state.basket?.pity || 0));
  return n === 1 ? t(lang, 'basket.pityNext') : t(lang, 'basket.pity', { n });
}

/** Sekme düğmesindeki rozet: bekleyen bedava sepet sayısı, yoksa sepete para yetiyorsa '!' ('' = rozet yok). */
export function albumBadge(state) {
  const n = state.basket?.free || 0;
  if (n <= 0) return state.purrs >= basketPrice(state) ? '!' : '';
  return n > 99 ? '99+' : String(n);
}

/** Açılış katmanındaki büyüme yazısı. Eski yetişkinlerde boy değişmez; kazanılan şey yalnızca yıldızdır. */
export function growLabel(lang, stars, legacy) {
  return t(lang, legacy ? 'basket.starEarned' : 'basket.grew', { n: stars });
}

/** Boy aşaması: 0–1★ yavru, 2–4★ genç, 5★ (ya da eski kayıttan yetişkin) yetişkin. */
export function stageKey(state, breed) {
  if ((state.legacyAdult || []).includes(breed)) return 'stage.adult';
  const s = state.stars?.[breed] || 0;
  return s >= MAX_STARS ? 'stage.adult' : s >= 2 ? 'stage.young' : 'stage.baby';
}

/** Oran yüzdesi; Türkçede yüzde işareti başta; İngilizce dışında ondalık virgül: %68,2 / 68.2% / 68,2% */
export function formatPct(lang, fraction) {
  const v = (fraction * 100).toFixed(1);
  if (lang === 'tr') return `%${v.replace('.', ',')}`;
  return lang === 'en' ? `${v}%` : `${v.replace('.', ',')}%`;
}

/** 0–5 yıldız sırası: dolu yıldızlar parlak, boşlar sönük. */
export function starRow(n, extra = '') {
  return el(`div.stars${extra}`, { 'aria-label': `${n}/${MAX_STARS}` },
    ...Array.from({ length: MAX_STARS }, (_, i) => icon('star', i < n ? '' : '.star-off')));
}

// ---------- albüm üstündeki kart ----------

export function createBasketCard(root, { onOpen, onOdds }) {
  const title = el('div.basket-title');
  const pity = el('div.basket-pity');
  const hint = el('div.basket-hint');
  const badge = el('span.basket-badge');
  const pic = el('div.basket-pic', {}, el('div.basket-sprite'), badge);
  const priceText = el('span');
  const openText = el('span');
  const paid = el('button.basket-paid', { onClick: () => onOpen('paid') }, openText, icon('heart'), priceText);
  const free = el('button.basket-free', { onClick: () => onOpen('free') });
  const odds = el('button.basket-odds', { onClick: () => onOdds() });
  root.className = 'basket-card';
  root.append(el('div.basket-top', {}, pic, el('div.basket-text', {}, title, pity, hint)),
    el('div.basket-btns', {}, paid, free, odds));
  let key = '';
  return {
    update(state, lang) {
      const price = basketPrice(state);
      const can = state.purrs >= price;
      const nFree = state.basket?.free || 0;
      const k = `${lang}|${formatNumber(price)}|${can}|${nFree}|${state.basket?.pity}|${state.breeds.length}|${state.venue}`;
      if (k === key) return;
      key = k;
      title.textContent = t(lang, 'basket.title');
      pity.textContent = pityLabel(state, lang);
      hint.replaceChildren(...withIcons(t(lang, 'basket.hint')));
      openText.textContent = t(lang, 'basket.open');
      priceText.textContent = formatNumber(price);
      paid.disabled = !can;
      free.textContent = t(lang, 'basket.free', { n: nFree });
      free.hidden = nFree <= 0;
      badge.textContent = nFree > 0 ? String(nFree) : '';
      badge.hidden = nFree <= 0;
      odds.textContent = t(lang, 'basket.odds');
      // açılabilir sepet ara ara kıpırdar: oyuncuya "beni aç" der
      root.classList.toggle('ready', can || nFree > 0);
    },
  };
}

// ---------- oranlar penceresi ----------

export function showOdds(state, lang) {
  const odds = basketOdds(state);
  const pool = basketPool(state);
  const rows = RARITIES.map((r) => {
    const inPool = pool.filter((id) => BREED_BY_ID[id].rarity === r);
    // havuzda bu nadirlikte cins yoksa en erken hangi mekânla geleceğini söyle
    const later = BREEDS.filter((b) => b.rarity === r).map((b) => VENUES.indexOf(b.pool)).sort((a, b) => a - b)[0];
    const sub = inPool.length
      ? inPool.map((id) => t(lang, `breed.${id}`)).join(', ')
      : t(lang, 'odds.comes', { venue: t(lang, `venue.${VENUES[later]}`) });
    return el(`div.odds-row.r-${r}${inPool.length ? '' : '.empty'}`, { 'data-rarity': r, 'data-odds': String(odds[r]) },
      el('div.odds-head', {}, el(`span.rarity-chip.r-${r}`, {}, t(lang, `rarity.${r}`)), el('span.odds-pct', {}, formatPct(lang, odds[r]))),
      el('div.odds-names', {}, sub));
  });
  return showModal({
    title: t(lang, 'odds.title'),
    body: t(lang, 'odds.pool', { n: pool.length, venue: t(lang, `venue.${state.venue}`) }),
    extra: el('div.odds-extra', {},
      el('div.odds-pity', {},
        el('div.odds-pity-title', {}, t(lang, 'odds.pityTitle')),
        el('p', {}, t(lang, 'odds.pityBody', { a: pityAt(state), b: pityAt(state) + 1 })),
        el('div.odds-pity-count', {}, pityLabel(state, lang))),
      el('div.odds-list', {}, rows),
      el('p.odds-stars', {}, ...withIcons(t(lang, 'odds.stars')))),
    button: t(lang, 'odds.ok'),
  });
}

// ---------- açılış katmanı ----------

/**
 * Zamanlama (ms). Beklenti → patlama → ödül: sepet düşer, 3 kez giderek sertleşen sallanma,
 * kapak açılır, nadirlik renginde ışık patlaması, kedi zıplayarak belirir, yazılar gelir.
 */
export const TIMING = { drop: 260, shake0: 360, step: 80, gap: 160, open: 1720, cat: 1860, info: 1960, ready: 2200 };
const SHAKE_AMP = [2, 2, 3]; // sahne pikseli; ekranda × tam sayı ölçek
// her sallanma 4 adım: [sepet karesi, yatay yön, dikey zıplama]
const SHAKE_STEPS = [[1, -1, -1], [2, 1, 0], [3, -0.5, -1], [0, 0, 0]];
const SHAKE_LEN = SHAKE_STEPS.length * TIMING.step;
const shakeStart = (i) => TIMING.shake0 + i * (SHAKE_LEN + TIMING.gap);
const SKIP_READY = 320; // atlayınca bu kadar sonra kapatılabilir (çift dokunuş yanlışlıkla kapatmasın)

const S = 48; // sahne boyutu (piksel sanat birimi); 48'lik ışık patlaması tam sığar
const RARITY_COLOR = { yaygin: '#e8e4f4', nadir: '#6cc8ff', epik: '#c07cff', efsane: '#ffd666' };

let fx = null; // { manifest, images, basket } bir kez yüklenir
export function preloadBasketFx() {
  if (fx) return fx;
  const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  fx = (async () => {
    const manifest = await (await fetch(assetUrl('fx/manifest.json'))).json();
    const images = Object.fromEntries(await Promise.all(Object.entries(manifest).map(async ([k, m]) => [k, await load(assetUrl(`fx/${m.file}`))])));
    return { manifest, images, basket: await load(assetUrl('basket/basket.png')) };
  })();
  fx.catch(() => { fx = null; }); // başarısız sonuç önbellekte kalmasın: sonraki açılış yeniden dener
  return fx;
}

/** Piksel daire (kenar satır satır yuvarlanır; yumuşatma yok). */
function pixelDisc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y));
    ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1);
  }
}

/**
 * Tam ekran açılış katmanı. Dokunuş: animasyon sürerken atlar, sonuç görünürken kapatır.
 * `cats[breed].idle` kedi sayfası, `catManifest.idle.frames` kare sayısı.
 */
export async function showOpening({ roll, lang, legacy = false, cats, catManifest, play = () => {}, onClose = () => {} }) {
  const assets = await preloadBasketFx();
  const r = roll.rarity;
  const k = Math.max(2, Math.floor(Math.min(innerWidth - 40, innerHeight * 0.42, 336) / S));
  const canvas = el('canvas.bo-stage', { width: S, height: S, style: { width: `${S * k}px`, height: `${S * k}px` } });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const status = roll.refund > 0
    ? [el('div.bo-status.refund', {}, ...withIcons(`♥ ${t(lang, 'basket.refund', { n: formatNumber(roll.refund) })}`)), el('div.bo-note', {}, ...withIcons(t(lang, 'basket.refundNote')))]
    : roll.isNew
      ? [el('div.bo-status.new', {}, t(lang, 'basket.new')), el('div.bo-note', {}, t(lang, 'basket.newNote'))]
      : [el('div.bo-status.grew', {}, ...withIcons(growLabel(lang, roll.stars, legacy)))];
  // ödül: yeni cinste üretim bonusu + özellik, tekrar çıkışta ★ ile büyüyen bonus
  if (!(roll.refund > 0)) {
    const perk = roll.isNew ? perkText(lang, roll.breed) : null;
    status.push(el('div.bo-reward', {},
      el('div.bo-reward-prod', {}, rewardText(lang, roll.breed, roll.stars)),
      perk ? el('div.bo-reward-perk', {}, `★ ${perk}`) : null));
  }
  const info = el('div.bo-info', {},
    el(`div.bo-rarity.rarity-chip.r-${r}`, { 'data-rarity': r }, t(lang, `rarity.${r}`)),
    el('div.bo-name', {}, t(lang, `breed.${roll.breed}`)),
    ...status,
    starRow(roll.stars, '.bo-stars'));
  const flash = el('div.bo-flash');
  const hintEl = el('div.bo-hint', {}, t(lang, 'basket.tap'));
  const overlay = el(`div.basket-overlay.r-${r}`, { role: 'dialog', 'aria-label': t(lang, 'basket.title') },
    el('div.bo-rays'), el('div.bo-box', {}, canvas, info, hintEl), flash);
  document.body.append(overlay);

  const catImg = cats?.[roll.breed]?.idle;
  const catFrames = catManifest?.idle?.frames || 10;
  const burst = assets.manifest[r];
  const sparkle = assets.manifest['gold-sparkle'];
  let t0 = performance.now();
  let readyAt = t0 + TIMING.ready;
  let revealed = false;
  let raf = 0;
  let closed = false;

  // sonuç yazıları ve ses: ekrandaki ana olay anına bağlı
  let shakesPlayed = 0;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    play('open');
    play(`jingle-${r}`);
    if (roll.isNew) setTimeout(() => play('newcat'), 650); // yeni kedi kendini miyavlayarak tanıtır
    overlay.classList.add('revealed');
    if (r === 'efsane' || r === 'epik') overlay.classList.add('quake');
    if (r === 'efsane') flash.classList.add('on');
  };

  const draw = (now) => {
    const t = now - t0;
    ctx.clearRect(0, 0, S, S);
    while (shakesPlayed < SHAKE_AMP.length && t >= shakeStart(shakesPlayed) && t < TIMING.open) { play('shake'); shakesPlayed += 1; }
    if (t < TIMING.open) {
      // düşüş: yukarıdan kare kare iner, yere değince 1 piksel sekme
      let y = 8;
      if (t < TIMING.drop) y = 8 - Math.round(30 * (1 - t / TIMING.drop) ** 2);
      else if (t < TIMING.drop + 80) y = 9;
      let frame = 0;
      let dx = 0;
      let dy = 0;
      SHAKE_AMP.forEach((amp, i) => {
        const s = t - shakeStart(i);
        if (s < 0 || s >= SHAKE_LEN) return;
        const [f, dir, bob] = SHAKE_STEPS[Math.floor(s / TIMING.step)];
        frame = f;
        dx = Math.round(dir * amp);
        dy = bob;
      });
      // gölge: sepet zıpladıkça küçülür
      ctx.fillStyle = 'rgba(10,6,20,.45)';
      ctx.fillRect(12 + dx, 40, 24, 2);
      ctx.fillRect(14 + dx, 42, 20, 1);
      // son sallanmada kapak aralığından nadirlik renginde kıvılcım sızar (merak)
      if (t > shakeStart(2) && Math.floor(t / 70) % 2 === 0) {
        ctx.fillStyle = RARITY_COLOR[r];
        ctx.fillRect(24 + dx + ((Math.floor(t / 70) * 7) % 13) - 6, y + 9 + dy - (Math.floor(t / 35) % 3), 1, 1);
      }
      if (assets.basket) ctx.drawImage(assets.basket, frame * 32, 0, 32, 32, 8 + dx, y + dy, 32, 32);
    } else {
      reveal();
      const rt = t - TIMING.open;
      // nadirlik rengi hale (patlama sonrası yavaşça nabız atar)
      if (t >= TIMING.cat) {
        const pulse = Math.floor((t / 400) % 2);
        ctx.globalAlpha = 0.18;
        pixelDisc(ctx, 24, 24, 21 + pulse, RARITY_COLOR[r]);
        ctx.globalAlpha = 0.26;
        pixelDisc(ctx, 24, 24, 15, RARITY_COLOR[r]);
        ctx.globalAlpha = 1;
      }
      if (t < TIMING.cat && assets.basket) ctx.drawImage(assets.basket, 4 * 32, 0, 32, 32, 8, 8, 32, 32);
      if (t >= TIMING.cat && catImg) {
        // kedi ödülün kahramanı; sepetten zıplar: yukarı, biraz aşağı, yerine otur.
        const ct = t - TIMING.cat;
        const hop = ct < 80 ? 6 : ct < 160 ? -3 : ct < 220 ? -1 : 0;
        ctx.fillStyle = 'rgba(10,6,20,.5)';
        ctx.fillRect(12, 38, 26, 2);
        const f = Math.floor(ct / 125) % catFrames;
        // kare 50×50, kedi (32×32) x≈10..42 × 0..32: 1× ile ortası x=24'e, ayaklar y=38'e; 48'lik sahneye tam sığar
        ctx.drawImage(catImg, f * 50, 0, 50, 50, -2, 6 + hop, 50, 50);
      }
      if (burst && assets.images[r]) {
        const f = Math.floor((rt / 1000) * burst.fps);
        if (f < burst.frames) ctx.drawImage(assets.images[r], f * burst.frameW, 0, burst.frameW, burst.frameH, (S - burst.frameW) / 2, (S - burst.frameH) / 2, burst.frameW, burst.frameH);
      }
      if (r === 'efsane' && sparkle && assets.images['gold-sparkle']) {
        // altın parıltı patlamadan biraz sonra ve sonra her 2 sn'de bir tekrar
        const st = (rt - 250) % 2000;
        const f = Math.floor((st / 1000) * sparkle.fps);
        if (rt > 250 && f < sparkle.frames) ctx.drawImage(assets.images['gold-sparkle'], f * sparkle.frameW, 0, sparkle.frameW, sparkle.frameH, 0, 0, sparkle.frameW, sparkle.frameH);
      }
      // çevrede yanıp sönen piksel yıldızcıklar (sabit yerler, sıra sıra)
      if (t >= TIMING.cat) {
        ctx.fillStyle = RARITY_COLOR[r];
        const n = { yaygin: 4, nadir: 6, epik: 8, efsane: 10 }[r];
        for (let i = 0; i < n; i++) {
          if (Math.floor(t / 180 + i * 1.7) % 3 !== 0) continue;
          const a = (i / n) * Math.PI * 2 + 0.4;
          const x = Math.round(24 + Math.cos(a) * 20);
          const y = Math.round(25 + Math.sin(a) * 19);
          ctx.fillRect(x, y - 1, 1, 3);
          ctx.fillRect(x - 1, y, 3, 1);
        }
      }
    }
    if (t >= TIMING.info) overlay.classList.add('info');
    if (now >= readyAt) overlay.classList.add('ready');
    if (!closed) raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);

  const close = () => {
    closed = true;
    cancelAnimationFrame(raf);
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 160);
    onClose();
  };
  overlay.addEventListener('click', () => {
    const now = performance.now();
    if (closed) return;
    if (overlay.classList.contains('ready')) { close(); return; }
    if (now - t0 < TIMING.open) {
      // atla: doğrudan açılış anına geç (patlama yine görünür)
      t0 = now - TIMING.open;
      readyAt = Math.min(readyAt, now + SKIP_READY);
    }
  });
  return overlay;
}
