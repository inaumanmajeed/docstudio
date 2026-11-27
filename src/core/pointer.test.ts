import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  appendPointer,
  escapePointerSegment,
  parsePointer,
  unescapePointerSegment,
} from './pointer.js';

describe('JSON Pointer helpers', () => {
  it('escapes tilde and slash', () => {
    expect(escapePointerSegment('a/b~c')).toBe('a~1b~0c');
    expect(unescapePointerSegment('a~1b~0c')).toBe('a/b~c');
  });
  it('appends string and numeric segments', () => {
    expect(appendPointer('', 'body')).toBe('/body');
    expect(appendPointer('/body', 3)).toBe('/body/3');
    expect(appendPointer('/a', 'b/c')).toBe('/a/b~1c');
  });
  it('parses pointers', () => {
    expect(parsePointer('')).toEqual([]);
    expect(parsePointer('/a/b~1c/0')).toEqual(['a', 'b/c', '0']);
    expect(parsePointer('a/b')).toBeUndefined();
  });
  it('round-trips arbitrary segments', () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 8 }), (segments) => {
        const pointer = segments.reduce((acc, s) => appendPointer(acc, s), '');
        expect(parsePointer(pointer)).toEqual(segments);
      }),
    );
  });
});
