import { describe, expect, it } from 'vitest';
import { createIconRegistry, type IconNodeData } from './icons.js';

const CHECK: IconNodeData = {
  viewBox: '0 0 24 24',
  elements: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }],
};

describe('icon registry', () => {
  it('registers a valid icon and reads it back', () => {
    const registry = createIconRegistry();
    expect(registry.register('check', CHECK)).toBeUndefined();
    expect(registry.get('check')).toEqual(CHECK);
    expect(registry.names()).toEqual(['check']);
    expect(registry.get('missing')).toBeUndefined();
  });

  it('accepts every supported element tag with its required attributes', () => {
    const registry = createIconRegistry();
    expect(
      registry.register('shapes', {
        elements: [
          { tag: 'path', attrs: { d: 'M0 0L10 10Z' } },
          { tag: 'circle', attrs: { cx: 5, cy: 5, r: 4 } },
          { tag: 'ellipse', attrs: { cx: 5, cy: 5, rx: 4, ry: 2 } },
          { tag: 'rect', attrs: { x: 0, y: 0, width: 10, height: 10 } },
          { tag: 'line', attrs: { x1: 0, y1: 0, x2: 10, y2: 10 } },
          { tag: 'polyline', attrs: { points: '0,0 5,5 10,0' } },
          { tag: 'polygon', attrs: { points: '0,0 5,5 10,0' } },
        ],
      }),
    ).toBeUndefined();
  });

  it('rejects an invalid name', () => {
    const registry = createIconRegistry();
    for (const name of ['', '1icon', 'a b', 'a;b', 'a'.repeat(65)]) {
      expect(registry.register(name, CHECK), name).toMatchObject({
        code: 'ICON_REJECTED',
        severity: 'error',
      });
    }
  });

  it('rejects a hostile or malformed element', () => {
    const registry = createIconRegistry();
    const cases: IconNodeData[] = [
      { elements: [] },
      {
        elements: Array.from({ length: 65 }, () => ({
          tag: 'circle',
          attrs: { cx: 0, cy: 0, r: 1 },
        })),
      },
      { elements: [{ tag: 'path', attrs: {} }] },
      { elements: [{ tag: 'path', attrs: { d: 'M0 0 <script>alert(1)</script>' } }] },
      { elements: [{ tag: 'path', attrs: { d: 'url(javascript:alert(1))' } }] },
      { elements: [{ tag: 'path', attrs: { d: 'M0 0', onclick: 'alert(1)' } }] },
      { elements: [{ tag: 'path', attrs: { d: 'M0 0'.repeat(600) } }] },
      { elements: [{ tag: 'circle', attrs: { cx: 'javascript:alert(1)', cy: 0, r: 1 } }] },
      { elements: [{ tag: 'circle', attrs: { cx: 0, cy: 0, r: Number.POSITIVE_INFINITY } }] },
      { elements: [{ tag: 'polyline', attrs: { points: '0,0 style="x"' } }] },
      { elements: [{ tag: 'rect', attrs: { x: 0, y: 0 } }] },
      { viewBox: '0 0 24', elements: [{ tag: 'path', attrs: { d: 'M0 0' } }] },
      { viewBox: '0 0 24 24; background:red', elements: [{ tag: 'path', attrs: { d: 'M0 0' } }] },
      Object.assign({}, CHECK, { mode: 'invalid' }),
    ];
    for (const icon of cases) {
      expect(registry.register('x', icon), JSON.stringify(icon)).toMatchObject({
        code: 'ICON_REJECTED',
        severity: 'error',
      });
    }
    expect(registry.names()).toEqual([]);
  });

  it('accepts a directional icon flag and a fill mode', () => {
    const registry = createIconRegistry();
    expect(
      registry.register('arrow', { ...CHECK, directional: true, mode: 'fill' }),
    ).toBeUndefined();
    expect(registry.get('arrow')).toMatchObject({ directional: true, mode: 'fill' });
  });
});
