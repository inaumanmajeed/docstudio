export type QrLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrOptions {
  readonly level?: QrLevel;
  readonly mask?: number;
}

export interface QrSymbol {
  readonly version: number;
  readonly level: QrLevel;
  readonly size: number;
  readonly mask: number;
  readonly modules: readonly (readonly boolean[])[];
  readonly functions: readonly (readonly boolean[])[];
}

export interface QrVersionSpec {
  readonly version: number;
  readonly rawCodewords: number;
  readonly ecPerBlock: number;
  readonly blocks: number;
  readonly alignment: readonly number[];
}

const EC_PER_BLOCK: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30,
    26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  M: [
    10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
  Q: [
    13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30,
    30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  H: [
    17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
};

const BLOCK_COUNT: Readonly<Record<QrLevel, readonly number[]>> = {
  L: [
    1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15,
    16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
  ],
  M: [
    1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
    26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
  ],
  Q: [
    1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34,
    35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
  ],
  H: [
    1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37,
    40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
  ],
};

const FORMAT_LEVEL_BITS: Readonly<Record<QrLevel, number>> = { L: 1, M: 0, Q: 3, H: 2 };

const MAX_VERSION = 40;

function alignmentPositions(version: number): readonly number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const positions = [6];
  for (let position = version * 4 + 10; positions.length < count; position -= step) {
    positions.splice(1, 0, position);
  }
  return positions;
}

function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const count = Math.floor(version / 7) + 2;
    result -= (25 * count - 10) * count - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

export function qrSpec(version: number, level: QrLevel): QrVersionSpec {
  return {
    version,
    rawCodewords: Math.floor(rawDataModules(version) / 8),
    ecPerBlock: EC_PER_BLOCK[level][version - 1] ?? 0,
    blocks: BLOCK_COUNT[level][version - 1] ?? 1,
    alignment: alignmentPositions(version),
  };
}

export const QR_MAX_BYTES = 2331;

const GF_EXP: number[] = [];
const GF_LOG: number[] = new Array<number>(256).fill(0);
(() => {
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP.push(value);
    GF_LOG[value] = i;
    value <<= 1;
    if (value >= 256) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP.push(GF_EXP[i - 255] ?? 0);
})();

export function gfMultiply(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0)] ?? 0;
}

function generator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ (poly[j] ?? 0);
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMultiply(poly[j] ?? 0, GF_EXP[i] ?? 0);
    }
    poly = next;
  }
  return poly;
}

export function reedSolomonRemainder(data: readonly number[], degree: number): number[] {
  const gen = generator(degree);
  const remainder = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ (remainder.shift() ?? 0);
    remainder.push(0);
    for (let i = 0; i < degree; i += 1) {
      remainder[i] = (remainder[i] ?? 0) ^ gfMultiply(gen[i + 1] ?? 0, factor);
    }
  }
  return remainder;
}

function utf8(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const raw = char.codePointAt(0) ?? 0;
    const code = raw >= 0xd800 && raw <= 0xdfff ? 0xfffd : raw;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000)
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
  }
  return bytes;
}

function dataCodewords(spec: QrVersionSpec): number {
  return spec.rawCodewords - spec.ecPerBlock * spec.blocks;
}

function countBits(version: number): number {
  return version >= 10 ? 16 : 8;
}

function pickSpec(byteCount: number, level: QrLevel): QrVersionSpec | undefined {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    const spec = qrSpec(version, level);
    if (4 + countBits(version) + byteCount * 8 <= dataCodewords(spec) * 8) return spec;
  }
  return undefined;
}

