import type { JsonPrimitive } from '../json.js';
import type { FunctionName } from './functions.js';

export interface PathSegment {
  readonly key: string;
  readonly index: number;
}

export type PathBase = 'current' | 'root' | 'props' | 'index' | 'rows' | 'count' | 'alias';

export interface LiteralNode {
  readonly kind: 'literal';
  readonly value: JsonPrimitive;
}

export interface PathNode {
  readonly kind: 'path';
  readonly base: PathBase;
  readonly parents: number;
  readonly alias: string | undefined;
  readonly segments: readonly PathSegment[];
  readonly fallback: CompiledNode | undefined;
  readonly pointer: string;
  readonly source: string;
}

export interface CallNode {
  readonly kind: 'call';
  readonly fn: FunctionName;
  readonly args: readonly CompiledNode[];
  readonly of: CompiledNode | undefined;
  readonly pointer: string;
}

export type CompiledNode = LiteralNode | PathNode | CallNode;

export interface Expression {
  readonly root: CompiledNode;
  readonly nodeCount: number;
  readonly pointer: string;
}
