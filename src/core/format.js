const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** Oyundaki sayıları kısa biçimde gösterir: 0.1, 15, 1.2K, 3.4M, 5.6Qa; 1e36 ve üstü 1.0e36 */
export function formatNumber(n) {
  if (!Number.isFinite(n)) return '0';
  if (n < 10) {
    const r = Math.floor(n * 10) / 10;
    return Number.isInteger(r) ? String(r) : r.toFixed(1);
  }
  if (n < 1000) return String(Math.floor(n));
  let unit = Math.floor(Math.log10(n) / 3);
  let value = n / 10 ** (unit * 3);
  if (Number(value.toFixed(1)) >= 1000) { unit += 1; value /= 1000; }
  if (unit >= UNITS.length) return n.toExponential(1).replace('e+', 'e');
  return value.toFixed(1) + UNITS[unit];
}
