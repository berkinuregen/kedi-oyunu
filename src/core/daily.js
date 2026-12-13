/** Günlük ödül: yerel takvim gününe göre 7 günlük seri. */
import { productionPerSec, earn } from './economy.js';
import { grantFreeBaskets } from './basket.js';

/** Seri gününe göre ödül: o anki üretimin kaç dakikası. */
export const DAILY_MINUTES = [5, 10, 15, 20, 30, 45, 60];
export const DAILY_MIN_AMOUNT = 100;

/** Yerel gün anahtarı 'YYYY-MM-DD'. Saat dilimi farkı dakika cinsinden (Date.getTimezoneOffset ile aynı işaret). */
export function dayKey(nowMs, tzOffsetMin = new Date(nowMs).getTimezoneOffset()) {
  return new Date(nowMs - tzOffsetMin * 60_000).toISOString().slice(0, 10);
}

/** İki gün anahtarı arasındaki tam gün farkı (b - a). */
function dayDiff(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Bugün alınırsa seri kaçıncı gün olur? Alınamazsa null (aynı gün ya da saat geri alınmış). Durumu değiştirmez. */
export function dailyDay(state, nowMs) {
  const today = dayKey(nowMs);
  const { lastDay, streak } = state.daily;
  if (!lastDay) return 1;
  const diff = dayDiff(lastDay, today);
  if (diff <= 0) return null;
  if (diff === 1 && streak >= 1 && streak < 7) return streak + 1;
  return 1; // gün atlandı ya da 7. günden sonra yeni tur
}

/** Pencerede gösterilecek ödül: { day, amount, paw, basket } ya da null. */
export function dailyPreview(state, nowMs) {
  const day = dailyDay(state, nowMs);
  if (!day) return null;
  // Coşku ödülü şişirmesin
  const amount = Math.max(DAILY_MIN_AMOUNT, Math.floor(productionPerSec(state, { frenzy: false }) * 60 * DAILY_MINUTES[day - 1]));
  return { day, amount, paw: day === 7 ? 1 : 0, basket: day === 7 ? 1 : 0 };
}

/** Ödülü verir (mırlama + 7. günde altın pati) ve seriyi ilerletir. Verilemezse null. */
export function claimDaily(state, nowMs) {
  const r = dailyPreview(state, nowMs);
  if (!r) return null;
  earn(state, r.amount);
  if (r.paw) {
    // ekstra pati: bekleyen kazanılmış patiyi yemesin diye bonusPaws'ta ayrıca sayılır
    state.paws += 1;
    state.bonusPaws = (state.bonusPaws || 0) + 1;
  }
  if (r.basket) grantFreeBaskets(state, r.basket); // 7. gün bir bedava sepet de verir
  state.daily = { lastDay: dayKey(nowMs), streak: r.day };
  return r;
}
