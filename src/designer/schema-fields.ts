import { TEMPLATE_SCHEMA, isJsonValue, isPlainObject, type JsonValue } from '../core/index.js';

export type FieldKind =
  'text' | 'number' | 'integer' | 'select' | 'boolean' | 'color' | 'size' | 'json';

export interface FieldSpec {
  readonly key: string;
  readonly kind: FieldKind;
  readonly options?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly required: boolean;
  readonly expression?: true;
}

type Schema = Readonly<Record<string, unknown>>;

const COMMON_KEYS = new Set([
  'id',
  'type',
  'name',
  'style',
  'styleRef',
  'styleWhen',
  'when',
  'frame',
  'break',
  'children',
  'empty',
  'slots',
  'slot',
  'props',
  'ref',
]);

function defs(): Schema {
  const value: unknown = TEMPLATE_SCHEMA.$defs;
  return isPlainObject(value) ? value : {};
}

function resolve(schema: unknown): Schema {
  if (!isPlainObject(schema)) return {};
  const ref = schema['$ref'];
  if (typeof ref === 'string' && ref.startsWith('#/$defs/')) {
    const target = defs()[ref.slice('#/$defs/'.length)];
    return isPlainObject(target) ? target : {};
  }
  return schema;
}

function numberBound(schema: Schema, key: 'minimum' | 'maximum'): number | undefined {
  const value = schema[key];
  return typeof value === 'number' ? value : undefined;
}

function strings(values: unknown): string[] {
  return Array.isArray(values) ? values.filter((v): v is string => typeof v === 'string') : [];
}

function branches(schema: Schema): Schema[] {
  const any = schema['anyOf'];
  return Array.isArray(any) ? any.map((entry) => resolve(entry)) : [];
}

function bounds(schema: Schema): { min?: number; max?: number } {
  const min = numberBound(schema, 'minimum');
  const max = numberBound(schema, 'maximum');
  return { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) };
}

export function fieldFromSchema(key: string, raw: unknown, required: boolean): FieldSpec {
  const original = isPlainObject(raw) ? raw : {};
  const refName = typeof original['$ref'] === 'string' ? original['$ref'] : '';
  const schema = resolve(raw);
  if (refName === '#/$defs/color') return { key, kind: 'color', required };
  if (refName === '#/$defs/size') return { key, kind: 'size', required };
  if (refName === '#/$defs/expr') return { key, kind: 'json', required, expression: true };
  const enumeration = strings(schema['enum']);
  if (enumeration.length > 0) return { key, kind: 'select', options: enumeration, required };
  if (schema['type'] === 'boolean') return { key, kind: 'boolean', required };
  if (schema['type'] === 'integer') return { key, kind: 'integer', ...bounds(schema), required };
  if (schema['type'] === 'number') return { key, kind: 'number', ...bounds(schema), required };
  if (schema['type'] === 'string') return { key, kind: 'text', required };
  const parts = branches(schema);
  const presets = parts.flatMap((part) => strings(part['enum']));
  if (presets.length > 0) return { key, kind: 'select', options: presets, required };
  const number = parts.find((part) => part['type'] === 'number');
  if (number !== undefined) return { key, kind: 'number', ...bounds(number), required };
  const text = parts.find((part) => part['type'] === 'string');
  if (text !== undefined) return { key, kind: 'text', required };
  return { key, kind: 'json', required };
}

function fieldsOf(definition: Schema, skip: ReadonlySet<string>): FieldSpec[] {
  const properties = definition['properties'];
  if (!isPlainObject(properties)) return [];
  const required = new Set(strings(definition['required']));
  return Object.keys(properties)
    .filter((key) => !skip.has(key))
    .map((key) => fieldFromSchema(key, properties[key], required.has(key)));
}

export function nodeFields(type: string): readonly FieldSpec[] {
  const definition = defs()[`node_${type}`];
  if (!isPlainObject(definition)) return [];
  return fieldsOf(definition, COMMON_KEYS);
}

