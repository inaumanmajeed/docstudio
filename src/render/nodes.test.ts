import { describe, expect, it } from 'vitest';
import { render } from './render.js';
import { base64, imageSource, matchesMime, type AssetResolver } from './assets.js';
import { createIconRegistry, type IconRegistry } from './icons.js';
import {
  BARCODE_MAX_LENGTH,
  CODE128_PATTERNS,
  CODE128_STOP,
  CODE39_PATTERNS,
  barcodeBars,
  code128Bars,
  ean13Bars,
  ean13Check,
} from './barcode.js';
import {
  QR_MAX_BYTES,
  qrSpec,
  encodeQr,
  gfMultiply,
  reedSolomonRemainder,
  type QrSymbol,
} from './qr.js';

const PAGE = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [15, 15, 15, 15],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};
const STYLE = { fontSize: 10, color: '#000000' };

function rdtOf(body: unknown[], page: Record<string, unknown> = {}): unknown {
  const parsed: unknown = JSON.parse(
    JSON.stringify({ rdtVersion: '1', page: { ...PAGE, ...page }, body }),
  );
  return parsed;
}
const text = (
  id: string,
  runs: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({ kind: 'text', id, style: STYLE, runs, ...extra });
const html = (body: unknown[], options: { assets?: AssetResolver; icons?: IconRegistry } = {}) =>
  render(rdtOf(body), { target: 'screen', ...options });

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const resolver = (assets: Record<string, { mime: string; bytes: Uint8Array }>): AssetResolver => ({
  resolve: (id) => {
    const asset = Object.hasOwn(assets, id) ? assets[id] : undefined;
    return asset === undefined
      ? undefined
      : { kind: 'bytes', mime: asset.mime, bytes: asset.bytes };
  },
});

describe('text', () => {
  it('renders runs with bound isolation, escaping and line breaks', () => {
    const result = html([
      text('t', [
        { text: 'Hello ', bound: false },
        { text: '<b>Ada</b>\nLovelace', bound: true },
        { text: '', bound: true },
      ]),
    ]);
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain(
      '<p class="ds-text ds-c0" data-ds-id="t">Hello <bdi>&lt;b&gt;Ada&lt;/b&gt;<br>Lovelace</bdi></p>',
    );
    expect(result.html).toContain('.ds-c0{font-size:10pt;color:#000000}');
    expect(result.html).not.toMatch(/<b>/);
  });
  it('escapes hostile ids, names and runs and never emits inline styles or scripts', () => {
    const hostile = '"><script>alert(1)</script><img src=x onerror=alert(1)>';
    const result = html([text(hostile, [{ text: hostile, bound: true }], { name: hostile })]);
    expect(result.html).not.toContain('<script');
    expect(result.html).not.toContain('<img');
    expect(result.html).not.toContain(' style=');
    expect(result.html).toContain('data-ds-id="&quot;&gt;&lt;script&gt;');
  });
  it('shares classes between nodes with equal styles', () => {
    const result = html([
      text('a', [{ text: 'x', bound: false }]),
      text('b', [{ text: 'y', bound: false }]),
    ]);
    expect(result.html.match(/ds-c0/g)?.length).toBe(3);
  });
  it('reports rejected style values with a pointer and keeps rendering', () => {
    const result = html([
      {
        kind: 'text',
        id: 'a',
        style: { color: 'red;background:url(x)', fontSize: 12 },
        runs: [{ text: 'x', bound: false }],
      },
    ]);
    expect(result.diagnostics).toEqual([
      {
        code: 'UNSAFE_STYLE_VALUE',
        severity: 'warning',
        message: 'style property "color" was rejected',
        path: '/body/0/style/color',
      },
    ]);
    expect(result.html).toContain('font-size:12pt');
    expect(result.html).not.toContain('url(');
  });
  it('wraps a styled run in a span with its own resolved class, nesting bdi for a bound one', () => {
    const result = html([
      text('t', [
        { text: 'Plain ', bound: false },
        { text: 'Bold', bound: false, style: { fontWeight: 'bold' } },
        { text: ' and ', bound: false },
        { text: 'Ada', bound: true, style: { color: '#ff0000' } },
      ]),
    ]);
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain('Plain <span class="ds-run');
    expect(result.html).toContain('font-weight:bold');
    expect(result.html).toContain(' and <span class="ds-run');
    expect(result.html).toContain('color:#ff0000');
    expect(result.html).toMatch(/<span class="ds-run [^"]+"><bdi>Ada<\/bdi><\/span>/);
  });
  it('never merges a styled run into an adjacent unstyled one of the same bound state', () => {
    const result = html([
      text('t', [
        { text: 'A', bound: false },
        { text: 'B', bound: false, style: { fontWeight: 'bold' } },
        { text: 'C', bound: false },
      ]),
    ]);
    expect(result.html).toContain('A<span class="ds-run');
    expect(result.html).toContain('>B</span>C');
  });
  it('reports a rejected style value on a run at its own pointer and keeps the text', () => {
    const result = html([
      text('t', [{ text: 'x', bound: false, style: { color: 'red;background:url(x)' } }]),
    ]);
    expect(result.diagnostics).toEqual([
      {
        code: 'UNSAFE_STYLE_VALUE',
        severity: 'warning',
        message: 'style property "color" was rejected',
        path: '/body/0/runs/0/style/color',
      },
    ]);
    expect(result.html).toContain('>x<');
  });
  it('still isolates a bound styled run with bdi inside a right to left document', () => {
    const result = render(
      rdtOf([text('t', [{ text: 'Ada', bound: true, style: { fontWeight: 'bold' } }])], {
        direction: 'rtl',
      }),
      { target: 'screen' },
    );
    expect(result.html).toContain('dir="rtl"');
    expect(result.html).toMatch(/<span class="ds-run [^"]+"><bdi>Ada<\/bdi><\/span>/);
  });
});

describe('containers', () => {
  it('renders stack, row, grid and section with layout properties', () => {
    const result = html([
      { kind: 'stack', id: 's', style: STYLE, gap: 4, align: 'center', children: [text('a', [])] },
      {
        kind: 'row',
        id: 'r',
        style: STYLE,
        gap: 2,
        justify: 'between',
        align: 'stretch',
        children: [text('b', [])],
      },
      {
        kind: 'grid',
        id: 'g',
        style: STYLE,
        columns: [1, '2fr', 'auto', '30%', 'bad;'],
        gap: 3,
        children: [text('c', [])],
      },
      { kind: 'section', id: 'x', style: STYLE, children: [text('d', [])] },
    ]);
    expect(result.html).toContain('display:flex;flex-direction:column;gap:4mm;align-items:center');
    expect(result.html).toContain(
      'display:flex;flex-direction:row;gap:2mm;align-items:stretch;justify-content:space-between',
    );
    expect(result.html).toContain('display:grid;grid-template-columns:1mm 2fr auto 30%;gap:3mm');
    expect(result.html).toContain('<section class="ds-section');
    expect(result.html).not.toContain('bad;');
  });
  it('applies frames only to direct children of a fixed region', () => {
    const frame = { x: 5, y: 6, w: 20, h: 10, rotate: 15, z: 2 };
    const result = html([
      {
        kind: 'fixed',
        id: 'f',
        style: STYLE,
        size: { w: 100, h: 50 },
        children: [
          text('in', [], { frame }),
          { kind: 'stack', id: 'st', style: STYLE, children: [text('deep', [], { frame })] },
        ],
      },
      text('out', [], { frame }),
    ]);
    expect(result.html).toContain('position:relative;width:100mm;height:50mm');
    expect(result.html).toContain(
      'position:absolute;left:5mm;top:6mm;width:20mm;height:10mm;transform:rotate(15deg);z-index:2',
    );
    expect(result.html.match(/position:absolute/g)?.length).toBe(1);
  });
  it('applies width, height and break settings and rejects bad values', () => {
    const result = html([
      text('a', [], {
        width: '50%',
        height: 12,
        break: { before: true, after: true, inside: 'avoid' },
      }),
      text('b', [], { width: 'calc(1px)', height: '5px' }),
    ]);
    expect(result.html).toContain(
      'width:50%;height:12mm;break-before:page;break-after:page;break-inside:avoid',
    );
    expect(result.html).not.toContain('calc(');
    expect(result.html).not.toContain('5px');
  });
  it('skips malformed and unknown nodes with warnings', () => {
    const result = html([
      null,
      5,
      { id: 'x' },
      { kind: 'bogus', id: 'y' },
      { kind: 'stack', id: 'z', style: STYLE, children: 'no' },
    ]);
    expect(result.diagnostics.map((d) => [d.code, d.path])).toEqual([
      ['INVALID_RDT', '/body/0'],
      ['INVALID_RDT', '/body/1'],
      ['INVALID_RDT', '/body/2'],
      ['INVALID_RDT', '/body/3'],
    ]);
    expect(result.html).toContain('class="ds-stack');
  });
  it('limits nesting depth', () => {
    let node: Record<string, unknown> = text('leaf', []);
    for (let i = 0; i < 100; i += 1)
      node = { kind: 'stack', id: `s${String(i)}`, style: STYLE, children: [node] };
    const result = html([node]);
    expect(result.diagnostics.some((d) => d.code === 'LIMIT_EXCEEDED')).toBe(true);
  });
});

describe('simple nodes', () => {
  it('renders dividers, shapes and page numbers with validated values', () => {
    const result = html([
      { kind: 'divider', id: 'd', style: STYLE, thickness: 2, color: '#ff0000' },
      {
        kind: 'shape',
        id: 's1',
        style: STYLE,
        shape: 'rect',
        fill: '#00ff00',
        stroke: '#000000',
        strokeWidth: 1,
        radius: 2,
      },
      { kind: 'shape', id: 's2', style: STYLE, shape: 'ellipse', fill: 'blue' },
      { kind: 'shape', id: 's3', style: STYLE, shape: 'line', stroke: 'red;x' },
      { kind: 'pageNumber', id: 'p', style: STYLE, format: 'Page {n} of {total} <b>' },
    ]);
    expect(result.html).toContain('border:0;border-top:2mm solid #ff0000');
    expect(result.html).toContain(
      'background-color:#00ff00;border:1mm solid #000000;border-radius:2mm',
    );
    expect(result.html).toContain('border-radius:50%');
    expect(result.html).toContain('border-top:0.3mm solid #000000');
    expect(result.html).toContain('Page 1 of 1 &lt;b&gt;');
    expect(result.html).not.toContain('red;x');
  });
  it('formats the screen preview number through counterStyle, decimal unchanged', () => {
    const pageNumber = (counterStyle?: string) => ({
      kind: 'pageNumber',
      id: 'p',
      style: STYLE,
      format: 'Page {n}',
      ...(counterStyle === undefined ? {} : { counterStyle }),
    });
    expect(html([pageNumber()]).html).toContain('Page 1');
    expect(html([pageNumber('decimal')]).html).toContain('Page 1');
    expect(html([pageNumber('lowerRoman')]).html).toContain('Page i');
    expect(html([pageNumber('upperRoman')]).html).toContain('Page I');
    expect(html([pageNumber('lowerAlpha')]).html).toContain('Page a');
    expect(html([pageNumber('upperAlpha')]).html).toContain('Page A');
  });
});

describe('images', () => {
  const assets = resolver({
    logo: { mime: 'image/png', bytes: PNG },
    fake: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) },
    big: { mime: 'image/png', bytes: new Uint8Array(40).fill(0) },
  });
  const image = (src: string, extra: Record<string, unknown> = {}) => ({
    kind: 'image',
    id: 'i',
    style: STYLE,
    src,
    alt: 'A "logo"',
    ...extra,
  });
  it('inlines a resolved asset as a data URI with escaped alt text', () => {
    const result = html([image('asset:logo', { fit: 'cover' })], { assets });
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain(`src="data:image/png;base64,${base64(PNG)}"`);
    expect(result.html).toContain('alt="A &quot;logo&quot;"');
    expect(result.html).toContain('object-fit:cover');
  });
  it('reports missing, mismatched, oversized and invalid assets', () => {
    const cases: [string, string][] = [
      ['asset:none', 'ASSET_NOT_FOUND'],
      ['asset:fake', 'ASSET_REJECTED'],
      ['asset:../etc/passwd', 'ASSET_REJECTED'],
      ['asset:a b', 'ASSET_REJECTED'],
      ['javascript:alert(1)', 'ASSET_REJECTED'],
      ['http://example.com/a.png', 'ASSET_REJECTED'],
      ['data:image/png;base64,AAAA', 'ASSET_REJECTED'],
    ];
    for (const [src, code] of cases) {
      const result = html([image(src)], { assets });
      expect(result.diagnostics[0]).toMatchObject({ code, path: '/body/0/src' });
      expect(result.html).not.toContain('<img');
    }
    const small = render(rdtOf([image('asset:big')]), {
      target: 'screen',
      assets,
      maxImageBytes: 10,
    });
    expect(small.diagnostics[0]?.code).toBe('ASSET_REJECTED');
    expect(html([image('asset:logo')]).diagnostics[0]?.code).toBe('ASSET_NOT_FOUND');
  });
  it('allows remote https only when the resolver allows the address', () => {
    const open: AssetResolver = {
      resolve: () => undefined,
      allowRemote: (url) => url.startsWith('https://cdn.example/'),
    };
    expect(html([image('https://cdn.example/a.png')], { assets: open }).html).toContain(
      'src="https://cdn.example/a.png"',
    );
    expect(html([image('https://evil.example/a.png')], { assets: open }).diagnostics[0]?.code).toBe(
      'ASSET_REJECTED',
    );
    expect(html([image('https://cdn.example/a"onerror="x')], { assets: open }).html).not.toContain(
      'onerror',
    );
    expect(
      html([image('https://user:pw@cdn.example/a.png')], { assets: open }).diagnostics[0]?.code,
    ).toBe('ASSET_REJECTED');
  });
  it('survives a throwing resolver and a hostile resolved url', () => {
    const throwing: AssetResolver = {
      resolve: () => {
        throw new Error('secret');
      },
    };
    const result = html([image('asset:x')], { assets: throwing });
    expect(result.diagnostics[0]?.code).toBe('ASSET_NOT_FOUND');
    expect(JSON.stringify(result.diagnostics)).not.toContain('secret');
    const hostile: AssetResolver = { resolve: () => ({ kind: 'url', url: 'javascript:alert(1)' }) };
    expect(html([image('asset:x')], { assets: hostile }).diagnostics[0]?.code).toBe(
      'ASSET_REJECTED',
    );
  });
  it('checks content signatures for every supported type', () => {
    expect(matchesMime('image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(matchesMime('image/gif', new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39]))).toBe(true);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(matchesMime('image/webp', webp)).toBe(true);
    const svg = new TextEncoder().encode(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>',
    );
    expect(matchesMime('image/svg+xml', svg)).toBe(true);
    expect(matchesMime('image/svg+xml', new TextEncoder().encode('<html><svg/></html>'))).toBe(
      false,
    );
    expect(matchesMime('text/html', svg)).toBe(false);
    expect(matchesMime('image/png', new Uint8Array([1]))).toBe(false);
  });
  it('encodes base64 like the standard', () => {
    const enc = new TextEncoder();
    expect(base64(enc.encode(''))).toBe('');
    expect(base64(enc.encode('f'))).toBe('Zg==');
    expect(base64(enc.encode('fo'))).toBe('Zm8=');
    expect(base64(enc.encode('foo'))).toBe('Zm9v');
    expect(base64(enc.encode('foobar'))).toBe('Zm9vYmFy');
    expect(
      imageSource('asset:logo', resolver({ logo: { mime: 'image/png', bytes: PNG } }), 100),
    ).toMatchObject({ ok: true });
  });
});

function readBits(symbol: QrSymbol, rows: readonly (readonly boolean[])[]): number[] {
  const bits: number[] = [];
  const size = symbol.size;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (symbol.functions[y]?.[x] !== true) bits.push(rows[y]?.[x] === true ? 1 : 0);
      }
    }
  }
  return bits;
}

