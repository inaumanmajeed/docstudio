import { spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { loadPdf, pageText } from '../../lib/pdf-inspect.js';

export async function extractWithPdfjs(bytes: Buffer): Promise<string[]> {
  const pdf = await loadPdf(bytes);
  const pages: string[] = [];
  for (let page = 1; page <= pdf.pageCount; page += 1) {
    pages.push(await pageText(pdf, page));
  }
  return pages;
}

const MUPDF_SCRIPT = [
  'import sys, json, pymupdf',
  'doc = pymupdf.open(sys.argv[1])',
  'print(json.dumps([page.get_text("text") for page in doc]))',
].join('\n');

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function extractWithMupdf(pdfPath: string): string[] | undefined {
  const run = spawnSync('python3', ['-W', 'ignore', '-c', MUPDF_SCRIPT, pdfPath], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) return undefined;
  const parsed: unknown = JSON.parse(run.stdout);
  return isStringArray(parsed) ? parsed : undefined;
}

export interface ToUnicodeStats {
  readonly streams: number;
  readonly mappings: number;
  readonly multiCodePoint: number;
  readonly presentationForms: number;
  readonly baseArabic: number;
  readonly examples: string[];
}

function decodeUtf16(hex: string): number[] {
  const points: number[] = [];
  for (let index = 0; index + 4 <= hex.length; index += 4) {
    const unit = Number.parseInt(hex.slice(index, index + 4), 16);
    const next = Number.parseInt(hex.slice(index + 4, index + 8), 16);
    if (unit >= 0xd800 && unit <= 0xdbff && !Number.isNaN(next)) {
      points.push(0x10000 + ((unit - 0xd800) << 10) + (next - 0xdc00));
      index += 4;
    } else {
      points.push(unit);
    }
  }
  return points;
}

function inflateOrUndefined(chunk: Buffer): string | undefined {
  try {
    return inflateSync(chunk).toString('latin1');
  } catch (error) {
    if (error instanceof Error) return undefined;
    throw error;
  }
}

export function scanToUnicode(bytes: Buffer): ToUnicodeStats {
  const text = bytes.toString('latin1');
  let streams = 0;
  let mappings = 0;
  let multi = 0;
  let presentation = 0;
  let base = 0;
  const examples: string[] = [];
  const tally = (gid: string, points: number[]): void => {
    mappings += 1;
    if (points.length > 1) {
      multi += 1;
      if (examples.length < 6) {
        examples.push(
          `gid ${gid} -> ${points.map((p) => `U+${p.toString(16).toUpperCase()}`).join(' ')}`,
        );
      }
    }
    for (const point of points) {
      if ((point >= 0xfb50 && point <= 0xfdff) || (point >= 0xfe70 && point <= 0xfeff)) {
        presentation += 1;
      } else if (point >= 0x600 && point <= 0x6ff) {
        base += 1;
      }
    }
  };
  let cursor = 0;
  while (cursor < text.length) {
    const start = text.indexOf('stream', cursor);
    if (start === -1) break;
    const dataStart = text[start + 6] === '\r' ? start + 8 : start + 7;
    const end = text.indexOf('endstream', dataStart);
    if (end === -1) break;
    cursor = end + 9;
    const body = inflateOrUndefined(bytes.subarray(dataStart, end));
    if (body === undefined || !body.includes('begincmap')) continue;
    streams += 1;
    for (const block of body.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
      for (const pair of (block[1] ?? '').matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
        tally(pair[1] ?? '', decodeUtf16(pair[2] ?? ''));
      }
    }
    for (const block of body.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const triple of (block[1] ?? '').matchAll(
        /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g,
      )) {
        const low = Number.parseInt(triple[1] ?? '0', 16);
        const high = Number.parseInt(triple[2] ?? '0', 16);
        const first = decodeUtf16(triple[3] ?? '');
        for (let gid = low; gid <= Math.min(high, low + 4096); gid += 1) {
          const lead = first[0];
          tally(
            gid.toString(16),
            lead === undefined ? [] : [lead + (gid - low), ...first.slice(1)],
          );
        }
      }
    }
  }
  return {
    streams,
    mappings,
    multiCodePoint: multi,
    presentationForms: presentation,
    baseArabic: base,
    examples,
  };
}
