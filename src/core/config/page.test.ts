import { describe, expect, it } from 'vitest';
import { resolvePageDimensions } from './page.js';

describe('page dimensions', () => {
  it('resolves named sizes in millimetres', () => {
    expect(resolvePageDimensions({ size: 'A4', orientation: 'portrait' })).toEqual({
      width: 210,
      height: 297,
    });
    expect(resolvePageDimensions({ size: 'A3', orientation: 'portrait' })).toEqual({
      width: 297,
      height: 420,
    });
    expect(resolvePageDimensions({ size: 'A5', orientation: 'portrait' })).toEqual({
      width: 148,
      height: 210,
    });
    expect(resolvePageDimensions({ size: 'A6', orientation: 'portrait' })).toEqual({
      width: 105,
      height: 148,
    });
    expect(resolvePageDimensions({ size: 'Letter', orientation: 'portrait' })).toEqual({
      width: 215.9,
      height: 279.4,
    });
    expect(resolvePageDimensions({ size: 'Legal', orientation: 'portrait' })).toEqual({
      width: 215.9,
      height: 355.6,
    });
  });
  it('swaps for landscape', () => {
    expect(resolvePageDimensions({ size: 'A4', orientation: 'landscape' })).toEqual({
      width: 297,
      height: 210,
    });
  });
  it('uses custom sizes, orienting them as requested', () => {
    expect(resolvePageDimensions({ size: { w: 100, h: 50 }, orientation: 'portrait' })).toEqual({
      width: 100,
      height: 50,
    });
    expect(resolvePageDimensions({ size: { w: 100, h: 50 }, orientation: 'landscape' })).toEqual({
      width: 100,
      height: 50,
    });
    expect(resolvePageDimensions({ size: { w: 50, h: 100 }, orientation: 'landscape' })).toEqual({
      width: 100,
      height: 50,
    });
  });
});
