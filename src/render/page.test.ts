import { describe, expect, it } from 'vitest';
import { render } from './render.js';
import { createFontRegistry, sampleCharacter, type FontFace } from './fonts.js';

const STYLE = { fontSize: 10, fontFamily: 'DS Sans' };
const text = (
  id: string,
  content: string,
  style: Record<string, unknown> = STYLE,
): Record<string, unknown> => ({
  kind: 'text',
  id,
  style,
  runs: [{ text: content, bound: false }],
});
const pageNumber = (format: string, counterStyle?: string): Record<string, unknown> => ({
  kind: 'pageNumber',
  id: 'pn',
  style: STYLE,
  format,
  ...(counterStyle === undefined ? {} : { counterStyle }),
});

function rdt(extra: Record<string, unknown> = {}, page: Record<string, unknown> = {}): unknown {
  const parsed: unknown = JSON.parse(
    JSON.stringify({
      rdtVersion: '1',
      page: {
        width: 210,
        height: 297,
        orientation: 'portrait',
        margins: [20, 15, 25, 10],
        direction: 'ltr',
        mode: 'flow',
        locale: 'en',
        ...page,
      },
      header: { height: 12, children: [text('h', 'Header text')] },
      footer: { height: 8, children: [text('f', 'Footer '), pageNumber('Page {n} of {total}')] },
      body: [text('b', 'Body text')],
      ...extra,
    }),
  );
  return parsed;
}

function woff2(): Uint8Array {
  return new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1, 2, 3, 4]);
}

describe('screen target', () => {
  it('renders a sheet with header and footer in place and literal page numbers', () => {
    const result = render(rdt(), { target: 'screen' });
    expect(result.pdf).toBeUndefined();
    const html = result.html;
    expect(html).toContain('<div class="ds-sheet"><header class="ds-header">');
    expect(html).toContain('<main class="ds-content">');
    expect(html).toContain('<footer class="ds-footer-region">');
    expect(html).toContain('Page 1 of 1');
    expect(html).toContain(
      '.ds-sheet{box-sizing:border-box;width:210mm;min-height:297mm;margin:0 auto;padding:20mm 15mm 25mm 10mm;background-color:#ffffff',
    );
    expect(html.indexOf('Header text')).toBeLessThan(html.indexOf('Body text'));
    expect(html.indexOf('Body text')).toBeLessThan(html.indexOf('Footer'));
    expect(html).not.toContain('@page');
  });
  it('applies a validated page background', () => {
    expect(render(rdt({}, { background: '#fafafa' }), { target: 'screen' }).html).toContain(
      'background-color:#fafafa',
    );
    const hostile = render(rdt({}, { background: 'red;} body{display:none' }), {
      target: 'screen',
    }).html;
    expect(hostile).not.toContain('display:none');
  });
});

