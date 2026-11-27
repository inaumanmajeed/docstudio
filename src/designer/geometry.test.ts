import { describe, expect, it } from 'vitest';
import { insertionIndex, moveCommandIndex, resolveDrop, type Geometry } from './geometry.js';
import { buildIndex } from './model.js';

const doc = {
  schemaVersion: '1.0.0',
  body: [
    { id: 'a', type: 'text', content: ['a'] },
    {
      id: 'box',
      type: 'row',
      children: [
        { id: 'c1', type: 'text', content: ['1'] },
        { id: 'c2', type: 'text', content: ['2'] },
      ],
    },
    { id: 'fx', type: 'fixed', size: { w: 100, h: 50 }, children: [] },
  ],
};

const geometry: Geometry = {
  items: [
    { id: 'a', box: { x: 0, y: 0, w: 200, h: 20 } },
    { id: 'box', box: { x: 0, y: 30, w: 200, h: 20 } },
    { id: 'c1', box: { x: 0, y: 30, w: 100, h: 20 } },
    { id: 'c2', box: { x: 100, y: 30, w: 100, h: 20 } },
    { id: 'fx', box: { x: 0, y: 60, w: 100, h: 50 } },
  ],
  regions: { body: { x: 0, y: 0, w: 200, h: 200 } },
};

describe('drop resolution', () => {
  const index = buildIndex(doc);

  it('resolves the deepest container and the insertion index', () => {
    const target = resolveDrop(geometry, index, { x: 150, y: 40 }, { kind: 'new', type: 'text' });
    expect(target).toMatchObject({ ok: true, container: { kind: 'node', id: 'box' }, index: 1 });
    const before = resolveDrop(geometry, index, { x: 10, y: 40 }, { kind: 'new', type: 'text' });
    expect(before).toMatchObject({ ok: true, index: 0 });
  });

  it('falls back to the body and orders top-level children', () => {
    const target = resolveDrop(geometry, index, { x: 150, y: 25 }, { kind: 'new', type: 'text' });
    expect(target).toMatchObject({ ok: true, container: { kind: 'body' } });
  });

  it('returns a frame position for fixed regions', () => {
    const target = resolveDrop(geometry, index, { x: 30, y: 80 }, { kind: 'new', type: 'text' });
    expect(target).toMatchObject({
      ok: true,
      container: { kind: 'node', id: 'fx' },
      fixedAt: { x: 30, y: 20 },
    });
  });

  it('never targets the dragged node or its descendants', () => {
    const target = resolveDrop(geometry, index, { x: 150, y: 40 }, { kind: 'move', id: 'box' });
    expect(target).toMatchObject({ ok: true, container: { kind: 'body' } });
  });

  it('refuses points outside the page', () => {
    expect(resolveDrop(geometry, index, { x: 500, y: 500 }, { kind: 'new', type: 'text' }).ok).toBe(
      false,
    );
  });

  it('handles right to left rows', () => {
    const boxes = [
      { x: 100, y: 0, w: 100, h: 20 },
      { x: 0, y: 0, w: 100, h: 20 },
    ];
    expect(insertionIndex(boxes, { x: 190, y: 10 })).toBe(0);
    expect(insertionIndex(boxes, { x: 10, y: 10 })).toBe(2);
  });

  it('converts a reduced-list position into a move command index', () => {
    const body = { kind: 'body' } as const;
    expect(moveCommandIndex(index, 'a', body, 0)).toBe(1);
    expect(moveCommandIndex(index, 'fx', body, 0)).toBe(0);
    expect(moveCommandIndex(index, 'c1', body, 0)).toBe(0);
  });
});