export function styleFields(): readonly FieldSpec[] {
  const style = defs()['style'];
  return isPlainObject(style) ? fieldsOf(style, new Set()) : [];
}

export function frameFields(): readonly FieldSpec[] {
  const frame = defs()['frame'];
  return isPlainObject(frame) ? fieldsOf(frame, new Set()) : [];
}

export function sizeFields(): readonly FieldSpec[] {
  const node = defs()['node_text'];
  if (!isPlainObject(node)) return [];
  return fieldsOf(node, new Set([...COMMON_KEYS, 'content'])).filter(
    (field) => field.key === 'width' || field.key === 'height',
  );
}

export type ParsedValue =
  | { readonly ok: true; readonly value: JsonValue | undefined }
  | { readonly ok: false; readonly message: string };

export function parseFieldValue(field: FieldSpec, input: string): ParsedValue {
  const trimmed = input.trim();
  if (trimmed === '') {
    return field.required
      ? { ok: false, message: 'a value is required' }
      : { ok: true, value: undefined };
  }
  switch (field.kind) {
    case 'text':
    case 'color':
      return { ok: true, value: input };
    case 'select':
      return field.options?.includes(trimmed) === true
        ? { ok: true, value: trimmed }
        : { ok: false, message: 'choose one of the listed values' };
    case 'boolean':
      return { ok: true, value: trimmed === 'true' };
    case 'number':
    case 'integer': {
      const value = Number(trimmed);
      if (!Number.isFinite(value)) return { ok: false, message: 'enter a number' };
      if (field.kind === 'integer' && !Number.isInteger(value)) {
        return { ok: false, message: 'enter a whole number' };
      }
      if (field.min !== undefined && value < field.min) {
        return { ok: false, message: `minimum is ${String(field.min)}` };
      }
      if (field.max !== undefined && value > field.max) {
        return { ok: false, message: `maximum is ${String(field.max)}` };
      }
      return { ok: true, value };
    }
    case 'size': {
      if (/^(auto|[0-9]+(\.[0-9]+)?%)$/.test(trimmed)) return { ok: true, value: trimmed };
      const value = Number(trimmed);
      return Number.isFinite(value) && value >= 0 && value <= 10000
        ? { ok: true, value }
        : { ok: false, message: 'enter millimetres, a percentage or auto' };
    }
    case 'json': {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        return isJsonValue(parsed)
          ? { ok: true, value: parsed }
          : { ok: false, message: 'enter valid JSON' };
      } catch {
        return { ok: false, message: 'enter valid JSON' };
      }
    }
  }
}

export interface PathField {
  readonly path: readonly string[];
  readonly spec: FieldSpec;
}

function property(schema: Schema, key: string): Schema {
  const properties = schema['properties'];
  return isPlainObject(properties) ? resolve(properties[key]) : {};
}

export function templateFields(): readonly PathField[] {
  const root: Schema = TEMPLATE_SCHEMA;
  const config = property(root, 'config');
  const page = property(config, 'page');
  const result: PathField[] = [];
  const pageProps = page['properties'];
  if (isPlainObject(pageProps)) {
    for (const key of Object.keys(pageProps)) {
      result.push({
        path: ['config', 'page', key],
        spec: fieldFromSchema(key, pageProps[key], false),
      });
    }
  }
  for (const key of ['locale', 'missingData', 'theme']) {
    const configProps = config['properties'];
    if (isPlainObject(configProps)) {
      result.push({ path: ['config', key], spec: fieldFromSchema(key, configProps[key], false) });
    }
  }
  for (const key of ['name', 'description']) {
    const rootProps = root['properties'];
    if (isPlainObject(rootProps)) {
      result.push({ path: [key], spec: fieldFromSchema(key, rootProps[key], false) });
    }
  }
  return result;
}
