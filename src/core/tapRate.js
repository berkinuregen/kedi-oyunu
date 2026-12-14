/** Anlık dokunuş hızı: son TAP_WINDOW_MS içindeki dokunuşlardan gelen mırlama, saniyeye çevrilmiş. */
export const TAP_WINDOW_MS = 1500;

export function createTapRate() {
  const taps = []; // {at, amount} — eskiden yeniye
  const drop = (now) => { while (taps.length && taps[0].at <= now - TAP_WINDOW_MS) taps.shift(); };
  return {
    add(amount, now) { taps.push({ at: now, amount }); drop(now); },
    perSec(now) {
      drop(now);
      let sum = 0;
      for (const tp of taps) sum += tp.amount;
      return sum / (TAP_WINDOW_MS / 1000);
    },
  };
}
