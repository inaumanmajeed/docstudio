import { describe, expect, it } from 'vitest';
import { render } from './render.js';

const PAGE = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [15, 15, 15, 15],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};

function rdtOf(body: unknown[]): unknown {
  const parsed: unknown = JSON.parse(JSON.stringify({ rdtVersion: '1', page: PAGE, body }));
  return parsed;
}

const boxed = (border: unknown): Record<string, unknown> => ({
  kind: 'text',
  id: 't',
  style: { border },
  runs: [{ text: 'x', bound: false }],
});

const ownRules = (html: string): string => (html.match(/\.ds-c[0-9a-z]+\{[^}]*\}/g) ?? []).join('');

const htmlOf = (
  border: unknown,
): { html: string; diagnostics: ReturnType<typeof render>['diagnostics'] } => {
  const result = render(rdtOf([boxed(border)]), { target: 'screen' });
  return { html: ownRules(result.html), diagnostics: result.diagnostics };
};

describe('border sides in the renderer', () => {
  it('renders a border without sides exactly as before', () => {
    const { html } = htmlOf({ width: 1, color: '#112233', style: 'dashed', radius: 2 });
    expect(html).toContain('border:1mm dashed #112233;border-radius:2mm');
    expect(html).not.toContain('border-block');
    expect(html).not.toContain('border-inline');
  });

  it('draws only the chosen sides and no shorthand when no base line is given', () => {
    const { html } = htmlOf({ top: { width: 1, color: '#ff0000' }, end: { width: 2 } });
    expect(html).toContain('border-block-start:1mm solid #ff0000');
    expect(html).toContain('border-inline-end:2mm solid #000000');
    expect(html).not.toContain('border:');
    expect(html).not.toContain('border-block-end');
    expect(html).not.toContain('border-inline-start');
  });

  it('applies the base line to every side and lets a side override it', () => {
    const { html } = htmlOf({
      width: 0.5,
      color: '#222222',
      style: 'dotted',
      bottom: { width: 2, color: '#ff0000' },
      start: { style: 'none' },
    });
    expect(html).toContain('border:0.5mm dotted #222222;border-block-end:2mm dotted #ff0000');
    expect(html).toContain('border-inline-start:none');
  });

  it('keeps the corner radius when only sides are given', () => {
    const { html } = htmlOf({ radius: 3, top: { width: 1 } });
    expect(html).toContain('border-block-start:1mm solid #000000');
    expect(html).toContain('border-radius:3mm');
    expect(html).not.toContain('border:');
  });

  it('writes the four sides in a fixed order with logical properties', () => {
    const { html } = htmlOf({
      start: { width: 4 },
      bottom: { width: 3 },
      end: { width: 2 },
      top: { width: 1 },
    });
    const order = ['block-start', 'inline-end', 'block-end', 'inline-start'].map((name) =>
      html.indexOf(`border-${name}:`),
    );
    expect(order.every((position) => position > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it.each([
    ['a negative width', { top: { width: -1 } }],
    ['a width above the limit', { top: { width: 101 } }],
    ['a width that is not a number', { top: { width: '1mm' } }],
    ['a color that injects a declaration', { top: { color: 'red;background:url(//x.test/a)' } }],
    ['a color that is a url', { top: { color: 'url(https://x.test/a)' } }],
    ['an unknown line style', { top: { style: 'double' } }],
    ['a side that is a string', { top: 'solid' }],
    ['a side that is null', { top: null }],
  ])('rejects %s and warns', (_name, border) => {
    const { html, diagnostics } = htmlOf(border);
    expect(html).not.toContain('border-block-start');
    expect(html).not.toContain('url(');
    expect(html).not.toContain('background:url');
    expect(diagnostics.map((d) => d.code)).toContain('UNSAFE_STYLE_VALUE');
    expect(diagnostics.map((d) => d.path)).toContain('/body/0/style/border/top');
  });

  it('keeps the valid sides when another side is rejected', () => {
    const { html, diagnostics } = htmlOf({ top: { width: -1 }, bottom: { width: 1 } });
    expect(html).toContain('border-block-end:1mm solid #000000');
    expect(html).not.toContain('border-block-start');
    expect(diagnostics.filter((d) => d.code === 'UNSAFE_STYLE_VALUE')).toHaveLength(1);
  });

  it('ignores unknown side names', () => {
    const { html } = htmlOf({ left: { width: 1 }, top: { width: 1 } });
    expect(html).not.toContain('border-left');
    expect(html).toContain('border-block-start:1mm');
  });
});

describe('divider line styles', () => {
  const divider = (extra: Record<string, unknown>): string =>
    ownRules(
      render(
        rdtOf([
          { kind: 'divider', id: 'd', style: {}, thickness: 0.4, color: '#999999', ...extra },
        ]),
        {
          target: 'screen',
        },
      ).html,
    );

  it('keeps a divider without a line style solid, byte for byte', () => {
    expect(divider({})).toContain('border-top:0.4mm solid #999999');
  });

  it.each(['solid', 'dashed', 'dotted'])('draws a %s divider', (line) => {
    expect(divider({ line })).toContain(`border-top:0.4mm ${line} #999999`);
  });

  it('falls back to solid for an unknown line style', () => {
    const html = divider({ line: 'groove; color:red' });
    expect(html).toContain('border-top:0.4mm solid #999999');
    expect(html).not.toContain('groove');
  });
});
