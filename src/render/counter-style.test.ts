import { describe, expect, it } from 'vitest';
import { counterStyleCss, formatCounter } from './counter-style.js';

describe('formatCounter', () => {
  it('formats decimal unchanged', () => {
    expect(formatCounter(1, 'decimal')).toBe('1');
    expect(formatCounter(2026, 'decimal')).toBe('2026');
  });

  it('formats lower and upper roman numerals, including large and subtractive cases', () => {
    const cases: readonly [number, string][] = [
      [1, 'i'],
      [4, 'iv'],
      [9, 'ix'],
      [40, 'xl'],
      [90, 'xc'],
      [400, 'cd'],
      [900, 'cm'],
      [2026, 'mmxxvi'],
      [3999, 'mmmcmxcix'],
    ];
    for (const [value, roman] of cases) {
      expect(formatCounter(value, 'lowerRoman'), String(value)).toBe(roman);
      expect(formatCounter(value, 'upperRoman'), String(value)).toBe(roman.toUpperCase());
    }
  });

  it('formats lower and upper alphabetic counters, including the roll-over past z', () => {
    const cases: readonly [number, string][] = [
      [1, 'a'],
      [2, 'b'],
      [26, 'z'],
      [27, 'aa'],
      [28, 'ab'],
      [52, 'az'],
      [53, 'ba'],
      [702, 'zz'],
      [703, 'aaa'],
    ];
    for (const [value, alpha] of cases) {
      expect(formatCounter(value, 'lowerAlpha'), String(value)).toBe(alpha);
      expect(formatCounter(value, 'upperAlpha'), String(value)).toBe(alpha.toUpperCase());
    }
  });

  it('falls back to a plain number string for non-finite or non-positive input', () => {
    expect(formatCounter(0, 'lowerRoman')).toBe('0');
    expect(formatCounter(-1, 'upperAlpha')).toBe('-1');
    expect(formatCounter(Number.NaN, 'decimal')).toBe('NaN');
  });

  it('truncates a fractional value before converting', () => {
    expect(formatCounter(4.9, 'decimal')).toBe('4');
    expect(formatCounter(4.9, 'lowerRoman')).toBe('iv');
  });
});

describe('counterStyleCss', () => {
  it('maps every style to its CSS counter-style keyword', () => {
    expect(counterStyleCss('decimal')).toBe('decimal');
    expect(counterStyleCss('lowerRoman')).toBe('lower-roman');
    expect(counterStyleCss('upperRoman')).toBe('upper-roman');
    expect(counterStyleCss('lowerAlpha')).toBe('lower-alpha');
    expect(counterStyleCss('upperAlpha')).toBe('upper-alpha');
  });
});
