import { describe, expect, it } from 'vitest';
import { compile, type ResolvedStyle } from '../core/index.js';
import { escapeHtml, escapeText } from './escape.js';
import { color, fontFamilies, length, sizeValue, trackValue } from './css-values.js';
import { render } from './render.js';
import { styleCss } from './style-css.js';
import { createStyleSheet } from './stylesheet.js';

function isStyle(value: unknown): value is ResolvedStyle {
  return typeof value === 'object' && value !== null;
}

describe('escaping', () => {
  it('escapes markup characters and strips control characters', () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;',
    );
    expect(escapeHtml('a\u0000b\u0007c\u007Fd')).toBe('abcd');
    expect(escapeHtml('plain text')).toBe('plain text');
    expect(escapeHtml('سلام')).toBe('سلام');
  });
  it('turns newlines into line breaks after escaping', () => {
    expect(escapeText('a\nb\r\nc\rd<')).toBe('a<br>b<br>c<br>d&lt;');
  });
  it('never lets markup through for hostile payloads', () => {
    const payloads = [
      '<img src=x onerror=alert(1)>',
      '"><svg onload=alert(1)>',
      "'-alert(1)-'",
      '</style><script>x</script>',
      '&lt;',
      '<b>',
    ];
    for (const payload of payloads) {
      const out = escapeText(payload);
      expect(out).not.toMatch(/<(?!br>)/);
      expect(out).not.toMatch(/[">']/);
    }
  });
});

describe('css value validators', () => {
  it('accepts only safe colors', () => {
    for (const ok of ['#fff', '#ffff', '#ffffff', '#ffffffff', 'red', 'transparent'])
      expect(color(ok)).toBe(ok);
    for (const bad of [
      'url(x)',
      'red;',
      'rgb(0,0,0)',
      '#ggg',
      '#12345',
      'expression(x)',
      'red} body{',
      '',
      5,
      null,
      'red\n',
    ]) {
      expect(color(bad)).toBeUndefined();
    }
  });
  it('quotes font families and rejects anything else', () => {
    expect(fontFamilies('Noto Sans')).toBe('"Noto Sans"');
    expect(fontFamilies('Noto Naskh Arabic, serif')).toBe('"Noto Naskh Arabic",serif');
    for (const bad of ['a;b', "a'b", 'a"b', 'a}b', 'url(x)', 'a\\b', '', 'x'.repeat(200), 3]) {
      expect(fontFamilies(bad)).toBeUndefined();
    }
  });
  it('bounds and formats lengths', () => {
    expect(length(1.23456789, 'mm', 0, 10)).toBe('1.235mm');
    expect(length(-0, 'mm', -1, 1)).toBe('0mm');
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 11, -1, '5', null, undefined]) {
      expect(length(bad, 'mm', 0, 10)).toBeUndefined();
    }
  });
  it('accepts only the documented size and track forms', () => {
    expect(sizeValue(50)).toBe('50mm');
    expect(sizeValue('50%')).toBe('50%');
    expect(sizeValue('auto')).toBe('auto');
    expect(trackValue('2fr')).toBe('2fr');
    for (const bad of ['50px', 'calc(1px)', '50% ', '1fr;', 'url(x)', 20000, -1]) {
      expect(sizeValue(bad)).toBeUndefined();
      if (typeof bad === 'string' || typeof bad === 'number')
        expect(trackValue(bad)).toBeUndefined();
    }
  });
});

describe('style serialization', () => {
  it('serializes every supported property with units and logical sides', () => {
    const css = styleCss({
      fontSize: 12,
      fontWeight: 'bold',
      fontStyle: 'italic',
      fontFamily: 'Noto Sans',
      color: '#112233',
      background: '#ffffff',
      textAlign: 'end',
      lineHeight: 1.5,
      letterSpacing: 0.5,
      padding: [1, 2, 3, 4],
      margin: [0, 0, 0, 5],
      border: { width: 0.5, color: '#000000', style: 'dashed', radius: 2 },
      opacity: 0.5,
      direction: 'rtl',
      whiteSpace: 'nowrap',
      overflowWrap: 'anywhere',
      textDecoration: 'underline',
    });
    expect(css.rejected).toEqual([]);
    expect(css.declarations).toBe(
      'font-size:12pt;font-weight:bold;font-style:italic;font-family:"Noto Sans",Arial,Helvetica,sans-serif;color:#112233;background-color:#ffffff;text-align:end;line-height:1.5;letter-spacing:0.5pt;padding-block-start:1mm;padding-inline-end:2mm;padding-block-end:3mm;padding-inline-start:4mm;margin-block-start:0mm;margin-inline-end:0mm;margin-block-end:0mm;margin-inline-start:5mm;border:0.5mm dashed #000000;border-radius:2mm;opacity:0.5;direction:rtl;white-space:nowrap;overflow-wrap:anywhere;text-decoration:underline',
    );
  });
  it('drops and reports hostile or malformed values', () => {
    const hostile: Record<string, unknown> = {
      color: 'red; background:url(https://evil.example/x)',
      fontFamily: 'x}; body{display:none',
      fontSize: 1e9,
      padding: [1, 2, 3],
      margin: [0, 'x', 0, 0],
      opacity: 2,
      textAlign: 'left;color:red',
      direction: 'rtl;x',
      fontWeight: 'bold;x',
      border: { width: 1, color: 'url(x)' },
    };
    const css = styleCss(hostile);
    expect(css.declarations).toBe('');
    expect([...css.rejected].sort()).toEqual([
      'border',
      'color',
      'direction',
      'fontFamily',
      'fontSize',
      'fontWeight',
      'margin',
      'opacity',
      'padding',
      'textAlign',
    ]);
    for (const forbidden of ['url(', 'evil', 'display:none', '}', '<'])
      expect(css.declarations).not.toContain(forbidden);
  });
  it('ignores absent properties and prototype keys', () => {
    expect(styleCss({})).toEqual({ declarations: '', rejected: [] });
    const polluted: unknown = JSON.parse('{"__proto__":{"color":"red"},"constructor":"x"}');
    expect(isStyle(polluted) ? styleCss(polluted).declarations : 'not a style').toBe('');
  });
});

