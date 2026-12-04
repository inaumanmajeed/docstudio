import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createFontRegistry, type FontRegistry } from '../../../src/index.js';

const require = createRequire(import.meta.url);

const LATIN_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const ARABIC_RANGE =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';

interface FaceSpec {
  readonly family: string;
  readonly pkg: string;
  readonly prefix: string;
  readonly subset: 'latin' | 'arabic';
  readonly weight: number;
}

const SPECS: readonly FaceSpec[] = [
  { family: 'DS Sans', pkg: 'noto-sans', prefix: 'noto-sans', subset: 'latin', weight: 400 },
  { family: 'DS Sans', pkg: 'noto-sans', prefix: 'noto-sans', subset: 'latin', weight: 700 },
  {
    family: 'DS Naskh',
    pkg: 'noto-naskh-arabic',
    prefix: 'noto-naskh-arabic',
    subset: 'arabic',
    weight: 400,
  },
  {
    family: 'DS Naskh',
    pkg: 'noto-naskh-arabic',
    prefix: 'noto-naskh-arabic',
    subset: 'arabic',
    weight: 700,
  },
  {
    family: 'DS Nastaliq',
    pkg: 'noto-nastaliq-urdu',
    prefix: 'noto-nastaliq-urdu',
    subset: 'arabic',
    weight: 400,
  },
  {
    family: 'DS Nastaliq',
    pkg: 'noto-nastaliq-urdu',
    prefix: 'noto-nastaliq-urdu',
    subset: 'arabic',
    weight: 700,
  },
];

function load(spec: FaceSpec): Uint8Array {
  const pkgJson = require.resolve(`@fontsource/${spec.pkg}/package.json`);
  const file = `${spec.prefix}-${spec.subset}-${String(spec.weight)}-normal.woff2`;
  return new Uint8Array(readFileSync(join(dirname(pkgJson), 'files', file)));
}

export function buildFontRegistry(): FontRegistry {
  const registry = createFontRegistry();
  for (const spec of SPECS) {
    const problem = registry.register({
      family: spec.family,
      weight: spec.weight,
      style: 'normal',
      format: 'woff2',
      data: load(spec),
      unicodeRange: spec.subset === 'latin' ? LATIN_RANGE : ARABIC_RANGE,
    });
    if (problem !== undefined) throw new Error(`${spec.family}: ${problem.message}`);
  }
  return registry;
}