function unmasked(symbol: QrSymbol): boolean[][] {
  const rows = symbol.modules.map((row) => [...row]);
  const applies = (m: number, x: number, y: number): boolean =>
    [
      (x + y) % 2 === 0,
      y % 2 === 0,
      x % 3 === 0,
      (x + y) % 3 === 0,
      (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
      ((x * y) % 2) + ((x * y) % 3) === 0,
      (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
      (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ][m] ?? false;
  for (let y = 0; y < symbol.size; y += 1) {
    for (let x = 0; x < symbol.size; x += 1) {
      if (symbol.functions[y]?.[x] !== true && applies(symbol.mask, x, y)) {
        const row = rows[y];
        if (row !== undefined) row[x] = !(row[x] ?? false);
      }
    }
  }
  return rows;
}

function decodeQr(symbol: QrSymbol): string {
  const spec = qrSpec(symbol.version, symbol.level);
  const bits = readBits(symbol, unmasked(symbol));
  const codewords: number[] = [];
  for (let i = 0; i + 7 < bits.length && codewords.length < spec.rawCodewords; i += 8) {
    codewords.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  }
  const shortLength = Math.floor(spec.rawCodewords / spec.blocks);
  const shortBlocks = spec.blocks - (spec.rawCodewords % spec.blocks);
  const lengths = Array.from(
    { length: spec.blocks },
    (_, b) => shortLength - spec.ecPerBlock + (b < shortBlocks ? 0 : 1),
  );
  const blocks: number[][] = lengths.map(() => []);
  let at = 0;
  for (let i = 0; i < Math.max(...lengths); i += 1) {
    lengths.forEach((length, b) => {
      if (i < length) blocks[b]?.push(codewords[at++] ?? 0);
    });
  }
  const checks: number[][] = lengths.map(() => []);
  for (let i = 0; i < spec.ecPerBlock; i += 1)
    checks.forEach((check) => check.push(codewords[at++] ?? 0));
  blocks.forEach((block, b) => {
    expect(reedSolomonRemainder(block, spec.ecPerBlock)).toEqual(checks[b]);
  });
  const data = blocks.flat();
  const stream = data.flatMap((byte) => Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1));
  const take = (count: number, from: number): number =>
    stream.slice(from, from + count).reduce((a, b) => (a << 1) | b, 0);
  expect(take(4, 0)).toBe(0b0100);
  const countBits = symbol.version >= 10 ? 16 : 8;
  const count = take(countBits, 4);
  const bytes = Array.from({ length: count }, (_, i) => take(8, 4 + countBits + i * 8));
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function formatBits(symbol: QrSymbol, copy: 'first' | 'second'): number {
  const m = symbol.modules;
  const s = symbol.size;
  const get = (x: number, y: number): number => (m[y]?.[x] === true ? 1 : 0);
  const coords: [number, number][] =
    copy === 'first'
      ? [
          [8, 0],
          [8, 1],
          [8, 2],
          [8, 3],
          [8, 4],
          [8, 5],
          [8, 7],
          [8, 8],
          [7, 8],
          [5, 8],
          [4, 8],
          [3, 8],
          [2, 8],
          [1, 8],
          [0, 8],
        ]
      : [
          [s - 1, 8],
          [s - 2, 8],
          [s - 3, 8],
          [s - 4, 8],
          [s - 5, 8],
          [s - 6, 8],
          [s - 7, 8],
          [s - 8, 8],
          [8, s - 7],
          [8, s - 6],
          [8, s - 5],
          [8, s - 4],
          [8, s - 3],
          [8, s - 2],
          [8, s - 1],
        ];
  return coords.reduce((acc, [x, y], i) => acc | (get(x, y) << i), 0);
}

describe('QR codes', () => {
  it('has consistent version tables', () => {
    for (const level of ['L', 'M', 'Q', 'H'] as const) {
      for (let version = 1; version <= 40; version += 1) {
        const spec = qrSpec(version, level);
        expect(spec.rawCodewords - spec.ecPerBlock * spec.blocks).toBeGreaterThan(0);
        expect(spec.alignment.length).toBe(version === 1 ? 0 : Math.floor(version / 7) + 2);
      }
    }
    expect(qrSpec(1, 'M').rawCodewords).toBe(26);
    expect(qrSpec(10, 'M').rawCodewords).toBe(346);
    expect(qrSpec(40, 'M').rawCodewords).toBe(3706);
    expect(qrSpec(7, 'M').alignment).toEqual([6, 22, 38]);
    expect(qrSpec(32, 'M').alignment).toEqual([6, 34, 60, 86, 112, 138]);
    expect(qrSpec(40, 'M').alignment).toEqual([6, 30, 58, 86, 114, 142, 170]);
    expect(gfMultiply(0x53, 0xca)).toBe(gfMultiply(0xca, 0x53));
    expect(
      reedSolomonRemainder(
        [
          0x40, 0xd2, 0x75, 0x47, 0x76, 0x17, 0x32, 0x06, 0x27, 0x26, 0x96, 0xc6, 0xc6, 0x96, 0x70,
          0xec,
        ],
        10,
      ),
    ).toEqual([0xbc, 0x2a, 0x90, 0x13, 0x6b, 0xaf, 0xef, 0xfd, 0x4b, 0xe0]);
  });
  it('encodes text that decodes back through an independent reader, across versions', () => {
    const samples = [
      'A',
      'https://example.com/verify/CERT-0042',
      'سلام دنیا',
      '日本語テキスト',
      'x'.repeat(100),
      'y'.repeat(150),
      'z'.repeat(QR_MAX_BYTES),
    ];
    for (const sample of samples) {
      const symbol = encodeQr(sample);
      expect(symbol).toBeDefined();
      if (symbol === undefined) continue;
      expect(decodeQr(symbol)).toBe(sample);
    }
  });
  it('places finder, timing, format and version patterns correctly', () => {
    for (const sample of ['A', 'x'.repeat(130)]) {
      const symbol = encodeQr(sample);
      if (symbol === undefined) throw new Error('no symbol');
      const m = symbol.modules;
      const s = symbol.size;
      const finder = (ox: number, oy: number): boolean[] => {
        const out: boolean[] = [];
        for (let y = 0; y < 7; y += 1)
          for (let x = 0; x < 7; x += 1) out.push(m[oy + y]?.[ox + x] === true);
        return out;
      };
      const expected = Array.from({ length: 49 }, (_, i) => {
        const x = i % 7;
        const y = Math.floor(i / 7);
        const edge = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        return edge !== 2;
      });
      expect(finder(0, 0)).toEqual(expected);
      expect(finder(s - 7, 0)).toEqual(expected);
      expect(finder(0, s - 7)).toEqual(expected);
      for (let i = 8; i < s - 8; i += 1) {
        expect(m[6]?.[i]).toBe(i % 2 === 0);
        expect(m[i]?.[6]).toBe(i % 2 === 0);
      }
      expect(m[s - 8]?.[8]).toBe(true);
      const first = formatBits(symbol, 'first');
      expect(first).toBe(formatBits(symbol, 'second'));
      const raw = first ^ 0x5412;
      let remainder = raw;
      for (let i = 14; i >= 10; i -= 1) if ((remainder >> i) & 1) remainder ^= 0x537 << (i - 10);
      expect(remainder).toBe(0);
      expect(raw >> 10).toBe(symbol.mask);
      if (symbol.version >= 7) {
        let bits = 0;
        for (let i = 0; i < 18; i += 1)
          bits |= (m[Math.floor(i / 3)]?.[s - 11 + (i % 3)] === true ? 1 : 0) << i;
        let rem = bits;
        for (let i = 17; i >= 12; i -= 1) if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
        expect(rem).toBe(0);
        expect(bits >> 12).toBe(symbol.version);
      }
    }
  });
  it('refuses empty and oversized values and renders an svg in a node', () => {
    expect(encodeQr('')).toBeUndefined();
    expect(encodeQr('x'.repeat(QR_MAX_BYTES + 1))).toBeUndefined();
    const result = html([
      { kind: 'qr', id: 'q', style: STYLE, value: 'https://example.com', size: 30 },
      { kind: 'qr', id: 'e', style: STYLE, value: '' },
    ]);
    expect(result.html).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ');
    expect(result.html).toContain('width:30mm;height:30mm');
    expect(result.diagnostics.map((d) => d.path)).toEqual(['/body/1/value']);
    expect(html([{ kind: 'qr', id: 'q', style: STYLE, value: '"><script>' }]).html).not.toContain(
      '<script',
    );
  });
});

describe('checkboxes', () => {
  it('renders a checkmark path only when checked is true', () => {
    const checked = html([{ kind: 'checkbox', id: 'c', style: STYLE, checked: true }]).html;
    const unchecked = html([{ kind: 'checkbox', id: 'c', style: STYLE, checked: false }]).html;
    expect(checked).toContain('<path d=');
    expect(unchecked).not.toContain('<path d=');
    expect(checked).toContain('aria-label="checked"');
    expect(unchecked).toContain('aria-label="unchecked"');
    expect(checked).toContain('<rect x="1" y="1" width="18" height="18"');
  });
  it('defaults to a 5mm box and respects an explicit width and height', () => {
    const defaultSized = html([{ kind: 'checkbox', id: 'c', style: STYLE, checked: false }]);
    expect(defaultSized.html).toContain('width:5mm;height:5mm');
    const explicit = html([
      { kind: 'checkbox', id: 'c', style: STYLE, checked: false, width: 10, height: 10 },
    ]);
    expect(explicit.html).toContain('width:10mm;height:10mm');
  });
});

describe('icons', () => {
  function registry(): IconRegistry {
    const reg = createIconRegistry();
    reg.register('check', {
      viewBox: '0 0 24 24',
      elements: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }],
    });
    reg.register('arrow', {
      viewBox: '0 0 24 24',
      elements: [{ tag: 'path', attrs: { d: 'M5 12h14' } }],
      directional: true,
    });
    return reg;
  }
  const icon = (extra: Record<string, unknown> = {}) => ({
    kind: 'icon',
    id: 'i',
    style: STYLE,
    name: 'check',
    size: 5,
    strokeWidth: 2,
    mirror: 'auto',
    ...extra,
  });

  it('renders a registered icon as inline SVG with its elements', () => {
    const result = html([icon()], { icons: registry() });
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"');
    expect(result.html).toContain('<path d="M20 6 9 17l-5-5"/>');
  });

  it('reports ICON_NOT_FOUND and renders nothing for an unregistered name', () => {
    const result = html([icon({ name: 'missing' })], { icons: registry() });
    expect(result.html).not.toContain('<svg');
    expect(result.diagnostics).toEqual([
      expect.objectContaining({ code: 'ICON_NOT_FOUND', path: '/body/0/name' }),
    ]);
  });

  it('renders nothing when no icon registry is supplied', () => {
    const result = html([icon()]);
    expect(result.html).not.toContain('<svg');
    expect(result.diagnostics).toEqual([expect.objectContaining({ code: 'ICON_NOT_FOUND' })]);
  });

  it('defaults to stroke mode with currentColor and applies color and strokeWidth', () => {
    const result = html([icon({ color: '#ff0000', strokeWidth: 3 })], { icons: registry() });
    expect(result.html).toContain('stroke="#ff0000"');
    expect(result.html).toContain('fill="none"');
    expect(result.html).toContain('stroke-width="3"');
    const noColor = html([icon()], { icons: registry() });
    expect(noColor.html).toContain('stroke="currentColor"');
  });

  it('honors fill mode when the registered icon declares it', () => {
    const reg = registry();
    reg.register('dot', {
      elements: [{ tag: 'circle', attrs: { cx: 12, cy: 12, r: 10 } }],
      mode: 'fill',
    });
    const result = html([icon({ name: 'dot', color: '#00ff00' })], { icons: reg });
    expect(result.html).toContain('fill="#00ff00"');
    expect(result.html).toContain('stroke="none"');
  });

  it('is decorative with no alt, and accessible with one', () => {
    const decorative = html([icon()], { icons: registry() });
    expect(decorative.html).toContain('aria-hidden="true"');
    const accessible = html([icon({ alt: 'Done' })], { icons: registry() });
    expect(accessible.html).toContain('role="img" aria-label="Done"');
  });

  it('mirrors only a directional icon, only when mirror is auto and the direction is rtl', () => {
    const rtlStyle = { ...STYLE, direction: 'rtl' as const };
    const ltr = html([icon({ name: 'arrow' })], { icons: registry() }).html;
    expect(ltr).not.toContain('scaleX(-1)');
    const rtl = html([icon({ name: 'arrow', style: rtlStyle })], { icons: registry() }).html;
    expect(rtl).toContain('transform:scaleX(-1)');
    const nonDirectional = html([icon({ name: 'check', style: rtlStyle })], {
      icons: registry(),
    }).html;
    expect(nonDirectional).not.toContain('scaleX(-1)');
    const never = html([icon({ name: 'arrow', mirror: 'never', style: rtlStyle })], {
      icons: registry(),
    }).html;
    expect(never).not.toContain('scaleX(-1)');
  });

  it('defaults to a 5mm box and respects an explicit width and height', () => {
    const defaultSized = html([icon()], { icons: registry() });
    expect(defaultSized.html).toContain('width:5mm;height:5mm');
    const explicit = html([icon({ width: 12, height: 12 })], { icons: registry() });
    expect(explicit.html).toContain('width:12mm;height:12mm');
  });

  it('escapes a hostile alt value', () => {
    const result = html([icon({ alt: '"><script>alert(1)</script>' })], { icons: registry() });
    expect(result.html).not.toContain('<script');
  });
});

describe('barcodes', () => {
  it('has well-formed pattern tables', () => {
    expect(CODE128_PATTERNS).toHaveLength(106);
    expect(new Set(CODE128_PATTERNS).size).toBe(106);
    for (const pattern of [...CODE128_PATTERNS, CODE128_STOP]) {
      expect(Array.from(pattern).reduce((a, d) => a + Number(d), 0)).toBe(
        pattern === CODE128_STOP ? 13 : 11,
      );
    }
    expect(Object.keys(CODE39_PATTERNS)).toHaveLength(44);
    expect(new Set(Object.values(CODE39_PATTERNS)).size).toBe(44);
    for (const pattern of Object.values(CODE39_PATTERNS))
      expect(Array.from(pattern).filter((c) => c === 'w')).toHaveLength(3);
  });
  it('encodes code 128 with a valid checksum, start and stop', () => {
    const bars = code128Bars('Hello 123');
    if (bars === undefined) throw new Error('no bars');
    const widths = bars.runs.join('');
    const values: number[] = [];
    for (let i = 0; i + 6 <= widths.length - 7; i += 6)
      values.push(CODE128_PATTERNS.indexOf(widths.slice(i, i + 6)));
    expect(values[0]).toBe(104);
    expect(widths.endsWith(CODE128_STOP)).toBe(true);
    const checksum = values.slice(1, -1).reduce((acc, v, i) => acc + v * (i + 1), 104) % 103;
    expect(values.at(-1)).toBe(checksum);
    expect(
      values
        .slice(1, -1)
        .map((v) => String.fromCharCode(v + 32))
        .join(''),
    ).toBe('Hello 123');
  });
  it('encodes code 39 and ean13 and rejects invalid values', () => {
    expect(code39Ok('ABC-123')).toBe(true);
    expect(barcodeBars('code39', 'abc')).toBeDefined();
    expect(barcodeBars('code39', 'a*b')).toBeUndefined();
    expect(barcodeBars('code39', 'a_b')).toBeUndefined();
    expect(ean13Check('400638133393')).toBe(1);
    expect(ean13Bars('4006381333931')?.modules).toBe(95);
    expect(ean13Bars('400638133393')?.modules).toBe(95);
    expect(ean13Bars('4006381333932')).toBeUndefined();
    expect(ean13Bars('12345')).toBeUndefined();
    expect(code128Bars('')).toBeUndefined();
    expect(code128Bars('é')).toBeUndefined();
    expect(code128Bars('x'.repeat(BARCODE_MAX_LENGTH + 1))).toBeUndefined();
  });
  it('renders barcode nodes and warns for values that cannot be encoded', () => {
    const result = html([
      { kind: 'barcode', id: 'a', style: STYLE, value: 'CERT-0042', format: 'code128' },
      { kind: 'barcode', id: 'b', style: STYLE, value: '123', format: 'ean13' },
      { kind: 'barcode', id: 'c', style: STYLE, value: 'x', format: 'qr' },
    ]);
    expect(result.html).toContain('class="ds-barcode');
    expect(result.diagnostics.map((d) => d.path)).toEqual(['/body/1/value', '/body/2/value']);
  });
  it('fits the symbol to its box and lets a frame size a QR code', () => {
    const result = html([
      {
        kind: 'fixed',
        id: 'f',
        style: STYLE,
        size: { w: 100, h: 50 },
        children: [
          {
            kind: 'qr',
            id: 'q',
            style: STYLE,
            value: 'hello',
            frame: { x: 1, y: 2, w: 40, h: 12 },
          },
          {
            kind: 'barcode',
            id: 'b',
            style: STYLE,
            value: 'CERT-0042',
            format: 'code128',
            frame: { x: 5, y: 6, w: 77, h: 20 },
          },
        ],
      },
    ]);
    expect(result.html).toContain(
      '.ds-barcode svg,.ds-qr svg{display:block;width:100%;height:100%}',
    );
    expect(result.html).toContain('width:40mm');
    expect(result.html).toContain('height:12mm');
    expect(result.html).not.toContain('width:25mm');
  });
  it('keeps the default size unless a frame or explicit size sets one', () => {
    const plain = html([
      { kind: 'barcode', id: 'a', style: STYLE, value: 'CERT-0042', format: 'code128' },
    ]);
    expect(plain.html).toContain('display:block;width:50mm;height:15mm');
    const framed = html([
      {
        kind: 'fixed',
        id: 'f',
        style: STYLE,
        size: { w: 100, h: 50 },
        children: [
          {
            kind: 'barcode',
            id: 'b',
            style: STYLE,
            value: 'CERT-0042',
            format: 'code128',
            frame: { x: 5, y: 6, w: 77, h: 20 },
          },
        ],
      },
    ]);
    expect(framed.html).toContain('position:absolute;left:5mm;top:6mm;width:77mm;height:20mm');
    expect(framed.html).not.toContain('width:50mm');
    expect(framed.html).not.toContain('height:15mm');
  });
});

function code39Ok(value: string): boolean {
  return barcodeBars('code39', value) !== undefined;
}

describe('determinism', () => {
  it('renders identically 100 times', () => {
    const body = [
      text('t', [{ text: 'x', bound: true }]),
      { kind: 'qr', id: 'q', style: STYLE, value: 'abc' },
    ];
    const outputs = new Set<string>();
    for (let i = 0; i < 100; i += 1) outputs.add(html(body).html);
    expect(outputs.size).toBe(1);
  });
});
