import { describe, expect, it } from 'vitest';
import {
  clampFrame,
  moveFrame,
  nudgeFrame,
  resizeFrame,
  rotateFrame,
  roundMm,
  snapTargetsFor,
  snapToleranceMm,
} from './frame-math.js';

const frame = { x: 10, y: 10, w: 40, h: 20 };
const targets = snapTargetsFor({ w: 180, h: 80 }, [{ x: 100, y: 30, w: 30, h: 10 }]);

describe('frame math', () => {
  it('rounds to one decimal and normalises negative zero', () => {
    expect(roundMm(10.04)).toBe(10);
    expect(roundMm(10.06)).toBe(10.1);
    expect(Object.is(roundMm(-0.01), 0)).toBe(true);
  });

  it('moves without snapping', () => {
    expect(moveFrame(frame, 5.23, -2.01, targets, false).frame).toMatchObject({ x: 15.2, y: 8 });
  });

  it('snaps edges to the container and to other frames within tolerance', () => {
    const near = moveFrame(frame, -9.2, 0, targets, true);
    expect(near.frame.x).toBe(0);
    expect(near.guides).toContainEqual({ axis: 'x', at: 0 });
    const toOther = moveFrame({ x: 50, y: 0, w: 40, h: 20 }, 9.5, 0, targets, true);
    expect(toOther.frame.x).toBe(60);
  });

  it('does not snap outside the tolerance', () => {
    expect(moveFrame(frame, 5, 0, targets, true).frame.x).toBe(15);
  });

  it('resizes from each side and keeps the opposite edge fixed', () => {
    expect(resizeFrame(frame, 'e', 10, 0, undefined, false).frame).toMatchObject({ x: 10, w: 50 });
    expect(resizeFrame(frame, 'w', 5, 0, undefined, false).frame).toMatchObject({ x: 15, w: 35 });
    expect(resizeFrame(frame, 'n', 0, -4, undefined, false).frame).toMatchObject({ y: 6, h: 24 });
    expect(resizeFrame(frame, 'se', 2, 3, undefined, false).frame).toMatchObject({ w: 42, h: 23 });
  });

  it('keeps a minimum size when resized past the opposite edge', () => {
    const result = resizeFrame(frame, 'e', -100, 0, undefined, false).frame;
    expect(result.w).toBe(1);
    expect(result.x).toBe(10);
    const west = resizeFrame(frame, 'w', 100, 0, undefined, false).frame;
    expect(west.w).toBe(1);
    expect(west.x + west.w).toBe(50);
  });

  it('snaps a resized edge', () => {
    const result = resizeFrame(frame, 'e', 129.4, 0, targets, true);
    expect(result.frame.x + result.frame.w).toBe(180);
  });

  it('rotates in steps', () => {
    const rotated = rotateFrame(frame, { x: 60, y: 20 }, 15);
    expect(rotated.rotate).toBe(90);
    expect(rotateFrame(frame, { x: 30, y: -50 }, 15).rotate).toBe(0);
  });

  it('nudges with arrows and ignores other keys', () => {
    expect(nudgeFrame(frame, 'ArrowRight', false)?.x).toBe(10.5);
    expect(nudgeFrame(frame, 'ArrowUp', true)?.y).toBe(5);
    expect(nudgeFrame(frame, 'a', false)).toBeUndefined();
  });

  it('clamps with an overshoot allowance', () => {
    const container = { w: 180, h: 80 };
    expect(clampFrame({ x: -50, y: 100, w: 40, h: 20 }, container, 5)).toMatchObject({
      x: -5,
      y: 65,
    });
    expect(clampFrame({ x: 20, y: 20, w: 40, h: 20 }, container, 5)).toMatchObject({
      x: 20,
      y: 20,
    });
  });

  it('reports every simultaneous alignment, edges and centres', () => {
    const others = [
      { x: 100, y: 30, w: 30, h: 10 },
      { x: 120, y: 60, w: 10, h: 10 },
    ];
    const many = snapTargetsFor({ w: 180, h: 80 }, others);
    const result = moveFrame({ x: 70, y: 29.9, w: 30, h: 10 }, 0.2, 0, many, true);
    expect(result.frame.y).toBe(30);
    const xs = result.guides.filter((guide) => guide.axis === 'x').map((guide) => guide.at);
    const ys = result.guides.filter((guide) => guide.axis === 'y').map((guide) => guide.at);
    expect(xs).toContain(100);
    expect(ys).toContain(30);
    const centred = moveFrame({ x: 70, y: 10, w: 40, h: 20 }, 19.5, 9.8, many, true);
    expect(centred.frame.x).toBe(90);
    expect(centred.guides).toContainEqual({ axis: 'x', at: 90 });
    expect(centred.guides.some((guide) => guide.axis === 'y')).toBe(true);
  });

  it('lists a guide once when several targets coincide', () => {
    const twins = snapTargetsFor({ w: 180, h: 80 }, [
      { x: 50, y: 0, w: 10, h: 10 },
      { x: 50, y: 20, w: 10, h: 10 },
    ]);
    const result = moveFrame({ x: 49.5, y: 40, w: 10, h: 10 }, 0, 0, twins, true);
    expect(result.guides.filter((guide) => guide.axis === 'x' && guide.at === 50)).toHaveLength(1);
  });

  it('does not report a guide when nothing is within tolerance', () => {
    expect(moveFrame({ x: 20, y: 12, w: 10, h: 10 }, 0, 0, targets, true).guides).toEqual([]);
  });

  it('derives the snap tolerance from screen pixels', () => {
    const atOne = snapToleranceMm(3.7795, 1);
    expect(atOne).toBeCloseTo(6 / 3.7795, 6);
    expect(snapToleranceMm(3.7795, 2)).toBeCloseTo(atOne / 2, 6);
    expect(snapToleranceMm(3.7795, 0.5)).toBeCloseTo(atOne * 2, 6);
    expect(snapToleranceMm(0, 1)).toBeGreaterThan(0);
  });

  it('honours a custom tolerance when snapping', () => {
    const tight = moveFrame({ x: 50, y: 0, w: 40, h: 20 }, 9.5, 0, targets, true, 0.4);
    expect(tight.frame.x).toBe(59.5);
    const loose = moveFrame({ x: 50, y: 0, w: 40, h: 20 }, 9.5, 0, targets, true, 2);
    expect(loose.frame.x).toBe(60);
  });

  it('is stable when moved back and forth across a target', () => {
    const positions = [-1.4, -0.7, 0, 0.7, 1.4, 0.7, 0, -0.7].map(
      (dx) => moveFrame({ x: 100, y: 0, w: 10, h: 10 }, dx, 0, targets, true).frame.x,
    );
    expect(new Set(positions).size).toBe(1);
  });
});
