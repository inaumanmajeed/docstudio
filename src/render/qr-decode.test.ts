import jsqr from 'jsqr';
import qrcode from 'qrcode-generator';
import { describe, expect, it } from 'vitest';
import { encodeQr, qrSvg, type QrLevel, type QrSymbol } from './qr.js';

const decode = typeof jsqr === 'function' ? jsqr : jsqr.default;
const SCANNER_CANNOT_READ_VALID_SYMBOL = new Set(['L:23']);

type TypeNumber = Parameters<typeof qrcode>[0];
const TYPE_NUMBERS: readonly TypeNumber[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
  28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
];

function oracleFor(version: number, level: QrLevel): ReturnType<typeof qrcode> {
  const typeNumber = TYPE_NUMBERS.find((candidate) => candidate === version);
  if (typeNumber === undefined) throw new Error(`no version ${String(version)}`);
  return qrcode(typeNumber, level);
}
const LEVELS: readonly QrLevel[] = ['L', 'M', 'Q', 'H'];

const CAPACITY: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858,
    929, 1003, 1091, 1171, 1273, 1367, 1465, 1528, 1628, 1732, 1840, 1952, 2068, 2188, 2303, 2431,
    2563, 2699, 2809, 2953,
  ],
  M: [
    14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666,
    711, 779, 857, 911, 997, 1059, 1125, 1190, 1264, 1370, 1452, 1538, 1628, 1722, 1809, 1911, 1989,
    2099, 2213, 2331,
  ],
  Q: [
    11, 20, 32, 46, 60, 74, 86, 108, 130, 151, 177, 203, 241, 258, 292, 322, 364, 394, 442, 482,
    509, 565, 611, 661, 715, 751, 805, 868, 908, 982, 1030, 1112, 1168, 1228, 1283, 1351, 1423,
    1499, 1579, 1663,
  ],
  H: [
    7, 14, 24, 34, 44, 58, 64, 84, 98, 119, 137, 155, 177, 194, 220, 250, 280, 310, 338, 382, 403,
    439, 461, 511, 535, 593, 625, 658, 698, 742, 790, 842, 898, 958, 983, 1051, 1093, 1139, 1219,
    1273,
  ],
};

function sample(length: number, seed: number): string {
  let state = seed >>> 0;
  let text = '';
  for (let i = 0; i < length; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    text += String.fromCharCode(33 + ((state >>> 16) % 94));
  }
  return text;
}

const SCALE = 4;
const QUIET = 4;

function imageOf(symbol: QrSymbol): { data: Uint8ClampedArray; width: number } {
  const modules = symbol.size + QUIET * 2;
  const width = modules * SCALE;
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let y = 0; y < symbol.size; y += 1) {
    for (let x = 0; x < symbol.size; x += 1) {
      if (symbol.modules[y]?.[x] !== true) continue;
      for (let dy = 0; dy < SCALE; dy += 1) {
        for (let dx = 0; dx < SCALE; dx += 1) {
          const at = (((y + QUIET) * SCALE + dy) * width + (x + QUIET) * SCALE + dx) * 4;
          data[at] = 0;
          data[at + 1] = 0;
          data[at + 2] = 0;
        }
      }
    }
  }
  return { data, width };
}