describe('print target', () => {
  it('emits @page, an in-flow header and footer repeat and margin boxes for page numbers', () => {
    const { html } = render(rdt(), { target: 'print' });
    expect(html).toContain(
      '@page{size:210mm 297mm;margin:20mm 15mm 25mm 10mm;@bottom-center{content:"Page " counter(page) " of " counter(pages)}}',
    );
    expect(html).toContain('<table class="ds-frame"><thead><tr><td>');
    expect(html).toContain('</td></tr></thead><tbody><tr><td><p');
    expect(html).toContain('<tfoot><tr><td>');
    expect(html).toContain('.ds-frame>thead{display:table-header-group}');
    expect(html).toContain('.ds-frame>tfoot{display:table-footer-group}');
    expect(html).toContain('print-color-adjust:exact');
    expect(html).not.toContain('Page 1 of 1');
  });
  it('does not wrap the body when there is no header or footer', () => {
    const { html } = render(rdt({ header: undefined, footer: undefined }), { target: 'print' });
    expect(html).not.toContain('class="ds-frame"');
    expect(html).toContain('<body><p');
  });
  it('keeps non Latin page number text in margin boxes', () => {
    const arabic = rdt({
      footer: { height: 8, children: [pageNumber('صفحة {n} من {total}')] },
      header: { height: 12, children: [pageNumber('ص {n}')] },
    });
    const { html } = render(arabic, { target: 'print' });
    expect(html).toContain('@bottom-center{content:"صفحة " counter(page) " من " counter(pages)}');
    expect(html).toContain('@top-center{content:"ص " counter(page)}');
  });
  it('threads a non-decimal counterStyle into the CSS counter, leaving decimal unchanged', () => {
    const doc = rdt({
      footer: { height: 8, children: [pageNumber('Page {n} of {total}', 'upperRoman')] },
      header: { height: 12, children: [pageNumber('{n}', 'lowerAlpha')] },
    });
    const { html } = render(doc, { target: 'print' });
    expect(html).toContain(
      '@bottom-center{content:"Page " counter(page,upper-roman) " of " counter(pages,upper-roman)}',
    );
    expect(html).toContain('@top-center{content:counter(page,lower-alpha)}');
    const decimalExplicit = render(
      rdt({ footer: { height: 8, children: [pageNumber('{n}', 'decimal')] } }),
      { target: 'print' },
    );
    expect(decimalExplicit.html).toContain('@bottom-center{content:counter(page)}');
    expect(decimalExplicit.html).not.toContain('decimal');
  });
  it('keeps hostile page number formats inside one well formed CSS string', () => {
    const hostile = rdt({
      footer: {
        height: 8,
        children: [pageNumber('"; } body{display:none} @import url(x); </style><b> & {n}\\\n')],
      },
    });
    const { html } = render(hostile, { target: 'print' });
    const string = '"(?:[^"\\\\\\r\\n<>&]|\\\\[0-9a-f]{1,6} )*"';
    const item = `(?:${string}|counter\\(pages?\\))`;
    const box = `@bottom-center\\{content:${item}(?: ${item})*\\}`;
    expect(html).toMatch(new RegExp(`@page\\{[^{}]*${box}\\}`));
    expect(html.match(/<\/style>/g)?.length).toBe(1);
  });
  it('escapes control characters and lone surrogates in page number text', () => {
    const odd = rdt({
      footer: { height: 8, children: [pageNumber('a\u0001b\ud800c {n}')] },
    });
    const { html } = render(odd, { target: 'print' });
    expect(html).toContain('@bottom-center{content:"a\\1 b\ufffdc " counter(page)}');
  });
});

describe('pdf target', () => {
  it('reserves margin space and returns self-contained header and footer templates', () => {
    const result = render(rdt(), { target: 'pdf' });
    const pdf = result.pdf;
    expect(pdf).toMatchObject({
      width: 210,
      height: 297,
      margins: { top: 32, right: 15, bottom: 33, left: 10 },
    });
    expect(result.html).toContain('@page{size:210mm 297mm;margin:32mm 15mm 33mm 10mm}');
    expect(result.html).not.toContain('Header text');
    expect(result.html).not.toContain('Footer');
    expect(result.html).toContain('Body text');
    expect(pdf?.headerTemplate).toContain('Header text');
    expect(pdf?.headerTemplate).toContain('<style>');
    expect(pdf?.headerTemplate).toContain(
      'padding-top:14.71mm;padding-left:10mm;padding-right:15mm;direction:ltr',
    );
    expect(pdf?.footerTemplate).toContain('<span class="pageNumber"></span>');
    expect(pdf?.footerTemplate).toContain('<span class="totalPages"></span>');
    expect(pdf?.footerTemplate).toContain('padding-bottom:19.71mm');
    expect(pdf?.fonts).toEqual(['DS Sans']);
  });
  it('offsets the templates by the browser inset and reserves the difference for tiny margins', () => {
    const tiny = render(rdt({}, { margins: [3, 15, 2, 10] }), { target: 'pdf' }).pdf;
    expect(tiny?.headerTemplate).toContain('padding-top:0mm');
    expect(tiny?.footerTemplate).toContain('padding-bottom:0mm');
    expect(tiny?.margins.top).toBeCloseTo(3 + 12 + 2.29, 5);
    expect(tiny?.margins.bottom).toBeCloseTo(2 + 8 + 3.29, 5);
    const roomy = render(rdt({}, { margins: [20, 15, 25, 10] }), { target: 'pdf' }).pdf;
    expect(roomy?.margins.top).toBe(32);
    expect(roomy?.margins.bottom).toBe(33);
  });
  it('omits templates and reserved space without header or footer', () => {
    const result = render(rdt({ header: undefined, footer: undefined }), { target: 'pdf' });
    expect(result.pdf).toMatchObject({
      margins: { top: 20, bottom: 25 },
      headerTemplate: undefined,
      footerTemplate: undefined,
    });
  });
  it('escapes page number text and keeps templates free of markup injection', () => {
    const hostile = rdt({
      footer: { height: 8, children: [pageNumber('<script>x</script> {n}')] },
    });
    const pdf = render(hostile, { target: 'pdf' }).pdf;
    expect(pdf?.footerTemplate).not.toContain('<script');
    expect(pdf?.footerTemplate).toContain('&lt;script&gt;');
  });
  it('mirrors direction in templates and the document for right to left', () => {
    const result = render(rdt({}, { direction: 'rtl', locale: 'ar' }), { target: 'pdf' });
    expect(result.html).toContain('dir="rtl"');
    expect(result.pdf?.headerTemplate).toContain('direction:rtl');
    expect(result.pdf?.headerTemplate).toContain('dir="rtl"');
  });
});

