import type { PathBase, PathSegment } from './compiled.js';

const FORBIDDEN_SEGMENTS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_PATH_LENGTH = 256;
const MAX_SEGMENTS = 32;
const MAX_ARRAY_INDEX = 2_147_483_647;
const PART = /^([^.[\]]*)((?:\[\d+\])*)$/;
const BRACKET = /\[(\d+)\]/g;
const DIGITS = /^(?:0|[1-9]\d*)$/;
const ALIAS_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

export interface ParsedPath {
  readonly base: PathBase;
  readonly parents: number;
  readonly alias?: string;
  readonly segments: readonly PathSegment[];
}

export type PathFailure = {
  readonly code: 'INVALID_PATH' | 'UNSAFE_PATH';
  readonly message: string;
};

function segmentOf(key: string): PathSegment {
  const index = DIGITS.test(key) ? Number(key) : -1;
  return { key, index: index <= MAX_ARRAY_INDEX ? index : -1 };
}

function parseSegments(text: string): PathSegment[] | PathFailure {
  const segments: PathSegment[] = [];
  for (const part of text.split('.')) {
    const match = PART.exec(part);
    if (match === null)
      return { code: 'INVALID_PATH', message: `malformed path segment "${part}"` };
    const name = match[1] ?? '';
    const brackets = match[2] ?? '';
    if (name.length === 0 && brackets.length === 0) {
      return { code: 'INVALID_PATH', message: 'empty path segment' };
    }
    if (name.length > 0) {
      if (FORBIDDEN_SEGMENTS.has(name)) {
        return { code: 'UNSAFE_PATH', message: `forbidden path segment "${name}"` };
      }
      segments.push(segmentOf(name));
    }
    for (const bracket of brackets.matchAll(BRACKET)) {
      segments.push(segmentOf(bracket[1] ?? '0'));
    }
  }
  if (segments.length > MAX_SEGMENTS) {
    return { code: 'INVALID_PATH', message: `path has more than ${String(MAX_SEGMENTS)} segments` };
  }
  return segments;
}

function isFailure(value: PathSegment[] | PathFailure): value is PathFailure {
  return !Array.isArray(value);
}

function parseAliasPath(rest: string, parents: number): ParsedPath | PathFailure {
  if (parents > 0) {
    return { code: 'INVALID_PATH', message: 'an alias path cannot follow $parent' };
  }
  const body = rest.slice('$as.'.length);
  const dot = body.indexOf('.');
  const name = dot === -1 ? body : body.slice(0, dot);
  if (FORBIDDEN_SEGMENTS.has(name)) {
    return { code: 'UNSAFE_PATH', message: `forbidden path segment "${name}"` };
  }
  if (!ALIAS_NAME.test(name)) {
    return { code: 'INVALID_PATH', message: 'an alias path is $as.<name> with a valid alias name' };
  }
  if (dot === -1) return { base: 'alias', parents: 0, alias: name, segments: [] };
  const segments = parseSegments(body.slice(dot + 1));
  return isFailure(segments) ? segments : { base: 'alias', parents: 0, alias: name, segments };
}

export function parsePathText(text: string): ParsedPath | PathFailure {
  if (text.length === 0 || text.length > MAX_PATH_LENGTH) {
    return { code: 'INVALID_PATH', message: 'path length must be between 1 and 256 characters' };
  }
  let rest = text;
  let parents = 0;
  while (rest === '$parent' || rest.startsWith('$parent.')) {
    if (rest === '$parent.') return { code: 'INVALID_PATH', message: 'empty path segment' };
    parents += 1;
    rest = rest.slice('$parent'.length + (rest.length > '$parent'.length ? 1 : 0));
    if (parents > MAX_SEGMENTS) {
      return { code: 'INVALID_PATH', message: 'too many $parent prefixes' };
    }
  }
  if (rest === '' && parents > 0) return { base: 'current', parents, segments: [] };
  if (rest === '$as' || rest.startsWith('$as.')) return parseAliasPath(rest, parents);
  if (rest === '$item') return { base: 'current', parents, segments: [] };
  if (rest.startsWith('$item.')) {
    const segments = parseSegments(rest.slice('$item.'.length));
    return isFailure(segments) ? segments : { base: 'current', parents, segments };
  }
  if (rest === '$index') return { base: 'index', parents, segments: [] };
  if (rest === '$rows') return { base: 'rows', parents, segments: [] };
  if (rest === '$count') return { base: 'count', parents, segments: [] };
  for (const base of ['root', 'props'] as const) {
    const marker = `$${base}`;
    if (rest === marker) return { base, parents, segments: [] };
    if (rest.startsWith(`${marker}.`)) {
      const segments = parseSegments(rest.slice(marker.length + 1));
      return isFailure(segments) ? segments : { base, parents, segments };
    }
  }
  if (rest.startsWith('$')) {
    return { code: 'INVALID_PATH', message: `unknown scope prefix in "${text}"` };
  }
  const segments = parseSegments(rest);
  return isFailure(segments) ? segments : { base: 'current', parents, segments };
}
