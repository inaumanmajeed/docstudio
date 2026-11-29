import { describe, expect, it } from 'vitest';
import {
  END_LIMITS,
  MIN_CANVAS,
  START_LIMITS,
  fitPanels,
  maxFor,
  panelDefaults,
} from './panel-layout.js';

describe('panel layout', () => {
  it('chooses comfortable widths for large, standard and compact windows', () => {
    expect(panelDefaults(1920)).toEqual({ start: 264, end: 340 });
    expect(panelDefaults(1280)).toEqual({ start: 240, end: 300 });
    expect(panelDefaults(1000)).toEqual({ start: 220, end: 280 });
  });

  it('keeps the requested widths when the canvas has room', () => {
    expect(fitPanels(1600, 264, 340, true, true)).toEqual({ start: 264, end: 340 });
  });

  it('shrinks the inspector first, then the toolbox, to protect the canvas', () => {
    const squeezed = fitPanels(1000, 480, 560, true, true);
    expect(squeezed.start + squeezed.end + 12).toBeLessThanOrEqual(1000 - MIN_CANVAS);
    expect(squeezed.end).toBe(END_LIMITS.min);
    const tight = fitPanels(700, 300, 300, true, true);
    expect(tight.start).toBe(START_LIMITS.min);
    expect(tight.end).toBe(END_LIMITS.min);
  });

  it('ignores a closed panel when budgeting space', () => {
    expect(fitPanels(900, 300, 340, false, true)).toEqual({ start: 300, end: 340 });
  });

  it('never exceeds the configured limits', () => {
    const wide = fitPanels(4000, 9999, 9999, true, true);
    expect(wide).toEqual({ start: START_LIMITS.max, end: END_LIMITS.max });
    const small = fitPanels(4000, 1, 1, true, true);
    expect(small).toEqual({ start: START_LIMITS.min, end: END_LIMITS.min });
  });

  it('limits how far a splitter can grow so the canvas stays usable', () => {
    expect(maxFor(1100, 300, true, START_LIMITS)).toBe(1100 - MIN_CANVAS - 12 - 300);
    expect(maxFor(5000, 300, true, START_LIMITS)).toBe(START_LIMITS.max);
    expect(maxFor(500, 300, true, START_LIMITS)).toBe(START_LIMITS.min);
    expect(maxFor(1100, 300, false, START_LIMITS)).toBe(START_LIMITS.max);
  });
});
