import { describe, it, expect } from 'vitest';
import { formatNumber } from '../src/core/format.js';

describe('formatNumber', () => {
  it('küçük sayıları gerektiğinde bir ondalıkla gösterir', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(0.1)).toBe('0.1');
    expect(formatNumber(2.5)).toBe('2.5');
  });
  it('1000 altını tam sayı gösterir', () => {
    expect(formatNumber(15)).toBe('15');
    expect(formatNumber(999)).toBe('999');
  });
  it('büyük sayıları K/M/B/T ile kısaltır', () => {
    expect(formatNumber(1234)).toBe('1.2K');
    expect(formatNumber(3_400_000)).toBe('3.4M');
    expect(formatNumber(5.6e9)).toBe('5.6B');
    expect(formatNumber(7.8e12)).toBe('7.8T');
  });
  it("T'den sonra Qa…Dc birimleriyle kısaltır, 1e36 ve üstünü bilimsel gösterir", () => {
    expect(formatNumber(1e15)).toBe('1.0Qa');
    expect(formatNumber(999.96e12)).toBe('1.0Qa');
    expect(formatNumber(5.5e21)).toBe('5.5Sx');
    expect(formatNumber(2e35)).toBe('200.0Dc');
    expect(formatNumber(1e36)).toBe('1.0e36');
  });
  it('yuvarlama bir üst birime taşar', () => {
    expect(formatNumber(999_999)).toBe('1.0M');
  });
});