describe('page box validation', () => {
  it('keeps a locale with a numbering system extension as the document language', () => {
    for (const target of ['screen', 'print', 'pdf'] as const) {
      const html = render(rdt({}, { direction: 'rtl', locale: 'ar-u-nu-arab' }), { target }).html;
      expect(html, target).toContain('<html lang="ar-u-nu-arab"');
    }
  });
  it('falls back to English for a malformed document language', () => {
    for (const locale of ['ar-u-', 'x y', '<b>', 'ar-u-nu-arab"><script>']) {
      const html = render(rdt({}, { locale }), { target: 'screen' }).html;
      expect(html, locale).toContain('<html lang="en"');
    }
  });
  it('falls back for hostile or malformed page values', () => {
    const result = render(rdt({}, { width: 1e9, height: 1e9, margins: [1, 'a', 3, 4] }), {
      target: 'print',
    });
    expect(result.html).toContain('@page{size:210mm 297mm;margin:1mm 15mm 3mm 4mm');
    const huge = render(rdt({ header: { height: 1e9, children: [] } }), { target: 'pdf' });
    expect(huge.pdf?.margins.top).toBe(520);
  });
});

describe('fonts', () => {
  it('registers valid faces and rejects invalid ones', () => {
    const registry = createFontRegistry();
    expect(
      registry.register({
        family: 'DS Sans',
        format: 'woff2',
        data: woff2(),
        weight: 700,
        style: 'italic',
        unicodeRange: 'U+0000-00FF,U+0131',
      }),
    ).toBeUndefined();
    const base: FontFace = { family: 'Ok', format: 'woff2', data: woff2() };
    const invalid: FontFace[] = [
      { ...base, family: 'a;b' },
      { ...base, weight: 5000 },
      { ...base, unicodeRange: 'U+0000;color:red' },
      { ...base, data: new Uint8Array(0) },
      { ...base, data: new Uint8Array([1, 2, 3, 4]) },
      Object.assign({}, base, { format: 'svg' }),
      Object.assign({}, base, { style: 'oblique' }),
    ];
    for (const face of invalid) {
      expect(registry.register(face)).toMatchObject({ code: 'FONT_REJECTED', severity: 'error' });
    }
    expect(registry.faces()).toHaveLength(1);
  });
  it('emits @font-face rules only for families the document uses, once', () => {
    const fonts = createFontRegistry();
    fonts.register({ family: 'DS Sans', format: 'woff2', data: woff2(), weight: 400 });
    fonts.register({ family: 'Unused', format: 'woff2', data: woff2() });
    for (const target of ['screen', 'print', 'pdf'] as const) {
      const html = render(rdt(), { target, fonts }).html;
      expect(html.match(/@font-face/g)?.length).toBe(1);
      expect(html).toContain(
        'font-family:"DS Sans";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,d09GMgECAwQ=) format("woff2")',
      );
      expect(html).not.toContain('Unused');
    }
  });
  it('embeds fonts in header and footer templates and preloads them in the main document', () => {
    const fonts = createFontRegistry();
    fonts.register({ family: 'DS Sans', format: 'woff2', data: woff2() });
    const result = render(rdt(), { target: 'pdf', fonts });
    expect(result.pdf?.headerTemplate).toContain('@font-face{font-family:"DS Sans"');
    expect(result.pdf?.footerTemplate).toContain('@font-face{font-family:"DS Sans"');
    expect(result.html).toContain('class="ds-preload"');
    expect(result.html.match(/@font-face/g)?.length).toBe(1);
  });
  it('preloads every face of the template fonts with a character from its own range', () => {
    const fonts = createFontRegistry();
    fonts.register({
      family: 'DS Sans',
      format: 'woff2',
      data: woff2(),
      weight: 400,
      unicodeRange: 'U+0000-00FF',
    });
    fonts.register({
      family: 'DS Sans',
      format: 'woff2',
      data: woff2(),
      weight: 700,
      unicodeRange: 'U+0600-06FF,U+0750-077F',
    });
    fonts.register({
      family: 'DS Sans',
      format: 'woff2',
      data: woff2(),
      weight: 400,
      style: 'italic',
      unicodeRange: 'U+4??',
    });
    const { html } = render(rdt(), { target: 'pdf', fonts });
    const preload = /<div class="ds-preload" aria-hidden="true">(.*?)<\/div>/.exec(html)?.[1] ?? '';
    const samples = [...preload.matchAll(/<span class="(ds-c\d+)">([^<]*)<\/span>/g)];
    expect(samples).toHaveLength(3);
    const texts = samples.map((match) => match[2] ?? '');
    expect(texts.some((text) => /^[!-~]$/.test(text))).toBe(true);
    expect(texts.some((text) => /^[\u0600-\u06ff]$/u.test(text))).toBe(true);
    expect(texts.some((text) => /^[\u0400-\u04ff]$/u.test(text))).toBe(true);
    expect(html).toMatch(/font-family:"DS Sans";font-weight:700;font-style:normal/);
    expect(html).toMatch(/font-family:"DS Sans";font-weight:400;font-style:italic/);
  });
  it('picks a visible sample character from any unicode range form', () => {
    expect(sampleCharacter(undefined)).toBe('.');
    expect(sampleCharacter('U+0000-001F')).toBe('.');
    expect(sampleCharacter('not a range')).toBe('.');
    expect(sampleCharacter('U+0041')).toBe('A');
    expect(sampleCharacter('U+0000-00FF')).toBe('!');
    expect(sampleCharacter('U+4??')).toMatch(/^[\u0400-\u04ff]$/u);
    expect(sampleCharacter('U+0600-06FF')).toMatch(/^[\u0600-\u06ff]$/u);
    expect(sampleCharacter('U+D800-DFFF,U+0042')).toBe('B');
    expect(sampleCharacter('U+10FFFF')).toBe('.');
  });
  it('preloads only the faces of the families the header and footer use', () => {
    const fonts = createFontRegistry();
    fonts.register({ family: 'DS Sans', format: 'woff2', data: woff2() });
    fonts.register({ family: 'Other', format: 'woff2', data: woff2() });
    const { html } = render(rdt(), { target: 'pdf', fonts });
    expect(html).not.toContain('"Other"');
  });
  it('raises the line height for Nastaliq and leaves Naskh alone', () => {
    const nastaliq = render(
      rdt({ body: [text('n', 'x', { fontFamily: 'DS Nastaliq', lineHeight: 1.4 })] }),
      { target: 'screen' },
    ).html;
    expect(nastaliq).toContain('line-height:1.4;line-height:2');
    const naskh = render(
      rdt({ body: [text('n', 'x', { fontFamily: 'DS Naskh', lineHeight: 1.4 })] }),
      { target: 'screen' },
    ).html;
    expect(naskh).not.toContain('line-height:2');
    const tall = render(
      rdt({ body: [text('n', 'x', { fontFamily: 'DS Nastaliq', lineHeight: 2.4 })] }),
      { target: 'screen' },
    ).html;
    expect(tall).toContain('line-height:2.4');
    expect(tall).not.toContain('line-height:2.4;line-height:2');
  });
});

describe('determinism', () => {
  it('renders every target identically 50 times', () => {
    for (const target of ['screen', 'print', 'pdf'] as const) {
      const outputs = new Set<string>();
      for (let i = 0; i < 50; i += 1) {
        const result = render(rdt(), { target });
        outputs.add(JSON.stringify([result.html, result.pdf]));
      }
      expect(outputs.size).toBe(1);
    }
  });
});
