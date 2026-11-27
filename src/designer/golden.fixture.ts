import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isJsonValue, type JsonValue } from '../core/index.js';

const GOLDEN = join(import.meta.dirname, '..', '..', 'tests', 'golden');

export function loadGolden(file: string): JsonValue {
  const parsed: unknown = JSON.parse(readFileSync(join(GOLDEN, file), 'utf8'));
  if (!isJsonValue(parsed)) throw new TypeError(`${file} is not JSON`);
  return parsed;
}

export function loadTemplate(name: string): JsonValue {
  return loadGolden(`${name}.template.json`);
}

export function loadData(name: string): JsonValue {
  return loadGolden(`${name}.data.json`);
}
