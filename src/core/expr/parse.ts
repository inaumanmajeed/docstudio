import { createDiagnostic, type Diagnostic, type DiagnosticCode } from '../diagnostics.js';
import { isPlainObject } from '../json.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { appendPointer } from '../pointer.js';
import type { CompiledNode, Expression } from './compiled.js';
import { EXPRESSION_FUNCTIONS, isFunctionName } from './functions.js';
import { parsePathText } from './path.js';

export interface ParseOptions {
  readonly limits?: Limits;
  readonly basePath?: string;
}

export interface ParseResult {
  readonly expression: Expression | undefined;
  readonly diagnostics: readonly Diagnostic[];
}

const PATH_KEYS: ReadonlySet<string> = new Set(['path', 'fallback']);
const CALL_KEYS: ReadonlySet<string> = new Set(['fn', 'args', 'of']);

class ParseFailure extends Error {
  constructor(readonly diagnostic: Diagnostic) {
    super(diagnostic.message);
  }
}

export function parseExpression(input: unknown, options: ParseOptions = {}): ParseResult {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const basePath = options.basePath ?? '';
  let nodeCount = 0;

  const fail = (code: DiagnosticCode, message: string, pointer: string): never => {
    throw new ParseFailure(createDiagnostic(code, 'error', message, pointer));
  };

  const walk = (node: unknown, depth: number, pointer: string): CompiledNode => {
    nodeCount += 1;
    if (nodeCount > limits.maxExpressionNodes) {
      return fail('LIMIT_EXCEEDED', 'expression has too many nodes', pointer);
    }
    if (depth > limits.maxExpressionDepth) {
      return fail('LIMIT_EXCEEDED', 'expression is nested too deeply', pointer);
    }
    if (node === null || typeof node === 'boolean') return { kind: 'literal', value: node };
    if (typeof node === 'number') {
      if (!Number.isFinite(node))
        return fail('INVALID_EXPRESSION', 'number literals must be finite', pointer);
      return { kind: 'literal', value: node };
    }
    if (typeof node === 'string') {
      if (node.length > limits.maxStringLength) {
        return fail('LIMIT_EXCEEDED', 'string literal is too long', pointer);
      }
      return { kind: 'literal', value: node };
    }
    if (!isPlainObject(node)) {
      return fail('INVALID_EXPRESSION', 'expression must be a literal or a plain object', pointer);
    }
    const keys = Object.keys(node);
    if (Object.hasOwn(node, 'path')) {
      const unexpected = keys.find((k) => !PATH_KEYS.has(k));
      if (unexpected !== undefined) {
        return fail(
          'INVALID_EXPRESSION',
          `unexpected key "${unexpected}" in path expression`,
          pointer,
        );
      }
      const text = node['path'];
      if (typeof text !== 'string')
        return fail('INVALID_EXPRESSION', 'path must be a string', pointer);
      const parsed = parsePathText(text);
      if ('code' in parsed)
        return fail(parsed.code, parsed.message, appendPointer(pointer, 'path'));
      const fallback = Object.hasOwn(node, 'fallback')
        ? walk(node['fallback'], depth + 1, appendPointer(pointer, 'fallback'))
        : undefined;
      return {
        kind: 'path',
        base: parsed.base,
        parents: parsed.parents,
        alias: parsed.alias,
        segments: parsed.segments,
        fallback,
        pointer,
        source: text,
      };
    }
    if (Object.hasOwn(node, 'fn')) {
      const unexpected = keys.find((k) => !CALL_KEYS.has(k));
      if (unexpected !== undefined) {
        return fail(
          'INVALID_EXPRESSION',
          `unexpected key "${unexpected}" in call expression`,
          pointer,
        );
      }
      const name = node['fn'];
      if (typeof name !== 'string' || !isFunctionName(name)) {
        return fail(
          'UNKNOWN_FUNCTION',
          `unknown function ${String(name)}`,
          appendPointer(pointer, 'fn'),
        );
      }
      const rawArgs = node['args'];
      if (!Array.isArray(rawArgs)) {
        return fail('INVALID_EXPRESSION', 'args must be an array', appendPointer(pointer, 'args'));
      }
      const [min, max] = EXPRESSION_FUNCTIONS[name];
      if (rawArgs.length < min || rawArgs.length > max) {
        return fail(
          'ARITY',
          `${name} takes ${String(min)} to ${String(max)} arguments, got ${String(rawArgs.length)}`,
          appendPointer(pointer, 'args'),
        );
      }
      const args: CompiledNode[] = [];
      for (let i = 0; i < rawArgs.length; i += 1) {
        args.push(walk(rawArgs[i], depth + 1, appendPointer(appendPointer(pointer, 'args'), i)));
      }
      const of = Object.hasOwn(node, 'of')
        ? walk(node['of'], depth + 1, appendPointer(pointer, 'of'))
        : undefined;
      return { kind: 'call', fn: name, args, of, pointer };
    }
    return fail('INVALID_EXPRESSION', 'object must have a path or fn key', pointer);
  };

  try {
    const root = walk(input, 0, basePath);
    return { expression: { root, nodeCount, pointer: basePath }, diagnostics: [] };
  } catch (error) {
    if (error instanceof ParseFailure)
      return { expression: undefined, diagnostics: [error.diagnostic] };
    return {
      expression: undefined,
      diagnostics: [
        createDiagnostic(
          'INVALID_EXPRESSION',
          'error',
          'expression could not be read as plain data',
          basePath,
        ),
      ],
    };
  }
}
