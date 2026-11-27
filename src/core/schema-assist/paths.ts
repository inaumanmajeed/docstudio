import { parsePathText } from '../expr/path.js';
import { itemsOf, propertiesOf, resolveSegments, schemaTypes, type DataSchema } from './schema.js';

export interface BindingPath {
  readonly path: string;
  readonly type: string;
}

export interface ListPathsOptions {
  readonly maxPaths?: number;
  readonly maxDepth?: number;
}

const SIMPLE_NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const FORBIDDEN: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

function label(schema: DataSchema): string {
  const types = schemaTypes(schema);
  return types.length === 0 ? 'unknown' : types.join('|');
}

export function listBindingPaths(
  schema: DataSchema,
  options: ListPathsOptions = {},
): readonly BindingPath[] {
  const maxPaths = options.maxPaths ?? 1000;
  const maxDepth = options.maxDepth ?? 16;
  const result: BindingPath[] = [];
  const pending: { readonly path: string; readonly schema: DataSchema; readonly depth: number }[] =
    [{ path: '', schema, depth: 0 }];
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    if (next.path !== '') {
      result.push({ path: next.path, type: label(next.schema) });
      if (result.length >= maxPaths) break;
    }
    if (next.depth >= maxDepth) continue;
    const properties = propertiesOf(next.schema);
    const children: { path: string; schema: DataSchema }[] = [];
    if (properties !== undefined) {
      for (const key of Object.keys(properties).sort()) {
        const member = properties[key];
        if (!SIMPLE_NAME.test(key) || FORBIDDEN.has(key)) continue;
        if (
          member !== undefined &&
          typeof member === 'object' &&
          member !== null &&
          !Array.isArray(member)
        ) {
          children.push({ path: next.path === '' ? key : `${next.path}.${key}`, schema: member });
        }
      }
    }
    const items = itemsOf(next.schema);
    if (items !== undefined) children.push({ path: `${next.path}[0]`, schema: items });
    for (let i = children.length - 1; i >= 0; i -= 1) {
      const child = children[i];
      if (child !== undefined) pending.push({ ...child, depth: next.depth + 1 });
    }
  }
  return result;
}

export function resolveSchemaPath(schema: DataSchema, path: string): DataSchema | undefined {
  const parsed = parsePathText(path);
  if ('code' in parsed || parsed.base !== 'current' || parsed.parents !== 0) return undefined;
  const resolution = resolveSegments(schema, parsed.segments);
  return resolution.step.kind === 'found' ? resolution.step.schema : undefined;
}
