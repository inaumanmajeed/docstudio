const IGNORABLE = /[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]/gu;
const PRESENTATION = /[\ufb50-\ufdff\ufe70-\ufeff]/u;

export function normalize(text: string): string {
  return text.normalize('NFKC').replace(IGNORABLE, '');
}

export function reverseCodePoints(text: string): string {
  return Array.from(text).reverse().join('');
}

export function levenshtein(a: string, b: string): number {
  const left = Array.from(a);
  const right = Array.from(b);
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

export function similarity(a: string, b: string): number {
  const longest = Math.max(Array.from(a).length, Array.from(b).length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
}

export function sortedCodePoints(text: string): string {
  return Array.from(text).sort().join('');
}

export function presentationShare(raw: string): number {
  const points = Array.from(raw.replace(/\s/gu, ''));
  if (points.length === 0) return 0;
  return points.filter((point) => PRESENTATION.test(point)).length / points.length;
}

function nulShare(raw: string): number {
  const points = Array.from(raw.replace(/\s/gu, ''));
  if (points.length === 0) return 0;
  return points.filter((point) => point === '\u0000').length / points.length;
}

function letterRecall(want: string, got: string): number {
  const pool = new Map<string, number>();
  for (const point of got) pool.set(point, (pool.get(point) ?? 0) + 1);
  let found = 0;
  const wanted = Array.from(want);
  for (const point of wanted) {
    const left = pool.get(point) ?? 0;
    if (left > 0) {
      found += 1;
      pool.set(point, left - 1);
    }
  }
  return wanted.length === 0 ? 1 : found / wanted.length;
}

function wordReversedJoin(extracted: string): string {
  return extracted.split(/\s+/u).map(normalize).reverse().join('');
}

function wordRecall(source: string, extracted: string): number {
  const words = source
    .split(/\s+/u)
    .map(normalize)
    .filter((word) => Array.from(word).length >= 2);
  if (words.length === 0) return 1;
  const logical = normalize(extracted);
  const candidates = [
    logical,
    reverseCodePoints(logical),
    wordReversedJoin(extracted),
    normalize(extracted.split(/\s+/u).reverse().join(' ')),
  ];
  const hits = words.filter((word) => candidates.some((text) => text.includes(word)));
  return hits.length / words.length;
}

export interface SampleScore {
  readonly exact: boolean;
  readonly reversed: boolean;
  readonly wordsReversed: boolean;
  readonly sameLetters: boolean;
  readonly similarity: number;
  readonly reversedSimilarity: number;
  readonly presentationShare: number;
  readonly nulShare: number;
  readonly letterRecall: number;
  readonly bestOrderSimilarity: number;
  readonly wordRecall: number;
}

export function scoreSample(source: string, extracted: string): SampleScore {
  const want = normalize(source);
  const got = normalize(extracted);
  const wantWords = source
    .split(/\s+/u)
    .map(normalize)
    .filter((w) => w !== '');
  const gotWords = extracted
    .split(/\s+/u)
    .map(normalize)
    .filter((w) => w !== '');
  return {
    exact: want === got,
    reversed: got === reverseCodePoints(want),
    wordsReversed:
      wantWords.length > 1 &&
      wantWords.length === gotWords.length &&
      wantWords.every((word, index) => word === gotWords[gotWords.length - 1 - index]),
    sameLetters: sortedCodePoints(want) === sortedCodePoints(got),
    similarity: similarity(want, got),
    reversedSimilarity: similarity(reverseCodePoints(want), got),
    presentationShare: presentationShare(extracted),
    nulShare: nulShare(extracted),
    letterRecall: letterRecall(want, got.replaceAll('\u0000', '')),
    bestOrderSimilarity: Math.max(
      similarity(want, got),
      similarity(reverseCodePoints(want), got),
      similarity(want, wordReversedJoin(extracted)),
    ),
    wordRecall: wordRecall(source, extracted),
  };
}
