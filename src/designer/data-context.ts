import {
  checkJsonData,
  DEFAULT_LIMITS,
  enterItem,
  evaluateExpression,
  inferDataSchema,
  isJsonValue,
  listBindingPaths,
  parseExpression,
  resolveSegments,
  rootScope,
  type DataSchema,
  type Diagnostic,
  type Expr,
  type JsonValue,
  type Limits,
  type PathNode,
  type Scope,
} from '../core/index.js';
import { isExpr } from './expression-edit.js';
import { isJsonObject, type NodeIndex } from './model.js';

export type SchemaSource = 'supplied' | 'inferred' | 'none';

export interface DataContextOptions {
  readonly sampleData: unknown;
  readonly dataSchema?: DataSchema;
  readonly limits?: Limits;
  readonly sampleLimit?: number;
  readonly sampleProps?: JsonValue;
}

export interface DataContext {
  readonly sample: JsonValue;
  readonly schema: DataSchema | undefined;
  readonly schemaSource: SchemaSource;
  readonly props: JsonValue | undefined;
  readonly propsSchema: DataSchema | undefined;
  readonly diagnostics: readonly Diagnostic[];
}

export interface SchemaScope {
  readonly root: DataSchema | undefined;
  readonly current: DataSchema | undefined;
  readonly parents: readonly (DataSchema | undefined)[];
  readonly rows: DataSchema | undefined;
  readonly props: DataSchema | undefined;
  readonly aliases: ReadonlyMap<string, DataSchema | undefined>;
}

export interface NodeScope {
  readonly schema: SchemaScope;
  readonly data: Scope | undefined;
  readonly depth: number;
  readonly hasRows: boolean;
}

export type ScopeSite = 'node' | 'row' | 'rows';

export interface PathChoice {
  readonly path: string;
  readonly type: string;
  readonly group: 'current' | 'root' | 'parent' | 'special';
}

const EMPTY_SAMPLE: JsonValue = {};
const MAX_CHOICES = 500;
const ARRAY_SCHEMA: DataSchema = { type: 'array' };

function isRecord(value: JsonValue | undefined): value is DataSchema {
  return isJsonObject(value);
}

export function createDataContext(options: DataContextOptions): DataContext {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const diagnostics: Diagnostic[] = [];
  let sample: JsonValue = EMPTY_SAMPLE;
  if (options.sampleData === undefined) {
    sample = EMPTY_SAMPLE;
  } else if (!isJsonValue(options.sampleData)) {
    diagnostics.push({
      code: 'INVALID_JSON_VALUE',
      severity: 'error',
      message: 'the sample data is not JSON',
      path: '',
    });
  } else {
    const checked = checkJsonData(options.sampleData, limits);
    diagnostics.push(...checked);
    if (!checked.some((entry) => entry.severity === 'error')) sample = options.sampleData;
  }
  const props =
    options.sampleProps !== undefined &&
    isJsonValue(options.sampleProps) &&
    checkJsonData(options.sampleProps, limits).every((entry) => entry.severity !== 'error')
      ? options.sampleProps
      : undefined;
  const propsSchema =
    props === undefined || !isJsonObject(props) ? undefined : inferDataSchema(props);
  const common = { sample, props, propsSchema, diagnostics };
  if (options.dataSchema !== undefined) {
    return { ...common, schema: options.dataSchema, schemaSource: 'supplied' };
  }
  const hasData =
    sample !== null &&
    typeof sample === 'object' &&
    (Array.isArray(sample) ? sample.length > 0 : Object.keys(sample).length > 0);
  if (!hasData) return { ...common, schema: undefined, schemaSource: 'none' };
  const inferOptions =
    options.sampleLimit === undefined ? {} : { sampleLimit: options.sampleLimit };
  return {
    ...common,
    schema: inferDataSchema(sample, inferOptions),
    schemaSource: 'inferred',
  };
}

function pathNodeOf(expr: Expr): PathNode | undefined {
  const parsed = parseExpression(expr);
  const root = parsed.expression?.root;
  return root !== undefined && root.kind === 'path' ? root : undefined;
}

function baseSchemaOf(node: PathNode, scope: SchemaScope): DataSchema | undefined {
  switch (node.base) {
    case 'root':
      return scope.root;
    case 'current':
      return node.parents === 0 ? scope.current : scope.parents[node.parents - 1];
    case 'rows':
      return scope.rows;
    case 'props':
      return scope.props;
    case 'alias':
      return node.alias === undefined ? undefined : scope.aliases.get(node.alias);
    case 'index':
    case 'count':
      return undefined;
  }
}

