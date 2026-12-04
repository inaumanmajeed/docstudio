import { createDiagnostic, type Diagnostic } from '../core/index.js';
import { base64 } from './assets.js';
import { finiteWithin, formatNumber, oneOf } from './css-values.js';

export type FontFormat = 'woff2' | 'woff' | 'truetype' | 'opentype';

export interface FontFace {
  readonly family: string;
  readonly weight?: number;
  readonly style?: 'normal' | 'italic';
  readonly format: FontFormat;
  readonly data: Uint8Array;
  readonly unicodeRange?: string;
}

export interface FontRegistry {
  register(face: FontFace): Diagnostic | undefined;
  faces(): readonly FontFace[];
}

export const MAX_FONT_BYTES = 8 * 1024 * 1024;
const FAMILY = /^[A-Za-z0-9 _-]{1,64}$/;
const RANGE =
  /^U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?(,\s?U\+[0-9A-Fa-f?]{1,6}(-[0-9A-Fa-f]{1,6})?){0,200}$/;
const MIME: Readonly<Record<FontFormat, string>> = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  truetype: 'font/ttf',
  opentype: 'font/otf',
};

function startsWith(data: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((value, index) => data[index] === value);
}

function signatureMatches(format: FontFormat, data: Uint8Array): boolean {
  switch (format) {
    case 'woff2':
      return startsWith(data, [0x77, 0x4f, 0x46, 0x32]);
    case 'woff':
      return startsWith(data, [0x77, 0x4f, 0x46, 0x46]);
    case 'truetype':
      return (
        startsWith(data, [0x00, 0x01, 0x00, 0x00]) || startsWith(data, [0x74, 0x72, 0x75, 0x65])
      );
    case 'opentype':
      return startsWith(data, [0x4f, 0x54, 0x54, 0x4f]);
  }
}

function problem(message: string): Diagnostic {
  return createDiagnostic('FONT_REJECTED', 'error', message, '');
}

export function createFontRegistry(): FontRegistry {
  const faces: FontFace[] = [];
  return {
    register(face): Diagnostic | undefined {
      if (!FAMILY.test(face.family)) return problem('the font family name is not valid');
      if (oneOf(face.format, ['woff2', 'woff', 'truetype', 'opentype'] as const) === undefined) {
        return problem('the font format is not supported');
      }
      if (face.weight !== undefined && finiteWithin(face.weight, 1, 1000) === undefined) {
        return problem('the font weight is not valid');
      }
      if (
        face.style !== undefined &&
        oneOf(face.style, ['normal', 'italic'] as const) === undefined
      ) {
        return problem('the font style is not valid');
      }
      if (face.unicodeRange !== undefined && !RANGE.test(face.unicodeRange)) {
        return problem('the unicode range is not valid');
      }
      if (face.data.length === 0 || face.data.length > MAX_FONT_BYTES) {
        return problem(`the font data is empty or larger than ${String(MAX_FONT_BYTES)} bytes`);
      }
      if (!signatureMatches(face.format, face.data))
        return problem('the font data does not match its format');
      faces.push(face);
      return undefined;
    },
    faces: () => faces,
  };
}

export function fontFaceCss(
  registry: FontRegistry | undefined,
  families: ReadonlySet<string>,
): string {
  if (registry === undefined) return '';
  let css = '';
  for (const face of registry.faces()) {
    if (!families.has(face.family)) continue;
    const range = face.unicodeRange === undefined ? '' : `;unicode-range:${face.unicodeRange}`;
    css += `@font-face{font-family:"${face.family}";font-style:${face.style ?? 'normal'};font-weight:${formatNumber(face.weight ?? 400)};font-display:block;src:url(data:${MIME[face.format]};base64,${base64(face.data)}) format("${face.format}")${range}}`;
  }
  return css;
}

export interface FontPreload {
  readonly family: string;
  readonly weight: number;
  readonly style: 'normal' | 'italic';
  readonly sample: string;
}

const VISIBLE = /^[\p{L}\p{N}\p{P}\p{S}]$/u;
const SAMPLE_SCAN_LIMIT = 4096;
const FALLBACK_SAMPLE = '.';

function rangeBounds(range: string): readonly [number, number] | undefined {
  const match = /^U\+([0-9A-Fa-f?]{1,6})(?:-([0-9A-Fa-f]{1,6}))?$/.exec(range.trim());
  if (match === null) return undefined;
  const first = match[1] ?? '';
  const low = Number.parseInt(first.replaceAll('?', '0'), 16);
  const high =
    match[2] === undefined
      ? Number.parseInt(first.replaceAll('?', 'F'), 16)
      : Number.parseInt(match[2], 16);
  return Number.isFinite(low) && Number.isFinite(high) && low <= high ? [low, high] : undefined;
}

export function sampleCharacter(unicodeRange: string | undefined): string {
  if (unicodeRange === undefined) return FALLBACK_SAMPLE;
  for (const part of unicodeRange.split(',')) {
    const bounds = rangeBounds(part);
    if (bounds === undefined) continue;
    const [low, high] = bounds;
    const last = Math.min(high, 0x10ffff, low + SAMPLE_SCAN_LIMIT);
    for (let code = Math.max(low, 0x21); code <= last; code += 1) {
      const character = String.fromCodePoint(code);
      if (VISIBLE.test(character)) return character;
    }
  }
  return FALLBACK_SAMPLE;
}

export function preloadFaces(
  registry: FontRegistry | undefined,
  families: ReadonlySet<string>,
): readonly FontPreload[] {
  const result: FontPreload[] = [];
  const registered = new Set<string>();
  const seen = new Set<string>();
  for (const face of registry?.faces() ?? []) {
    if (!families.has(face.family)) continue;
    registered.add(face.family);
    const entry: FontPreload = {
      family: face.family,
      weight: face.weight ?? 400,
      style: face.style ?? 'normal',
      sample: sampleCharacter(face.unicodeRange),
    };
    const key = `${entry.family}|${String(entry.weight)}|${entry.style}|${entry.sample}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  for (const family of families) {
    if (!registered.has(family)) {
      result.push({ family, weight: 400, style: 'normal', sample: FALLBACK_SAMPLE });
    }
  }
  return result;
}
