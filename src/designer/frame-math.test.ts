import { describe, expect, it } from 'vitest';
import {
  clampFrame,
  moveFrame,
  nudgeFrame,
  resizeFrame,
  rotateFrame,
  roundMm,
  snapTargetsFor,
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
});
