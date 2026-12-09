import type { CounterStyle } from '../core/index.js';

const ROMAN: readonly (readonly [number, string])[] = [
  [1000, 'm'],
  [900, 'cm'],
  [500, 'd'],
  [400, 'cd'],
  [100, 'c'],
  [90, 'xc'],
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
];

function toRoman(value: number): string {
  let remaining = Math.trunc(value);
  let result = '';
  for (const [amount, symbol] of ROMAN) {
    while (remaining >= amount) {
      result += symbol;
      remaining -= amount;
    }
  }
  return result;
}

function toAlpha(value: number): string {
  let remaining = Math.trunc(value);
  let result = '';
  while (remaining > 0) {
    const index = (remaining - 1) % 26;
    result = String.fromCharCode(97 + index) + result;
    remaining = Math.trunc((remaining - 1) / 26);
  }
  return result;
}

export function counterStyleCss(style: CounterStyle): string {
  switch (style) {
    case 'decimal':
      return 'decimal';
    case 'lowerRoman':
      return 'lower-roman';
    case 'upperRoman':
      return 'upper-roman';
    case 'lowerAlpha':
      return 'lower-alpha';
    case 'upperAlpha':
      return 'upper-alpha';
  }
}

export function formatCounter(value: number, style: CounterStyle): string {
  if (!Number.isFinite(value) || value < 1) return String(value);
  switch (style) {
    case 'decimal':
      return String(Math.trunc(value));
    case 'lowerRoman':
      return toRoman(value);
    case 'upperRoman':
      return toRoman(value).toUpperCase();
    case 'lowerAlpha':
      return toAlpha(value);
    case 'upperAlpha':
      return toAlpha(value).toUpperCase();
  }
}
