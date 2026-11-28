import { describe, expect, it } from 'vitest';
import {
  insertItem,
  moveItem,
  removeItem,
  replaceItem,
  setStyleProperty,
  summarizeSegment,
} from './list-edit.js';

describe('list operations', () => {
  it('insert, remove and replace without mutating the input', () => {
    const start = Object.freeze(['a', 'b', 'c']);
    expect(insertItem(start, 'x')).toEqual(['a', 'b', 'c', 'x']);
    expect(insertItem(start, 'x', 1)).toEqual(['a', 'x', 'b', 'c']);
    expect(insertItem(start, 'x', 99)).toEqual(['a', 'b', 'c', 'x']);
    expect(insertItem(start, 'x', -5)).toEqual(['x', 'a', 'b', 'c']);
    expect(removeItem(start, 1)).toEqual(['a', 'c']);
    expect(removeItem(start, 9)).toEqual(['a', 'b', 'c']);
    expect(replaceItem(start, 2, 'z')).toEqual(['a', 'b', 'z']);
    expect(replaceItem(start, -1, 'z')).toEqual(['a', 'b', 'c']);
    expect(start).toEqual(['a', 'b', 'c']);
  });

  it('moves an item to a position and keeps the others in order', () => {
    const start = ['a', 'b', 'c', 'd'];
    expect(moveItem(start, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(start, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(start, 1, 1)).toEqual(start);
    expect(moveItem(start, 1, 99)).toEqual(['a', 'c', 'd', 'b']);
    expect(moveItem(start, 9, 0)).toEqual(start);
  });

  it('sets and removes a style property keeping the order of the others', () => {
    const style = Object.freeze({ color: '#111111', fontSize: 10 });
    expect(setStyleProperty(style, 'fontSize', 12)).toEqual({ color: '#111111', fontSize: 12 });
    expect(setStyleProperty(style, 'color', undefined)).toEqual({ fontSize: 10 });
    expect(setStyleProperty(style, 'textAlign', 'end')).toEqual({
      color: '#111111',
      fontSize: 10,
      textAlign: 'end',
    });
  });

  it('summarizes literals, bindings and functions', () => {
    const name = (fn: string): string => `fn:${fn}`;
    expect(summarizeSegment('Hello', name)).toBe('Hello');
    expect(summarizeSegment('', name)).toBe('""');
    expect(summarizeSegment({ path: 'customer.name' }, name)).toBe('{customer.name}');
    expect(summarizeSegment({ fn: 'upper', args: ['x'] }, name)).toBe('fn:upper');
    expect(summarizeSegment(4, name)).toBe('4');
    expect(summarizeSegment(null, name)).toBe('empty');
  });
});
