import { parseComponentRef, type JsonObject, type JsonValue } from '../core/index.js';
import { isJsonObject } from './model.js';

export interface CatalogEntry {
  readonly id: string;
  readonly kind: 'template' | 'component';
  readonly ref?: string;
  readonly template: JsonValue;
}

export interface Catalog {
  entries(): Iterable<CatalogEntry>;
}

export interface Dependent {
  readonly id: string;
  readonly kind: 'template' | 'component';
  readonly direct: boolean;
  readonly via: readonly string[];
}

const MAX_VISITED = 200_000;

export function referencesOf(template: JsonValue): readonly string[] {
  const found = new Set<string>();
  const stack: JsonValue[] = [template];
  let visited = 0;
  for (let item = stack.pop(); item !== undefined && visited < MAX_VISITED; item = stack.pop()) {
    visited += 1;
    if (Array.isArray(item)) {
      for (const child of item) stack.push(child);
    } else if (isJsonObject(item)) {
      if (item['type'] === 'component' && typeof item['ref'] === 'string') found.add(item['ref']);
      const imports = item['imports'];
      if (Array.isArray(imports)) {
        for (const entry of imports) {
          if (isJsonObject(entry) && typeof entry['ref'] === 'string') found.add(entry['ref']);
        }
      }
      for (const value of Object.values(item)) {
        if (typeof value === 'object' && value !== null) stack.push(value);
      }
    }
  }
  return [...found].sort();
}

export function findDependents(catalog: Catalog, ref: string): readonly Dependent[] {
  const entries = [...catalog.entries()];
  const edges = new Map<string, readonly string[]>();
  for (const entry of entries) edges.set(entry.id, referencesOf(entry.template));
  const result = new Map<string, Dependent>();
  const queue: {
    readonly ref: string;
    readonly via: readonly string[];
    readonly direct: boolean;
  }[] = [{ ref, via: [], direct: true }];
  const seen = new Set<string>([ref]);
  for (let step = queue.shift(); step !== undefined; step = queue.shift()) {
    for (const entry of entries) {
      if (result.has(entry.id)) continue;
      if (edges.get(entry.id)?.includes(step.ref) !== true) continue;
      result.set(entry.id, { id: entry.id, kind: entry.kind, direct: step.direct, via: step.via });
      if (entry.kind === 'component' && entry.ref !== undefined && !seen.has(entry.ref)) {
        seen.add(entry.ref);
        queue.push({ ref: entry.ref, via: [...step.via, entry.ref], direct: false });
      }
    }
  }
  return [...result.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export interface RewriteResult {
  readonly document: JsonValue;
  readonly changed: number;
}

function mapRef(ref: unknown, match: (ref: string) => string | undefined): string | undefined {
  return typeof ref === 'string' ? match(ref) : undefined;
}

function rewriteNode(
  node: JsonValue,
  match: (ref: string) => string | undefined,
  counter: { n: number },
): JsonValue {
  if (Array.isArray(node)) return node.map((child) => rewriteNode(child, match, counter));
  if (!isJsonObject(node)) return node;
  const next: JsonObject = {};
  for (const [key, value] of Object.entries(node)) {
    next[key] =
      typeof value === 'object' && value !== null ? rewriteNode(value, match, counter) : value;
  }
  if (node['type'] === 'component') {
    const replaced = mapRef(node['ref'], match);
    if (replaced !== undefined) {
      next['ref'] = replaced;
      counter.n += 1;
    }
  }
  return next;
}

export function rewriteReferences(
  document: JsonValue,
  match: (ref: string) => string | undefined,
): RewriteResult {
  if (!isJsonObject(document)) return { document, changed: 0 };
  const counter = { n: 0 };
  const body = rewriteNode(document['body'] ?? [], match, counter);
  const page =
    document['page'] === undefined ? undefined : rewriteNode(document['page'], match, counter);
  let imports = document['imports'];
  if (Array.isArray(imports)) {
    const seen = new Set<string>();
    const rewritten: JsonValue[] = [];
    for (const entry of imports) {
      if (!isJsonObject(entry)) {
        rewritten.push(entry);
        continue;
      }
      const replaced = mapRef(entry['ref'], match);
      const ref = replaced ?? (typeof entry['ref'] === 'string' ? entry['ref'] : '');
      if (replaced !== undefined) counter.n += 1;
      if (seen.has(ref)) continue;
      seen.add(ref);
      rewritten.push(replaced === undefined ? entry : { ...entry, ref: replaced });
    }
    imports = rewritten;
  }
  if (counter.n === 0) return { document, changed: 0 };
  const next: JsonObject = { ...document, body };
  if (page !== undefined) next['page'] = page;
  if (imports !== undefined) next['imports'] = imports;
  return { document: next, changed: counter.n };
}

export function repin(document: JsonValue, from: string, to: string): RewriteResult {
  return rewriteReferences(document, (ref) => (ref === from ? to : undefined));
}

export function repinAll(document: JsonValue, name: string, to: string): RewriteResult {
  const target = `${name}@${to}`;
  return rewriteReferences(document, (ref) => {
    const parsed = parseComponentRef(ref);
    return parsed.name === name && ref !== target ? target : undefined;
  });
}

export function uniqueAlias(imports: readonly JsonValue[], name: string): string {
  const taken = new Set(
    imports.flatMap((entry) =>
      isJsonObject(entry) && typeof entry['alias'] === 'string' ? [entry['alias']] : [],
    ),
  );
  const stem = /^[A-Za-z]/.test(name) ? name : `c${name}`;
  if (!taken.has(stem)) return stem.slice(0, 64);
  for (let counter = 2; ; counter += 1) {
    const candidate = `${stem}${String(counter)}`.slice(0, 64);
    if (!taken.has(candidate)) return candidate;
  }
}

export function addImport(document: JsonValue, ref: string): RewriteResult {
  if (!isJsonObject(document)) return { document, changed: 0 };
  const imports = Array.isArray(document['imports']) ? [...document['imports']] : [];
  const present = imports.some((entry) => isJsonObject(entry) && entry['ref'] === ref);
  if (present) return { document, changed: 0 };
  const name = parseComponentRef(ref).name;
  imports.push({ alias: uniqueAlias(imports, name), ref });
  return { document: { ...document, imports }, changed: 1 };
}
