import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { compile, type CompileOptions, type Rdt } from '../../src/core/index.js';
import { createFontRegistry, type FontRegistry } from '../../src/render/index.js';
import {
  createPdfService,
  launchPlaywright,
  type PdfService,
  type ServiceLimits,
} from '../../src/server/index.js';

const require = createRequire(import.meta.url);

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const ARABIC =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';

function fontFile(pkg: string, file: string): Uint8Array {
  const manifest = require.resolve(`@fontsource/${pkg}/package.json`);
  return new Uint8Array(readFileSync(join(dirname(manifest), 'files', file)));
}

export const FONT_STACK = 'Noto Sans, Noto Naskh Arabic';

export function testFonts(): FontRegistry {
  const registry = createFontRegistry();
  for (const weight of [400, 700]) {
    const sans = registry.register({
      family: 'Noto Sans',
      format: 'woff2',
      weight,
      data: fontFile('noto-sans', `noto-sans-latin-${String(weight)}-normal.woff2`),
      unicodeRange: LATIN,
    });
    const naskh = registry.register({
      family: 'Noto Naskh Arabic',
      format: 'woff2',
      weight,
      data: fontFile(
        'noto-naskh-arabic',
        `noto-naskh-arabic-arabic-${String(weight)}-normal.woff2`,
      ),
      unicodeRange: ARABIC,
    });
    if (sans !== undefined || naskh !== undefined) throw new Error('font registration failed');
  }
  return registry;
}

export function createTestService(limits: Partial<ServiceLimits> = {}): PdfService {
  return createPdfService({
    launchBrowser: () => launchPlaywright(),
    fonts: testFonts(),
    limits,
  });
}

export function compileTree(options: CompileOptions): Rdt {
  const result = compile({
    ...options,
    config: {
      style: { fontFamily: FONT_STACK },
      ...(isRecord(options.config) ? options.config : {}),
    },
  });
  if (result.tree === undefined || !result.ok)
    throw new Error(JSON.stringify(result.diagnostics.slice(0, 3)));
  return result.tree;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function pdfOf(
  service: PdfService,
  rdt: Rdt,
  options: { title?: string } = {},
): Promise<Buffer> {
  const result = await service.render({ rdt, options });
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return Buffer.from(result.pdf);
}