describe('stylesheet', () => {
  it('deduplicates declarations into stable class names', () => {
    const sheet = createStyleSheet();
    const a = sheet.className('color:#000000');
    const b = sheet.className('color:#ff0000');
    expect(sheet.className('color:#000000')).toBe(a);
    expect(a).not.toBe(b);
    expect(sheet.css()).toBe(`.${a}{color:#000000}.${b}{color:#ff0000}`);
  });
});

describe('document skeleton', () => {
  const rdt = compile({ template: { schemaVersion: '1.0.0', body: [] }, data: {} }).tree;
  it('renders an escaped, well-formed empty document for each target', () => {
    for (const target of ['screen', 'print', 'pdf'] as const) {
      const result = render(rdt, { target, title: '<b>"t"</b>', lang: 'ar' });
      expect(result.diagnostics).toEqual([]);
      expect(
        result.html.startsWith(
          '<!doctype html><html lang="ar" dir="ltr"><head><meta charset="utf-8">',
        ),
      ).toBe(true);
      expect(result.html).toContain('<title>&lt;b&gt;&quot;t&quot;&lt;/b&gt;</title>');
      expect(result.html).not.toContain('<b>');
    }
  });
  it('validates the language tag and reflects page direction', () => {
    expect(render(rdt, { target: 'screen', lang: '"><script>' }).html).toContain('lang="en"');
    const rtl = compile({
      template: { schemaVersion: '1.0.0', body: [] },
      data: {},
      config: { page: { direction: 'rtl' } },
    }).tree;
    expect(render(rtl, { target: 'screen' }).html).toContain('dir="rtl"');
  });
  it('rejects input that is not a version 1 tree', () => {
    for (const bad of [
      null,
      1,
      'x',
      [],
      {},
      { rdtVersion: '2' },
      { rdtVersion: '1', page: {}, body: [] },
    ]) {
      const result = render(bad, { target: 'screen' });
      expect(result.diagnostics[0]).toMatchObject({ code: 'INVALID_RDT', severity: 'error' });
      expect(result.html).toContain('<body></body>');
    }
  });
  it('is byte-identical across 100 renders', () => {
    const outputs = new Set<string>();
    for (let i = 0; i < 100; i += 1) outputs.add(render(rdt, { target: 'pdf' }).html);
    expect(outputs.size).toBe(1);
  });
});

