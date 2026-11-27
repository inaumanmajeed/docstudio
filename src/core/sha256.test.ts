import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Sha256, sha256Hex } from './sha256.js';

const reference = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

describe('SHA-256 known answers', () => {
  it('matches the NIST vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    expect(sha256Hex('a'.repeat(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });
  it('handles every length around the block and padding boundaries', () => {
    for (let length = 0; length <= 200; length += 1) {
      const text = 'x'.repeat(length);
      expect(sha256Hex(text)).toBe(reference(text));
    }
  });
});

describe('SHA-256 text encoding', () => {
  it('encodes multi-byte characters as UTF-8', () => {
    for (const text of ['é', '€', 'مرحبا', '😀', 'a b']) {
      expect(sha256Hex(text)).toBe(reference(text));
    }
  });
  it('encodes lone surrogates as the replacement character', () => {
    for (const text of [
      '\ud800',
      '\udc00',
      'a\ud800b',
      '\ud800\ud800',
      'x\udc00\ud800',
      'end\ud83d',
    ]) {
      expect(sha256Hex(text)).toBe(reference(text));
    }
  });
  it('matches the platform for arbitrary strings', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 300 }), (text) => {
        expect(sha256Hex(text)).toBe(reference(text));
      }),
      { numRuns: 500 },
    );
  });
});

describe('SHA-256 incremental use', () => {
  it('gives the same digest for any chunking, including splits inside surrogate pairs', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 200 }),
        fc.array(fc.nat({ max: 200 }), { maxLength: 6 }),
        (text, cuts) => {
          const points = [...new Set(cuts.map((c) => Math.min(c, text.length)))].sort(
            (a, b) => a - b,
          );
          const hasher = new Sha256();
          let last = 0;
          for (const point of points) {
            hasher.updateString(text.slice(last, point));
            last = point;
          }
          hasher.updateString(text.slice(last));
          expect(hasher.digestHex()).toBe(reference(text));
        },
      ),
      { numRuns: 500 },
    );
  });
  it('accepts raw bytes', () => {
    const hasher = new Sha256();
    hasher.updateBytes(new Uint8Array([0x61, 0x62, 0x63]));
    expect(hasher.digestHex()).toBe(sha256Hex('abc'));
  });
  it('refuses reuse after finalization', () => {
    const hasher = new Sha256();
    hasher.digestHex();
    expect(() => {
      hasher.updateString('x');
    }).toThrow();
    expect(() => hasher.digestHex()).toThrow();
  });
});