function scan(symbol: QrSymbol): Uint8Array | undefined {
  const { data, width } = imageOf(symbol);
  const found = decode(data, width, width, { inversionAttempts: 'dontInvert' });
  return found === null ? undefined : Uint8Array.from(found.binaryData);
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function symbolOf(text: string, level?: QrLevel, mask?: number): QrSymbol {
  const symbol = encodeQr(text, {
    ...(level === undefined ? {} : { level }),
    ...(mask === undefined ? {} : { mask }),
  });
  if (symbol === undefined) throw new Error(`no symbol for ${String(text.length)} bytes`);
  return symbol;
}

describe('QR symbols read by an independent scanner', () => {
  for (const level of LEVELS) {
    it(`reads a symbol of every version at the full capacity of level ${level}`, () => {
      CAPACITY[level].forEach((capacity, index) => {
        const version = index + 1;
        const text = sample(capacity, version * 31 + level.charCodeAt(0));
        const symbol = symbolOf(text, level);
        expect(symbol.version, `${level} version ${String(version)}`).toBe(version);
        expect(symbol.size).toBe(version * 4 + 17);
        if (SCANNER_CANNOT_READ_VALID_SYMBOL.has(`${level}:${String(version)}`)) return;
        const read = scan(symbol);
        expect(read, `${level} version ${String(version)}`).toEqual(bytesOf(text));
      });
    }, 120_000);

    it(`matches an independent encoder module for module at every version of level ${level}`, () => {
      CAPACITY[level].forEach((capacity, index) => {
        const version = index + 1;
        const text = sample(capacity, version * 17 + level.charCodeAt(0));
        const oracle = oracleFor(version, level);
        oracle.addData(text, 'Byte');
        oracle.make();
        expect(oracle.getModuleCount()).toBe(version * 4 + 17);
        const matching = [0, 1, 2, 3, 4, 5, 6, 7].filter((mask) => {
          const mine = symbolOf(text, level, mask);
          return mine.modules.every((row, y) =>
            row.every((dark, x) => dark === oracle.isDark(y, x)),
          );
        });
        expect(matching.length, `${level} version ${String(version)}`).toBeGreaterThan(0);
      });
    }, 240_000);

    it(`moves to the next version one byte past the capacity of level ${level}`, () => {
      CAPACITY[level].forEach((capacity, index) => {
        const next = encodeQr(sample(capacity + 1, 7), { level });
        if (index === CAPACITY[level].length - 1) expect(next).toBeUndefined();
        else expect(next?.version, `${level} version ${String(index + 1)}`).toBe(index + 2);
      });
    });
  }

  it('reads every mask pattern at several versions and levels', () => {
    for (const version of [1, 2, 6, 7, 14, 27, 40]) {
      for (const level of LEVELS) {
        const capacity = CAPACITY[level][version - 1] ?? 1;
        const text = sample(Math.max(1, capacity - 3), version);
        for (let mask = 0; mask < 8; mask += 1) {
          const symbol = symbolOf(text, level, mask);
          expect(symbol.mask).toBe(mask);
          expect(scan(symbol), `v${String(version)} ${level} mask ${String(mask)}`).toEqual(
            bytesOf(text),
          );
        }
      }
    }
  }, 120_000);

  it('keeps level M as the default', () => {
    const a = symbolOf('https://example.com/verify/CERT-0042');
    const b = symbolOf('https://example.com/verify/CERT-0042', 'M');
    expect(a.modules).toEqual(b.modules);
  });

  it('encodes multi byte text, including text that needs the largest versions', () => {
    const texts = [
      'سلام دنیا',
      'مرحبا بالعالم',
      '日本語テキスト',
      'Ünïcödé ✓',
      '😀 emoji 🎉',
      'é'.repeat(900),
      'سلام'.repeat(250),
    ];
    for (const text of texts) {
      expect(scan(symbolOf(text)), text.slice(0, 12)).toEqual(bytesOf(text));
    }
  });

  it('replaces a lone surrogate with the replacement character instead of invalid bytes', () => {
    const symbol = symbolOf('a\ud800b');
    expect(scan(symbol)).toEqual(bytesOf('a�b'));
  });

  it('refuses empty text and text past the largest capacity of each level', () => {
    expect(encodeQr('')).toBeUndefined();
    for (const level of LEVELS) {
      const max = CAPACITY[level][39] ?? 0;
      expect(encodeQr('x'.repeat(max + 1), { level })).toBeUndefined();
    }
  });

  it('encodes the largest symbol within a practical time', () => {
    const text = sample(2953, 3);
    const started = performance.now();
    const symbol = symbolOf(text, 'L');
    expect(performance.now() - started).toBeLessThan(2000);
    expect(symbol.version).toBe(40);
  });

  it('draws the standard four module quiet zone around the symbol', () => {
    const symbol = symbolOf('quiet');
    const svg = qrSvg(symbol, 'quiet');
    const full = symbol.size + 8;
    expect(svg).toContain(`viewBox="0 0 ${String(full)} ${String(full)}"`);
    expect(svg).toContain(`M4 4h`);
  });
});
