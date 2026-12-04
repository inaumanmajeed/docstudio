import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compile, render } from '../src/index.js';

const DIRECTORY = join(import.meta.dirname, 'golden');
const HASH_FILE = join(DIRECTORY, 'html-hashes.json');
const UPDATE = process.env['UPDATE_HTML_HASHES'] === '1';
const CASES = ['invoice', 'flow-report', 'certificate', 'rtl-statement'] as const;
const TARGETS = ['screen', 'print', 'pdf'] as const;

function load(name: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(join(DIRECTORY, name), 'utf8'));
  return parsed;
}

function hashes(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of CASES) {
    const compiled = compile({
      template: load(`${name}.template.json`),
      data: load(`${name}.data.json`),
    });
    if (compiled.tree === undefined) throw new Error(name);
    for (const target of TARGETS) {
      const html = render(compiled.tree, { target }).html;
      out[`${name}:${target}`] = createHash('sha256').update(html).digest('hex');
    }
  }
  return out;
}

describe('reference documents keep byte-identical HTML', () => {
  it('matches the hashes recorded before schema 1.1.0', () => {
    const actual = hashes();
    if (UPDATE) writeFileSync(HASH_FILE, `${JSON.stringify(actual, null, 2)}\n`);
    expect(actual).toEqual(load('html-hashes.json'));
  });
});
