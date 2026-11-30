import { describe, expect, it } from 'vitest';
import { compile } from '../core/index.js';
import { render } from '../render/index.js';
import { loadGolden } from './golden.fixture.js';
import { buildIndex, mapRdtId } from './model.js';

describe('rendered ids map back to template nodes', () => {
  for (const name of ['invoice', 'certificate', 'flow-report', 'rtl-statement']) {
    it(name, () => {
      const template = loadGolden(`${name}.template.json`);
      const result = compile({ template, data: loadGolden(`${name}.data.json`) });
      expect(result.ok).toBe(true);
      const html = render(result.tree, { target: 'screen' }).html;
      const ids = [...html.matchAll(/data-ds-id="([^"]*)"/g)].map((m) => m[1] ?? '');
      expect(ids.length).toBeGreaterThan(0);
      const index = buildIndex(template);
      const unmapped = ids.filter(
        (id) => mapRdtId(id.replaceAll('&amp;', '&'), index) === undefined,
      );
      expect(unmapped).toEqual([]);
    });
  }

  it('maps repeater suffixes and component instance prefixes', () => {
    const index = buildIndex({
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'list',
          type: 'repeater',
          source: { path: 'x' },
          children: [{ id: 'row', type: 'text', content: ['a'] }],
        },
        { id: 'card', type: 'component', ref: 'card@1.0.0' },
      ],
    });
    expect(mapRdtId('row#0', index)).toBe('row');
    expect(mapRdtId('row#2#1', index)).toBe('row');
    expect(mapRdtId('card:title', index)).toBe('card');
    expect(mapRdtId('card:inner:deep#3', index)).toBe('card');
    expect(mapRdtId('unknown', index)).toBeUndefined();
  });
});
