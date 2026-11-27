import { parsePointer, type JsonValue } from '../core/index.js';

export type PatchOp =
  | { readonly op: 'add'; readonly path: string; readonly value: JsonValue }
  | { readonly op: 'remove'; readonly path: string }
  | { readonly op: 'replace'; readonly path: string; readonly value: JsonValue };

export type Patch = readonly PatchOp[];

export type ApplyResult =
  | { readonly ok: true; readonly doc: JsonValue; readonly inverse: PatchOp }
  | { readonly ok: false; readonly reason: string };

export type PatchResult =
  | { readonly ok: true; readonly doc: JsonValue; readonly inverse: Patch }
  | { readonly ok: false; readonly reason: string };

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

type Failure = { readonly ok: false; readonly reason: string };
type Step = { readonly ok: true; readonly node: JsonValue; readonly inverse: PatchOp };

type JsonObjectValue = { [key: string]: JsonValue };

function isJsonObject(value: JsonValue): value is JsonObjectValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(reason: string): Failure {
  return { ok: false, reason };
}

function arrayIndex(segment: string, length: number, allowEnd: boolean): number | undefined {
  if (allowEnd && segment === '-') return length;
  if (!/^(0|[1-9][0-9]*)$/.test(segment)) return undefined;
  const index = Number(segment);
  return index < length || (allowEnd && index === length) ? index : undefined;
}

function copyObject(source: { [key: string]: JsonValue }): { [key: string]: JsonValue } {
  const copy: { [key: string]: JsonValue } = {};
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (value !== undefined) {
      Object.defineProperty(copy, key, {
        value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }
  return copy;
}

function setKey(target: { [key: string]: JsonValue }, key: string, value: JsonValue): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

function leafStep(
  container: JsonValue,
  key: string,
  op: PatchOp,
  parentPath: string,
): Step | Failure {
  const childPath = (segment: string | number): string =>
    `${parentPath}/${String(segment).replaceAll('~', '~0').replaceAll('/', '~1')}`;
  if (Array.isArray(container)) {
    if (op.op === 'add') {
      const index = arrayIndex(key, container.length, true);
      if (index === undefined) return fail(`bad array index at ${op.path}`);
      const next = [...container.slice(0, index), op.value, ...container.slice(index)];
      return { ok: true, node: next, inverse: { op: 'remove', path: childPath(index) } };
    }
    const index = arrayIndex(key, container.length, false);
    const old = index === undefined ? undefined : container[index];
    if (index === undefined || old === undefined) return fail(`missing array item at ${op.path}`);
    if (op.op === 'remove') {
      const next = [...container.slice(0, index), ...container.slice(index + 1)];
      return { ok: true, node: next, inverse: { op: 'add', path: childPath(index), value: old } };
    }
    const next = [...container.slice(0, index), op.value, ...container.slice(index + 1)];
    return { ok: true, node: next, inverse: { op: 'replace', path: childPath(index), value: old } };
  }
  if (isJsonObject(container)) {
    const object = container;
    const has = Object.hasOwn(object, key);
    const old = has ? object[key] : undefined;
    if (op.op === 'remove') {
      if (!has || old === undefined) return fail(`missing key at ${op.path}`);
      const next = copyObject(object);
      Reflect.deleteProperty(next, key);
      return { ok: true, node: next, inverse: { op: 'add', path: childPath(key), value: old } };
    }
    if (op.op === 'replace' && !has) return fail(`missing key at ${op.path}`);
    const next = copyObject(object);
    setKey(next, key, op.value);
    if (has && old !== undefined) {
      return { ok: true, node: next, inverse: { op: 'replace', path: childPath(key), value: old } };
    }
    return { ok: true, node: next, inverse: { op: 'remove', path: childPath(key) } };
  }
  return fail(`cannot address into a scalar at ${op.path}`);
}

function descend(
  node: JsonValue,
  segments: readonly string[],
  depth: number,
  op: PatchOp,
  parentPath: string,
): Step | Failure {
  const key = segments[depth];
  if (key === undefined) return fail('empty path');
  if (depth === segments.length - 1) return leafStep(node, key, op, parentPath);
  let child: JsonValue | undefined;
  let nextIndex: number | undefined;
  if (Array.isArray(node)) {
    nextIndex = arrayIndex(key, node.length, false);
    child = nextIndex === undefined ? undefined : node[nextIndex];
  } else if (isJsonObject(node) && Object.hasOwn(node, key)) {
    child = node[key];
  }
  if (child === undefined) return fail(`path not found at ${op.path}`);
  const childPath = `${parentPath}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`;
  const inner = descend(child, segments, depth + 1, op, childPath);
  if (!inner.ok) return inner;
  if (Array.isArray(node) && nextIndex !== undefined) {
    const next = [...node.slice(0, nextIndex), inner.node, ...node.slice(nextIndex + 1)];
    return { ok: true, node: next, inverse: inner.inverse };
  }
  if (!isJsonObject(node)) return fail(`cannot address into a scalar at ${op.path}`);
  const next = copyObject(node);
  setKey(next, key, inner.node);
  return { ok: true, node: next, inverse: inner.inverse };
}

export function applyOp(doc: JsonValue, op: PatchOp): ApplyResult {
  const segments = parsePointer(op.path);
  if (segments === undefined) return fail(`invalid pointer ${op.path}`);
  if (segments.some((segment) => FORBIDDEN_KEYS.has(segment))) {
    return fail(`forbidden path segment in ${op.path}`);
  }
  if (segments.length === 0) {
    if (op.op === 'remove') return fail('cannot remove the document root');
    return { ok: true, doc: op.value, inverse: { op: 'replace', path: '', value: doc } };
  }
  const step = descend(doc, segments, 0, op, '');
  if (!step.ok) return step;
  return { ok: true, doc: step.node, inverse: step.inverse };
}

export function applyPatch(doc: JsonValue, patch: Patch): PatchResult {
  let current = doc;
  const inverse: PatchOp[] = [];
  for (const op of patch) {
    const result = applyOp(current, op);
    if (!result.ok) return result;
    current = result.doc;
    inverse.unshift(result.inverse);
  }
  return { ok: true, doc: current, inverse };
}