function pushBits(bits: number[], value: number, count: number): void {
  for (let i = count - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function buildData(bytes: readonly number[], spec: QrVersionSpec): number[] {
  const capacityBits = dataCodewords(spec) * 8;
  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, countBits(spec.version));
  for (const byte of bytes) pushBits(bits, byte, 8);
  pushBits(bits, 0, Math.min(4, capacityBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | (bits[i + j] ?? 0);
    codewords.push(value);
  }
  for (let pad = 0xec; codewords.length < dataCodewords(spec); pad ^= 0xec ^ 0x11)
    codewords.push(pad);
  return codewords;
}

function interleave(data: readonly number[], spec: QrVersionSpec): number[] {
  const shortLength = Math.floor(spec.rawCodewords / spec.blocks);
  const shortBlocks = spec.blocks - (spec.rawCodewords % spec.blocks);
  const blocks: number[][] = [];
  const checks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b += 1) {
    const length = shortLength - spec.ecPerBlock + (b < shortBlocks ? 0 : 1);
    const block = data.slice(offset, offset + length);
    offset += length;
    blocks.push(block);
    checks.push(reedSolomonRemainder(block, spec.ecPerBlock));
  }
  const result: number[] = [];
  const longest = Math.max(...blocks.map((block) => block.length));
  for (let i = 0; i < longest; i += 1) {
    for (const block of blocks) {
      const value = block[i];
      if (value !== undefined) result.push(value);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i += 1) {
    for (const check of checks) result.push(check[i] ?? 0);
  }
  return result;
}

class Matrix {
  readonly modules: boolean[][];
  readonly functions: boolean[][];

  constructor(readonly size: number) {
    this.modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    this.functions = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  }

  set(x: number, y: number, dark: boolean): void {
    const row = this.modules[y];
    const flag = this.functions[y];
    if (row !== undefined && flag !== undefined && x >= 0 && x < this.size) {
      row[x] = dark;
      flag[x] = true;
    }
  }

  get(x: number, y: number): boolean {
    return this.modules[y]?.[x] ?? false;
  }
}

function bit(value: number, index: number): boolean {
  return ((value >>> index) & 1) !== 0;
}

function drawFinder(matrix: Matrix, cx: number, cy: number): void {
  for (let dy = -4; dy <= 4; dy += 1) {
    for (let dx = -4; dx <= 4; dx += 1) {
      const distance = Math.max(Math.abs(dx), Math.abs(dy));
      const x = cx + dx;
      const y = cy + dy;
      if (x >= 0 && x < matrix.size && y >= 0 && y < matrix.size) {
        matrix.set(x, y, distance !== 2 && distance !== 4);
      }
    }
  }
}

function drawAlignment(matrix: Matrix, cx: number, cy: number): void {
  for (let dy = -2; dy <= 2; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      matrix.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

function drawFormat(matrix: Matrix, level: QrLevel, mask: number): void {
  const data = (FORMAT_LEVEL_BITS[level] << 3) | mask;
  let remainder = data;
  for (let i = 0; i < 10; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  const bits = ((data << 10) | remainder) ^ 0x5412;
  const size = matrix.size;
  for (let i = 0; i <= 5; i += 1) matrix.set(8, i, bit(bits, i));
  matrix.set(8, 7, bit(bits, 6));
  matrix.set(8, 8, bit(bits, 7));
  matrix.set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i += 1) matrix.set(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i += 1) matrix.set(size - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i += 1) matrix.set(8, size - 15 + i, bit(bits, i));
  matrix.set(8, size - 8, true);
}

function drawVersion(matrix: Matrix, version: number): void {
  if (version < 7) return;
  let remainder = version;
  for (let i = 0; i < 12; i += 1) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
  const bits = (version << 12) | remainder;
  for (let i = 0; i < 18; i += 1) {
    const dark = bit(bits, i);
    const a = matrix.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    matrix.set(a, b, dark);
    matrix.set(b, a, dark);
  }
}

function drawFunctionPatterns(matrix: Matrix, spec: QrVersionSpec, level: QrLevel): void {
  const size = matrix.size;
  for (let i = 0; i < size; i += 1) {
    matrix.set(6, i, i % 2 === 0);
    matrix.set(i, 6, i % 2 === 0);
  }
  drawFinder(matrix, 3, 3);
  drawFinder(matrix, size - 4, 3);
  drawFinder(matrix, 3, size - 4);
  const positions = spec.alignment;
  const last = positions.length - 1;
  positions.forEach((py, i) => {
    positions.forEach((px, j) => {
      const corner = (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
      if (!corner) drawAlignment(matrix, px, py);
    });
  });
  drawFormat(matrix, level, 0);
  drawVersion(matrix, spec.version);
}

function drawCodewords(matrix: Matrix, codewords: readonly number[]): void {
  const size = matrix.size;
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (matrix.functions[y]?.[x] !== true && index < codewords.length * 8) {
          const row = matrix.modules[y];
          if (row !== undefined) row[x] = bit(codewords[index >>> 3] ?? 0, 7 - (index & 7));
          index += 1;
        }
      }
    }
  }
}

function maskApplies(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function applyMask(matrix: Matrix, mask: number): void {
  for (let y = 0; y < matrix.size; y += 1) {
    for (let x = 0; x < matrix.size; x += 1) {
      const row = matrix.modules[y];
      if (row !== undefined && matrix.functions[y]?.[x] !== true && maskApplies(mask, x, y)) {
        row[x] = !(row[x] ?? false);
      }
    }
  }
}

function lineRunPenalty(line: readonly boolean[]): number {
  let penalty = 0;
  let run = 1;
  for (let i = 1; i <= line.length; i += 1) {
    if (i < line.length && line[i] === line[i - 1]) {
      run += 1;
    } else {
      if (run >= 5) penalty += 3 + (run - 5);
      run = 1;
    }
  }
  const text = line.map((dark) => (dark ? '1' : '0')).join('');
  for (const pattern of ['10111010000', '00001011101']) {
    let at = text.indexOf(pattern);
    while (at >= 0) {
      penalty += 40;
      at = text.indexOf(pattern, at + 1);
    }
  }
  return penalty;
}

function penalty(matrix: Matrix): number {
  const size = matrix.size;
  let total = 0;
  let dark = 0;
  for (let y = 0; y < size; y += 1) {
    const row = matrix.modules[y] ?? [];
    total += lineRunPenalty(row);
    dark += row.filter(Boolean).length;
    for (let x = 0; x < size - 1 && y < size - 1; x += 1) {
      const c = matrix.get(x, y);
      if (
        c === matrix.get(x + 1, y) &&
        c === matrix.get(x, y + 1) &&
        c === matrix.get(x + 1, y + 1)
      ) {
        total += 3;
      }
    }
  }
  for (let x = 0; x < size; x += 1) {
    total += lineRunPenalty(matrix.modules.map((row) => row[x] ?? false));
  }
  const cells = size * size;
  total += (Math.ceil(Math.abs(dark * 20 - cells * 10) / cells) - 1) * 10;
  return total;
}

export function encodeQr(text: string, options: QrOptions = {}): QrSymbol | undefined {
  const level = options.level ?? 'M';
  const bytes = utf8(text);
  if (bytes.length === 0) return undefined;
  const spec = pickSpec(bytes.length, level);
  if (spec === undefined) return undefined;
  const codewords = interleave(buildData(bytes, spec), spec);
  const size = spec.version * 4 + 17;
  const matrix = new Matrix(size);
  drawFunctionPatterns(matrix, spec, level);
  drawCodewords(matrix, codewords);
  let best = 0;
  if (options.mask !== undefined && Number.isInteger(options.mask)) {
    best = Math.min(7, Math.max(0, options.mask));
  } else {
    let bestPenalty = Number.POSITIVE_INFINITY;
    for (let mask = 0; mask < 8; mask += 1) {
      applyMask(matrix, mask);
      drawFormat(matrix, level, mask);
      const score = penalty(matrix);
      if (score < bestPenalty) {
        best = mask;
        bestPenalty = score;
      }
      applyMask(matrix, mask);
    }
  }
  applyMask(matrix, best);
  drawFormat(matrix, level, best);
  return {
    version: spec.version,
    level,
    size,
    mask: best,
    modules: matrix.modules,
    functions: matrix.functions,
  };
}

export function qrSvg(symbol: QrSymbol, label: string): string {
  const quiet = 4;
  const full = symbol.size + quiet * 2;
  let path = '';
  for (let y = 0; y < symbol.size; y += 1) {
    const row = symbol.modules[y] ?? [];
    let x = 0;
    while (x < symbol.size) {
      if (row[x] === true) {
        let end = x;
        while (end < symbol.size && row[end] === true) end += 1;
        path += `M${String(x + quiet)} ${String(y + quiet)}h${String(end - x)}v1h-${String(end - x)}z`;
        x = end;
      } else {
        x += 1;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${String(full)} ${String(full)}" role="img" aria-label="${label}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet"><rect width="${String(full)}" height="${String(full)}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