function schemaOfExpression(expr: Expr, scope: SchemaScope): DataSchema | undefined {
  const node = pathNodeOf(expr);
  if (node === undefined) return undefined;
  const base = baseSchemaOf(node, scope);
  if (base === undefined) return undefined;
  const resolution = resolveSegments(base, node.segments);
  return resolution.step.kind === 'found' ? resolution.step.schema : undefined;
}

function itemSchema(rows: DataSchema | undefined): DataSchema | undefined {
  const items = rows?.['items'];
  return isRecord(items) ? items : undefined;
}

export function ofScope(scope: NodeScope, source: Expr): NodeScope {
  const rows = schemaOfExpression(source, scope.schema);
  return {
    schema: {
      root: scope.schema.root,
      current: itemSchema(rows),
      parents: [scope.schema.current, ...scope.schema.parents],
      rows: scope.schema.rows,
      props: scope.schema.props,
      aliases: scope.schema.aliases,
    },
    data: undefined,
    depth: scope.depth + 1,
    hasRows: scope.hasRows,
  };
}

function enter(scope: NodeScope, source: Expr, site: ScopeSite, alias?: string): NodeScope {
  const rowsSchema = schemaOfExpression(source, scope.schema) ?? ARRAY_SCHEMA;
  const parsed = parseExpression(source);
  let rows: JsonValue[] | undefined;
  if (parsed.expression !== undefined && scope.data !== undefined) {
    const value = evaluateExpression(parsed.expression, scope.data).value;
    if (Array.isArray(value)) rows = value;
  }
  const first = rows?.[0];
  const schema: SchemaScope =
    site === 'rows'
      ? { ...scope.schema, rows: rowsSchema }
      : {
          root: scope.schema.root,
          current: itemSchema(rowsSchema),
          parents: [scope.schema.current, ...scope.schema.parents],
          rows: rowsSchema,
          props: scope.schema.props,
          aliases:
            alias === undefined
              ? scope.schema.aliases
              : new Map(scope.schema.aliases).set(alias, itemSchema(rowsSchema)),
        };
  if (site === 'rows') {
    return {
      schema,
      data: scope.data === undefined ? undefined : { ...scope.data, rows },
      depth: scope.depth,
      hasRows: true,
    };
  }
  return {
    schema,
    data:
      scope.data === undefined || rows === undefined || first === undefined
        ? undefined
        : enterItem(scope.data, first, 0, rows, alias),
    depth: scope.depth + 1,
    hasRows: true,
  };
}

export function scopeFor(
  context: DataContext,
  index: NodeIndex,
  id: string,
  site: ScopeSite = 'node',
): NodeScope {
  const chain: string[] = [];
  let entry = index.entries.get(id);
  while (entry !== undefined) {
    const container = entry.container;
    if (container.kind !== 'node' && container.kind !== 'slot') break;
    const owner = index.entries.get(container.id);
    if (owner === undefined) break;
    if (owner.type === 'repeater' && container.kind === 'node' && container.list === 'children') {
      chain.push(owner.id);
    }
    entry = owner;
  }
  let scope: NodeScope = {
    schema: {
      root: context.schema,
      current: context.schema,
      parents: [],
      rows: undefined,
      props: context.propsSchema,
      aliases: new Map(),
    },
    data: rootScope(context.sample, context.props),
    depth: 0,
    hasRows: false,
  };
  for (const ownerId of chain.reverse()) {
    const owner = index.entries.get(ownerId);
    const source: unknown = owner?.node['source'];
    const alias: unknown = owner?.node['as'];
    scope = enter(
      scope,
      isExpr(source) ? source : null,
      'row',
      typeof alias === 'string' ? alias : undefined,
    );
  }
  if (site !== 'node') {
    const own = index.entries.get(id);
    const source: unknown = own?.node['source'];
    if (own !== undefined && (own.type === 'table' || own.type === 'repeater')) {
      scope = enter(scope, isExpr(source) ? source : null, site);
    }
  }
  return scope;
}

