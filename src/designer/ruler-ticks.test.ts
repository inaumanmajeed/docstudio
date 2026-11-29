import { describe, expect, it } from 'vitest';
import { formatMm, majorStepMm, rulerTicks } from './ruler-ticks.js';
import { PX_PER_MM, fitZoom, mmToView, scrollForAnchor, viewToMm } from './viewport.js';

describe('viewport conversions', () => {
  it('round trips millimetres through the view at any zoom and scroll', () => {
    for (const zoom of [0.25, 1, 1.5, 4]) {
      for (const scroll of [0, 37, 500]) {
        const px = mmToView(123.4, 40, scroll, zoom);
        expect(viewToMm(px, 40, scroll, zoom)).toBeCloseTo(123.4, 9);
      }
    }
  });

  it('places the page origin where the page is', () => {
    expect(mmToView(0, 120, 0, 1)).toBe(120);
    expect(mmToView(0, 120, 30, 1)).toBe(90);
    expect(mmToView(10, 0, 0, 2)).toBeCloseTo(10 * PX_PER_MM * 2, 9);
  });

  it('keeps the anchored point under the pointer after a zoom change', () => {
    const pointer = 300;
    const mm = viewToMm(pointer, 50, 120, 1);
    const scroll = scrollForAnchor(mm, pointer, 50, 2);
    expect(mmToView(mm, 50, scroll, 2)).toBeCloseTo(pointer, 6);
  });

  it('fits width and page within the viewport', () => {
    const viewport = { width: 1000, height: 800 };
    const page = { width: 794, height: 1123 };
    expect(fitZoom(viewport, page, 'width', 16)).toBe(1.21);
    expect(fitZoom(viewport, page, 'page', 16)).toBeLessThan(0.7);
    expect(fitZoom(viewport, { width: 0, height: 0 }, 'page', 16)).toBe(1);
  });
});

describe('ruler ticks', () => {
  it('chooses a readable major step that grows as the zoom shrinks', () => {
    expect(majorStepMm(1)).toBe(20);
    expect(majorStepMm(4)).toBe(5);
    expect(majorStepMm(0.25)).toBe(100);
    expect(majorStepMm(1) * PX_PER_MM).toBeGreaterThanOrEqual(64);
  });

  it('labels majors in millimetres starting at the page origin', () => {
    const ticks = rulerTicks({ origin: 100, scroll: 0, zoom: 1, length: 600 });
    const origin = ticks.find((tick) => tick.label === '0');
    expect(origin?.position).toBeCloseTo(100, 6);
    expect(origin?.level).toBe('major');
    const twenty = ticks.find((tick) => tick.label === '20');
    expect(twenty?.position).toBeCloseTo(100 + 20 * PX_PER_MM, 6);
  });

  it('shows negative coordinates left of the page', () => {
    const ticks = rulerTicks({ origin: 100, scroll: 0, zoom: 1, length: 600 });
    expect(ticks.some((tick) => tick.label === '-20')).toBe(true);
  });

  it('follows the scroll offset', () => {
    const at = (scroll: number): number | undefined =>
      rulerTicks({ origin: 100, scroll, zoom: 1, length: 600 }).find((tick) => tick.label === '0')
        ?.position;
    expect(at(0)).toBeCloseTo(100, 6);
    expect(at(40)).toBeCloseTo(60, 6);
  });

  it('keeps every tick inside the ruler and never exceeds a bounded count', () => {
    for (const zoom of [0.1, 0.5, 1, 4]) {
      const ticks = rulerTicks({ origin: 24, scroll: 0, zoom, length: 1400 });
      expect(ticks.length).toBeLessThanOrEqual(2000);
      for (const tick of ticks) {
        expect(tick.position).toBeGreaterThanOrEqual(-1);
        expect(tick.position).toBeLessThanOrEqual(1401);
      }
    }
  });

  it('draws a tick hierarchy of major, mid and minor marks', () => {
    const levels = new Set(
      rulerTicks({ origin: 0, scroll: 0, zoom: 1, length: 800 }).map((tick) => tick.level),
    );
    expect([...levels].sort()).toEqual(['major', 'mid', 'minor']);
  });

  it('labels only major ticks', () => {
    for (const tick of rulerTicks({ origin: 0, scroll: 0, zoom: 2, length: 800 })) {
      expect(tick.label !== undefined).toBe(tick.level === 'major');
    }
  });

  it('returns nothing for an empty ruler', () => {
    expect(rulerTicks({ origin: 0, scroll: 0, zoom: 1, length: 0 })).toEqual([]);
  });

  it('formats labels without noise', () => {
    expect(formatMm(20)).toBe('20');
    expect(formatMm(2.5)).toBe('2.5');
    expect(formatMm(0.1 + 0.2)).toBe('0.3');
  });
});
