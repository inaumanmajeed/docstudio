import { describe, expect, it } from 'vitest';
import { validateTemplate } from './template.js';

const text = (id: string, content: string): Record<string, unknown> => ({
  id,
  type: 'text',
  content: [content],
});

const templateWith = (regions: unknown, version = '1.1.0'): unknown => ({
  schemaVersion: version,
  page: { regions },
  body: [text('b', 'body')],
});

const region = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'r1',
  slot: 'header',
  show: 'first',
  height: 20,
  gap: 2,
  children: [text('r1-text', 'hi')],
  ...overrides,
});

describe('page regions in the template schema', () => {
  it.each(['header', 'subheader', 'footer'] as const)('accepts slot %s', (slot) => {
    expect(validateTemplate(templateWith([region({ slot })])).valid).toBe(true);
  });

  it.each(['all', 'first', 'notFirst', 'last', 'notLast', 'odd', 'even'] as const)(
    'accepts show %s',
    (show) => {
      expect(validateTemplate(templateWith([region({ show })])).valid).toBe(true);
    },
  );

  it('defaults show to all when absent', () => {
    const withoutShow = {
      id: 'r1',
      slot: 'header',
      height: 20,
      gap: 2,
      children: [text('r1-text', 'hi')],
    };
    expect(validateTemplate(templateWith([withoutShow])).valid).toBe(true);
  });

  it('accepts height "auto" on a region', () => {
    expect(validateTemplate(templateWith([region({ height: 'auto' })])).valid).toBe(true);
  });

  it('accepts documents that declare schema 1.0.0 using regions', () => {
    expect(validateTemplate(templateWith([region()], '1.0.0')).valid).toBe(true);
  });

  it('rejects an unknown slot', () => {
    expect(validateTemplate(templateWith([region({ slot: 'aside' })])).valid).toBe(false);
  });

  it('rejects an unknown show value', () => {
    expect(validateTemplate(templateWith([region({ show: 'weekdays' })])).valid).toBe(false);
  });

  it('rejects a height that is neither a number nor "auto"', () => {
    expect(validateTemplate(templateWith([region({ height: 'big' })])).valid).toBe(false);
  });

  it('rejects a negative gap', () => {
    expect(validateTemplate(templateWith([region({ gap: -1 })])).valid).toBe(false);
  });

  it('rejects a region missing an id', () => {
    const withoutId = {
      slot: 'header',
      show: 'first',
      height: 20,
      gap: 2,
      children: [text('r1-text', 'hi')],
    };
    expect(validateTemplate(templateWith([withoutId])).valid).toBe(false);
  });

  it('rejects more than 16 regions', () => {
    const regions = Array.from({ length: 17 }, (_, i) =>
      region({ id: `r${String(i)}`, children: [] }),
    );
    expect(validateTemplate(templateWith(regions)).valid).toBe(false);
  });

  it('accepts exactly 16 regions', () => {
    const regions = Array.from({ length: 16 }, (_, i) =>
      region({ id: `r${String(i)}`, children: [] }),
    );
    expect(validateTemplate(templateWith(regions)).valid).toBe(true);
  });

  it('still rejects "auto" height on page.header and page.footer', () => {
    const result = validateTemplate({
      schemaVersion: '1.1.0',
      page: { header: { height: 'auto', children: [] } },
      body: [text('b', 'body')],
    });
    expect(result.valid).toBe(false);
  });

  it('rejects a duplicate region id', () => {
    const result = validateTemplate(
      templateWith([
        region({ id: 'dup', children: [text('a', 'a')] }),
        region({ id: 'dup', slot: 'footer', children: [text('b2', 'b')] }),
      ]),
    );
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((d) => d.code === 'DUPLICATE_ID')).toBe(true);
  });

  it('reports the pointer of a rejected region', () => {
    const result = validateTemplate(templateWith([region({ slot: 'aside' })]));
    expect(result.diagnostics.some((d) => d.path.startsWith('/page/regions/0'))).toBe(true);
  });

  it('a component declaring page.regions is ignored with a warning, not an error', async () => {
    const { expandComponents } = await import('../composite/expand.js');
    const component = {
      schemaVersion: '1.1.0',
      page: { regions: [region()] },
      body: [text('c', 'component body')],
    };
    const outer = {
      schemaVersion: '1.1.0',
      imports: [{ alias: 'card', ref: 'card@1.0.0' }],
      body: [{ id: 'use', type: 'component', ref: 'card@1.0.0' }],
    };
    const validated = validateTemplate(outer);
    if (validated.template === undefined) throw new Error('outer template is invalid');
    const store = { get: () => ({ template: component }) };
    const result = expandComponents(validated.template, { store });
    expect(
      result.diagnostics.some((d) => d.code === 'COMPONENT_INVALID' && d.severity === 'warning'),
    ).toBe(true);
  });

  it('validates expressions and scope inside a region the same as a header', () => {
    const result = validateTemplate(
      templateWith([
        region({
          children: [{ id: 'slot-in-region', type: 'slot', slot: 'x' }],
        }),
      ]),
    );
    expect(result.valid).toBe(false);
    expect(result.diagnostics.some((d) => d.code === 'SCOPE_VIOLATION')).toBe(true);
  });
});