function typeOfSchema(schema: DataSchema): string {
  const declared = schema['type'];
  if (typeof declared === 'string') return declared;
  if (Array.isArray(declared)) {
    return (
      declared.filter((item): item is string => typeof item === 'string').join('|') || 'unknown'
    );
  }
  return 'unknown';
}

export function pathChoices(scope: NodeScope): readonly PathChoice[] {
  const choices: PathChoice[] = [];
  const add = (
    prefix: string,
    schema: DataSchema | undefined,
    group: PathChoice['group'],
  ): void => {
    if (schema === undefined) return;
    for (const entry of listBindingPaths(schema, { maxPaths: MAX_CHOICES })) {
      if (choices.length >= MAX_CHOICES) return;
      const joined = entry.path.startsWith('[')
        ? `${prefix.replace(/\.$/, '')}${entry.path}`
        : `${prefix}${entry.path}`;
      choices.push({ path: joined, type: entry.type, group });
    }
  };
  add('', scope.schema.current, 'current');
  if (scope.depth > 0) {
    add('$root.', scope.schema.root, 'root');
    scope.schema.parents.forEach((parent, level) => {
      add('$parent.'.repeat(level + 1), parent, 'parent');
    });
  }
  add('$props.', scope.schema.props, 'special');
  for (const [name, aliasSchema] of scope.schema.aliases) {
    choices.push({
      path: `$as.${name}`,
      type: aliasSchema === undefined ? 'unknown' : typeOfSchema(aliasSchema),
      group: 'special',
    });
    add(`$as.${name}.`, aliasSchema, 'special');
  }
  if (scope.depth > 0) {
    choices.push({ path: '$index', type: 'number', group: 'special' });
    choices.push({ path: '$count', type: 'number', group: 'special' });
    choices.push({
      path: '$item',
      type: scope.schema.current === undefined ? 'unknown' : typeOfSchema(scope.schema.current),
      group: 'special',
    });
  }
  if (scope.hasRows) {
    choices.push({
      path: '$rows',
      type: scope.schema.rows === undefined ? 'array' : typeOfSchema(scope.schema.rows),
      group: 'special',
    });
  }
  return choices;
}

export function filterChoices(
  choices: readonly PathChoice[],
  query: string,
  limit = 50,
): readonly PathChoice[] {
  const needle = query.trim().toLowerCase();
  const matches =
    needle === ''
      ? choices
      : choices.filter((choice) => choice.path.toLowerCase().includes(needle));
  return matches.slice(0, limit);
}

export function unknownPathIn(expr: Expr, scope: NodeScope): boolean {
  const node = pathNodeOf(expr);
  if (node === undefined) return false;
  const base = baseSchemaOf(node, scope.schema);
  if (base === undefined) return false;
  return resolveSegments(base, node.segments).step.kind === 'missing';
}

export interface Truncation {
  readonly path: string;
  readonly total: number;
  readonly shown: number;
}

export interface CappedSample {
  readonly data: JsonValue;
  readonly truncations: readonly Truncation[];
}

const MAX_TRUNCATIONS = 20;
const MAX_CAP_DEPTH = 64;

export function capSample(sample: JsonValue, cap: number): CappedSample {
  const truncations: Truncation[] = [];
  const limit = Math.max(1, Math.floor(cap));
  const visit = (value: JsonValue, path: string, depth: number): JsonValue => {
    if (depth > MAX_CAP_DEPTH) return value;
    if (Array.isArray(value)) {
      const kept = value.length > limit ? value.slice(0, limit) : value;
      if (value.length > limit && truncations.length < MAX_TRUNCATIONS) {
        truncations.push({
          path: path === '' ? '(root)' : path,
          total: value.length,
          shown: limit,
        });
      }
      let changed = kept !== value;
      const next = kept.map((item, position) => {
        const result = visit(item, `${path}[${String(position)}]`, depth + 1);
        if (result !== item) changed = true;
        return result;
      });
      return changed ? next : value;
    }
    if (value !== null && typeof value === 'object') {
      let changed = false;
      const next: Record<string, JsonValue> = {};
      for (const key of Object.keys(value)) {
        const child = value[key];
        if (child === undefined) continue;
        const result = visit(child, path === '' ? key : `${path}.${key}`, depth + 1);
        if (result !== child) changed = true;
        next[key] = result;
      }
      return changed ? next : value;
    }
    return value;
  };
  const data = visit(sample, '', 0);
  return { data, truncations };
}
