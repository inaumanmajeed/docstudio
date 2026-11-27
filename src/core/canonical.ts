import { createDiagnostic, type Diagnostic } from './diagnostics.js';
import { isPlainObject } from './json.js';
import { DEFAULT_LIMITS, type Limits } from './limits.js';
import { appendPointer } from './pointer.js';

export type ChunkSink = (chunk: string) => void;

interface ArrayFrame {
  readonly kind: 'array';
  readonly items: readonly unknown[];
  index: number;
}

interface ObjectFrame {
  readonly kind: 'object';
  readonly source: Record<string, unknown>;
  readonly keys: readonly string[];
  index: number;
}

type Frame = ArrayFrame | ObjectFrame;

const CACHEABLE_STRING_LENGTH = 32;
const MAX_CACHED_STRINGS = 4096;

function pointerOf(stack: readonly Frame[]): string {
  let pointer = '';
  for (const frame of stack) {
    if (frame.kind === 'array') {
      pointer = appendPointer(pointer, Math.max(0, frame.index - 1));
    } else {
      const key = frame.keys[Math.max(0, frame.index - 1)];
      pointer = appendPointer(pointer, key ?? '');
    }
  }
  return pointer;
}

export function canonicalizeTo(
  value: unknown,
  sink: ChunkSink,
  limits: Limits = DEFAULT_LIMITS,
): Diagnostic[] {
  const stack: Frame[] = [];
  const serialized = new Map<string, string>();
  let nodes = 0;
  let chars = 0;

  const fail = (code: 'LIMIT_EXCEEDED' | 'INVALID_JSON_VALUE', message: string): Diagnostic[] => [
    createDiagnostic(code, 'error', message, pointerOf(stack)),
  ];

  const quote = (text: string): string => {
    if (text.length > CACHEABLE_STRING_LENGTH) return JSON.stringify(text);
    let quoted = serialized.get(text);
    if (quoted === undefined) {
      quoted = JSON.stringify(text);
      if (serialized.size < MAX_CACHED_STRINGS) serialized.set(text, quoted);
    }
    return quoted;
  };

  const emit = (chunk: string): boolean => {
    chars += chunk.length;
    if (chars > limits.maxJsonChars) return false;
    sink(chunk);
    return true;
  };

  const writeValue = (current: unknown): Diagnostic[] | undefined => {
    nodes += 1;
    if (nodes > limits.maxJsonNodes) return fail('LIMIT_EXCEEDED', 'too many JSON values');
    if (current === null) {
      return emit('null') ? undefined : fail('LIMIT_EXCEEDED', 'canonical output too large');
    }
    switch (typeof current) {
      case 'boolean':
        return emit(current ? 'true' : 'false')
          ? undefined
          : fail('LIMIT_EXCEEDED', 'canonical output too large');
      case 'number':
        if (!Number.isFinite(current)) {
          return fail('INVALID_JSON_VALUE', 'numbers must be finite');
        }
        return emit(JSON.stringify(current))
          ? undefined
          : fail('LIMIT_EXCEEDED', 'canonical output too large');
      case 'string':
        if (current.length > limits.maxStringLength) {
          return fail('LIMIT_EXCEEDED', 'string is too long');
        }
        return emit(quote(current))
          ? undefined
          : fail('LIMIT_EXCEEDED', 'canonical output too large');
      case 'object':
        break;
      case 'undefined':
      case 'function':
      case 'symbol':
      case 'bigint':
        return fail('INVALID_JSON_VALUE', `unsupported value of type ${typeof current}`);
    }
    if (stack.length + 1 > limits.maxJsonDepth) {
      return fail('LIMIT_EXCEEDED', 'nesting is too deep');
    }
    if (Array.isArray(current)) {
      if (current.length > limits.maxArrayLength) {
        return fail('LIMIT_EXCEEDED', 'array is too long');
      }
      if (!emit('[')) return fail('LIMIT_EXCEEDED', 'canonical output too large');
      stack.push({ kind: 'array', items: current, index: 0 });
      return undefined;
    }
    if (!isPlainObject(current)) {
      return fail('INVALID_JSON_VALUE', 'only plain objects and arrays are supported');
    }
    const keys = Object.keys(current);
    if (keys.length > limits.maxObjectKeys) {
      return fail('LIMIT_EXCEEDED', 'object has too many keys');
    }
    keys.sort();
    if (!emit('{')) return fail('LIMIT_EXCEEDED', 'canonical output too large');
    stack.push({ kind: 'object', source: current, keys, index: 0 });
    return undefined;
  };

  try {
    const first = writeValue(value);
    if (first !== undefined) return first;
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      if (frame === undefined) break;
      if (frame.kind === 'array') {
        if (frame.index >= frame.items.length) {
          stack.pop();
          if (!emit(']')) return fail('LIMIT_EXCEEDED', 'canonical output too large');
          continue;
        }
        if (frame.index > 0 && !emit(',')) {
          return fail('LIMIT_EXCEEDED', 'canonical output too large');
        }
        const item: unknown = frame.items[frame.index];
        frame.index += 1;
        const problem = writeValue(item);
        if (problem !== undefined) return problem;
        continue;
      }
      if (frame.index >= frame.keys.length) {
        stack.pop();
        if (!emit('}')) return fail('LIMIT_EXCEEDED', 'canonical output too large');
        continue;
      }
      const key = frame.keys[frame.index] ?? '';
      if (key.length > limits.maxStringLength) return fail('LIMIT_EXCEEDED', 'key is too long');
      const prefix = `${frame.index > 0 ? ',' : ''}${quote(key)}:`;
      if (!emit(prefix)) return fail('LIMIT_EXCEEDED', 'canonical output too large');
      const member: unknown = frame.source[key];
      frame.index += 1;
      const problem = writeValue(member);
      if (problem !== undefined) return problem;
    }
    return [];
  } catch {
    return fail('INVALID_JSON_VALUE', 'value could not be read as plain JSON data');
  }
}

export type CanonicalResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

export function canonicalize(value: unknown, limits: Limits = DEFAULT_LIMITS): CanonicalResult {
  let text = '';
  const diagnostics = canonicalizeTo(
    value,
    (chunk) => {
      text += chunk;
    },
    limits,
  );
  if (diagnostics.length > 0) return { ok: false, diagnostics };
  return { ok: true, text };
}
