import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

const LATIN_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const ARABIC_RANGE =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0898-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';

export type FontFamilyName = 'DS Sans' | 'DS Sans Arabic' | 'DS Naskh' | 'DS Nastaliq';

interface FaceSpec {
  readonly family: FontFamilyName;
  readonly pkg: string;
  readonly file: string;
  readonly weight: number;
  readonly range: string;
}

function faces(
  family: FontFamilyName,
  pkg: string,
  prefix: string,
  weights: readonly number[],
  subsets: readonly ('latin' | 'arabic')[],
): FaceSpec[] {
  const result: FaceSpec[] = [];
  for (const weight of weights) {
    for (const subset of subsets) {
      result.push({
        family,
        pkg,
        file: `${prefix}-${subset}-${String(weight)}-normal.woff2`,
        weight,
        range: subset === 'latin' ? LATIN_RANGE : ARABIC_RANGE,
      });
    }
  }
  return result;
}

const FACE_SPECS: readonly FaceSpec[] = [
  ...faces('DS Sans', 'noto-sans', 'noto-sans', [400, 700], ['latin']),
  ...faces(
    'DS Sans Arabic',
    'noto-sans-arabic',
    'noto-sans-arabic',
    [400, 700],
    ['latin', 'arabic'],
  ),
  ...faces('DS Naskh', 'noto-naskh-arabic', 'noto-naskh-arabic', [400, 700], ['latin', 'arabic']),
  ...faces(
    'DS Nastaliq',
    'noto-nastaliq-urdu',
    'noto-nastaliq-urdu',
    [400, 700],
    ['latin', 'arabic'],
  ),
];

const cache = new Map<string, string>();

function dataUri(spec: FaceSpec): string {
  const key = `${spec.pkg}/${spec.file}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const pkgJson = require.resolve(`@fontsource/${spec.pkg}/package.json`);
  const bytes = readFileSync(join(dirname(pkgJson), 'files', spec.file));
  const uri = `data:font/woff2;base64,${bytes.toString('base64')}`;
  cache.set(key, uri);
  return uri;
}

export function fontFaceCss(families: readonly FontFamilyName[]): string {
  return FACE_SPECS.filter((s) => families.includes(s.family))
    .map(
      (s) =>
        `@font-face{font-family:'${s.family}';font-weight:${String(s.weight)};font-style:normal;src:url(${dataUri(s)}) format('woff2');unicode-range:${s.range};}`,
    )
    .join('\n');
}