describe('shared class names across body, header and footer', () => {
  const template = {
    schemaVersion: '1.0.0',
    page: {
      header: {
        height: 10,
        children: [{ id: 'h', type: 'text', content: ['H'], style: { color: '#ff0000' } }],
      },
      footer: {
        height: 10,
        children: [{ id: 'f', type: 'text', content: ['F'], style: { color: '#00ff00' } }],
      },
    },
    body: [
      { id: 'b', type: 'text', content: ['B'], style: { color: '#0000ff' } },
      { id: 'b2', type: 'text', content: ['B2'], style: { fontSize: 14 } },
    ],
  };

  function ruleFor(html: string, id: string): string {
    const element = new RegExp(`class="([^"]*)" data-ds-id="${id}"`).exec(html);
    const classes = (element?.[1] ?? '').split(' ');
    const rules = classes.flatMap((name) => {
      const found = new RegExp(`\\.${name}\\{([^}]*)\\}`).exec(html);
      return found === null ? [] : [found[1] ?? ''];
    });
    return rules.join(';');
  }

  for (const target of ['screen', 'print'] as const) {
    it(`gives header, body and footer elements their own styles in the ${target} target`, () => {
      const compiled = compile({ template, data: {} });
      if (compiled.tree === undefined) throw new Error('did not compile');
      const html = render(compiled.tree, { target }).html;
      expect(ruleFor(html, 'h')).toContain('color:#ff0000');
      expect(ruleFor(html, 'b')).toContain('color:#0000ff');
      expect(ruleFor(html, 'f')).toContain('color:#00ff00');
      expect(ruleFor(html, 'b2')).toContain('font-size:14pt');
      const definitions = [...html.matchAll(/\.(ds-c[0-9a-z]+)\{/g)].map((match) => match[1]);
      expect(new Set(definitions).size).toBe(definitions.length);
    });
  }

  it('keeps header and footer class names apart in the pdf templates', () => {
    const compiled = compile({ template, data: {} });
    if (compiled.tree === undefined) throw new Error('did not compile');
    const layout = render(compiled.tree, { target: 'pdf' }).pdf;
    const names = (html: string | undefined): string[] =>
      [...(html ?? '').matchAll(/\.(ds-[a-z]+[0-9a-z]*)\{/g)].map((match) => match[1] ?? '');
    const header = names(layout?.headerTemplate).filter((name) => name !== 'ds-tpl');
    const footer = names(layout?.footerTemplate).filter((name) => name !== 'ds-tpl');
    expect(header.length).toBeGreaterThan(0);
    expect(footer.length).toBeGreaterThan(0);
    expect(header.filter((name) => footer.includes(name))).toEqual([]);
    expect(layout?.headerTemplate).toContain('color:#ff0000');
    expect(layout?.footerTemplate).toContain('color:#00ff00');
  });
});

describe('page number element', () => {
  for (const target of ['screen', 'pdf'] as const) {
    it(`is a block element so alignment applies in the ${target} target`, () => {
      const compiled = compile({
        template: {
          schemaVersion: '1.0.0',
          page: {
            footer: {
              height: 10,
              children: [
                { id: 'pn', type: 'pageNumber', format: 'Page {n}', style: { textAlign: 'end' } },
              ],
            },
          },
          body: [{ id: 't', type: 'text', content: ['x'] }],
        },
        data: {},
      });
      if (compiled.tree === undefined) throw new Error('did not compile');
      const result = render(compiled.tree, { target });
      const html = target === 'pdf' ? (result.pdf?.footerTemplate ?? '') : result.html;
      expect(html).toMatch(/<div class="ds-pagenumber [^"]*" data-ds-id="pn">/);
      expect(html).toContain('text-align:end');
    });
  }
});

describe('watermark', () => {
  const template = (watermark: Record<string, unknown>): Record<string, unknown> => ({
    schemaVersion: '1.0.0',
    page: { watermark },
    body: [{ id: 't', type: 'text', content: ['x'] }],
  });

  for (const target of ['screen', 'print', 'pdf'] as const) {
    it(`renders position:fixed, rotation, opacity and the resolved style in the ${target} target`, () => {
      const compiled = compile({
        template: template({
          text: ['DRAFT'],
          opacity: 0.2,
          rotate: 15,
          style: { fontWeight: 'bold' },
        }),
        data: {},
      });
      if (compiled.tree === undefined) throw new Error('did not compile');
      const html = render(compiled.tree, { target }).html;
      expect(html).toMatch(/<div class="ds-watermark [^"]*">DRAFT<\/div>/);
      expect(html).toContain('position:fixed');
      expect(html).toContain('opacity:0.2');
      expect(html).toContain('transform:rotate(15deg)');
      expect(html).toContain('font-weight:bold');
    });
  }

  it('renders nothing when the template declares no watermark', () => {
    const compiled = compile({
      template: { schemaVersion: '1.0.0', body: [{ id: 't', type: 'text', content: ['x'] }] },
      data: {},
    });
    if (compiled.tree === undefined) throw new Error('did not compile');
    expect(render(compiled.tree, { target: 'screen' }).html).not.toContain('ds-watermark');
  });

  it('escapes hostile watermark text and reports a rejected style value', () => {
    const rdt = {
      rdtVersion: '1',
      page: { width: 210, height: 297, margins: [15, 15, 15, 15] },
      watermark: {
        runs: [{ text: '<script>alert(1)</script>', bound: false }],
        opacity: 0.12,
        rotate: 0,
        style: { color: 'red;background:url(x)' },
      },
      body: [],
    };
    const result = render(rdt, { target: 'screen' });
    expect(result.html).not.toContain('<script');
    expect(result.html).toContain('&lt;script&gt;');
    expect(result.diagnostics).toEqual([
      expect.objectContaining({
        code: 'UNSAFE_STYLE_VALUE',
        path: '/page/watermark/style/color',
      }),
    ]);
  });

  it('binds a per-document watermark value and isolates it with bdi', () => {
    const compiled = compile({
      template: template({ text: ['DRAFT ', { path: 'status' }] }),
      data: { status: 'COPY' },
    });
    if (compiled.tree === undefined) throw new Error('did not compile');
    const html = render(compiled.tree, { target: 'screen' }).html;
    expect(html).toContain('DRAFT <bdi>COPY</bdi>');
  });

  it('still isolates a bound watermark value with bdi in a right to left document', () => {
    const compiled = compile({
      template: {
        ...template({ text: ['DRAFT ', { path: 'status' }] }),
        config: { page: { direction: 'rtl' } },
      },
      data: { status: 'COPY' },
    });
    if (compiled.tree === undefined) throw new Error('did not compile');
    const html = render(compiled.tree, { target: 'screen' }).html;
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('DRAFT <bdi>COPY</bdi>');
  });
});
