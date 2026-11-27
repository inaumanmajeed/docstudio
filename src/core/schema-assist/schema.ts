import { isPlainObject, type JsonObject, type JsonValue } from '../json.js';
import type { PathSegment } from '../expr/compiled.js';

export type DataSchema = JsonObject;

export type SchemaStep =
  | { readonly kind: 'found'; readonly schema: DataSchema }
  | { readonly kind: 'unknown' }
  | { readonly kind: 'missing'; readonly known: readonly string[] };

const UNKNOWN: SchemaStep = { kind: 'unknown' };

export function schemaTypes(schema: DataSchema): readonly string[] {
  const declared = schema['type'];
  if (typeof declared === 'string') return [declared];
  if (Array.isArray(declared)) {
    return declared.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

function asSchema(value: JsonValue | undefined): DataSchema | undefined {
  return value !== undefined && isPlainObject(value) ? value : undefined;
}

export function propertiesOf(schema: DataSchema): DataSchema | undefined {
  return asSchema(schema['properties']);
}

export function itemsOf(schema: DataSchema): DataSchema | undefined {
  return asSchema(schema['items']);
}

export function isKnown(schema: DataSchema): boolean {
  return (
    schemaTypes(schema).length > 0 ||
    propertiesOf(schema) !== undefined ||
    itemsOf(schema) !== undefined
  );
}

export function stepInto(schema: DataSchema, segment: PathSegment): SchemaStep {
  if (!isKnown(schema)) return UNKNOWN;
  const types = schemaTypes(schema);
  const properties = propertiesOf(schema);
  if (segment.index >= 0 && (types.includes('array') || itemsOf(schema) !== undefined)) {
    const items = itemsOf(schema);
    return items === undefined ? UNKNOWN : { kind: 'found', schema: items };
  }
  if (properties !== undefined && Object.hasOwn(properties, segment.key)) {
    const property = asSchema(properties[segment.key]);
    return property === undefined ? UNKNOWN : { kind: 'found', schema: property };
  }
  const additional = asSchema(schema['additionalProperties']);
  if (additional !== undefined) return { kind: 'found', schema: additional };
  if (
    properties === undefined &&
    types.includes('object') &&
    schema['additionalProperties'] !== false
  ) {
    return UNKNOWN;
  }
  return { kind: 'missing', known: properties === undefined ? [] : Object.keys(properties) };
}

export interface SchemaResolution {
  readonly step: SchemaStep;
  readonly failedAt: number;
}

export function resolveSegments(
  schema: DataSchema,
  segments: readonly PathSegment[],
): SchemaResolution {
  let current = schema;
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    if (segment === undefined) break;
    const step = stepInto(current, segment);
    if (step.kind !== 'found') return { step, failedAt: i };
    current = step.schema;
  }
  return { step: { kind: 'found', schema: current }, failedAt: -1 };
}

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(
        Math.min((row[j - 1] ?? 0) + 1, (previous[j] ?? 0) + 1, (previous[j - 1] ?? 0) + cost),
      );
    }
    previous = row;
  }
  return previous[b.length] ?? 3;
}

export function closestName(name: string, candidates: readonly string[]): string | undefined {
  let best: string | undefined;
  let bestDistance = 3;
  for (const candidate of candidates) {
    const d = distance(name.toLowerCase(), candidate.toLowerCase());
    if (d < bestDistance) {
      best = candidate;
      bestDistance = d;
    }
  }
  return best;
}
