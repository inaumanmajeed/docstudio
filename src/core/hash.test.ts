import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalize, canonicalizeTo } from './canonical.js';
import { hashValue, HASH_PREFIX } from './hash.js';
import { normalizeLimits } from './limits.js';
import { Sha256 } from './sha256.js';
import { generateTemplate } from './template-generator.fixture.js';

function hash(value: unknown): string {
  const result = hashValue(value);
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return result.hash;
}

describe('hashValue', () => {
  it('is the SHA-256 of the canonical text with a prefix', () => {
    const value = { b: [1, 2, 3], a: { z: 'x' } };
    const canonical = canonicalize(value);
    if (!canonical.ok) throw new Error('canonicalize failed');
    expect(hash(value)).toBe(
      `${HASH_PREFIX}${createHash('sha256').update(canonical.text, 'utf8').digest('hex')}`,
    );
  });
  it('matches recorded golden hashes', () => {
    expect(hash({})).toBe(
      'sha256:44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a',
    );
    expect(hash({ a: 1 })).toBe(
      'sha256:015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862',
    );
    expect(hash({ z: [1, 2.5, -0, 1e21, true, null], a: { b: 'x y', c: '😀' }, m: '' })).toBe(
      'sha256:165a065e44909b6963d47ab66fd5c0ed7be1e9353d5391bd7fd4fcbe7606188f',
    );
    expect(hash(generateTemplate(3).template)).toBe(
      'sha256:2247e4974dd08be77f17d25aab5589550ed214b6a1ded54489eb2ad06ea980af',
    );
  });
  it('is independent of key order and sensitive to content', () => {
    expect(hash({ a: 1, b: 2 })).toBe(hash({ b: 2, a: 1 }));
    expect(hash({ a: 1, b: 2 })).not.toBe(hash({ a: 1, b: 3 }));
    expect(hash([1, 2])).not.toBe(hash([2, 1]));
  });
  it('streams canonical chunks into the hasher', () => {
    const value = generateTemplate(3).template;
    const chunks: string[] = [];
    canonicalizeTo(value, (c) => chunks.push(c));
    const hasher = new Sha256();
    for (const chunk of chunks) hasher.updateString(chunk);
    expect(`${HASH_PREFIX}${hasher.digestHex()}`).toBe(hash(value));
    expect(chunks.length).toBeGreaterThan(1000);
    expect(Math.max(...chunks.map((c) => c.length))).toBeLessThan(200);
  });
  it('returns diagnostics instead of a hash for invalid input', () => {
    const result = hashValue({ a: [1, () => 2] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.diagnostics[0]?.code).toBe('INVALID_JSON_VALUE');
      expect(result.diagnostics[0]?.path).toBe('/a/1');
    }
    const tooBig = hashValue(
      { a: 'x'.repeat(100) },
      normalizeLimits({ maxStringLength: 10 }).limits,
    );
    expect(tooBig.ok).toBe(false);
  });
  it('agrees with the platform for arbitrary JSON', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const canonical = canonicalize(value);
        if (!canonical.ok) throw new Error('unexpected');
        expect(hash(value)).toBe(
          `${HASH_PREFIX}${createHash('sha256').update(canonical.text, 'utf8').digest('hex')}`,
        );
      }),
      { numRuns: 300 },
    );
  });
});
