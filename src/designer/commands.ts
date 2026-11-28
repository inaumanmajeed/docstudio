import {
  appendPointer,
  cloneJson,
  parsePointer,
  type JsonObject,
  type JsonValue,
} from '../core/index.js';
import { DEFAULT_FRAME, DEFAULT_NODE_FACTORIES, uniqueId, type NodeDefaults } from './factory.js';
import { applyOp, type PatchOp } from './json-patch.js';
import {
  buildIndex,
  containerPointer,
  isDescendantOrSelf,
  isJsonObject,
  type ContainerRef,
  type NodeEntry,
  type NodeIndex,
} from './model.js';

export type SetTarget =
  { readonly kind: 'template' } | { readonly kind: 'node'; readonly id: string };

export type Command =
  | {
      readonly kind: 'insert';
      readonly container: ContainerRef;
      readonly index?: number;
      readonly node: JsonObject;
    }
  | {
      readonly kind: 'insertType';
      readonly container: ContainerRef;
      readonly index?: number;
      readonly type: string;
    }
  | { readonly kind: 'delete'; readonly ids: readonly string[] }
  | { readonly kind: 'duplicate'; readonly id: string }
  | {
      readonly kind: 'move';
      readonly id: string;
      readonly container: ContainerRef;
      readonly index: number;
    }
  | {
      readonly kind: 'set';
      readonly target: SetTarget;
      readonly path: readonly string[];
      readonly value: JsonValue | undefined;
    }
  | { readonly kind: 'wrap'; readonly ids: readonly string[]; readonly type: string }
  | { readonly kind: 'unwrap'; readonly id: string }
  | { readonly kind: 'replaceDocument'; readonly document: JsonValue }
  | { readonly kind: 'batch'; readonly commands: readonly Command[]; readonly label?: string };

export type Plan =
  | {
      readonly ok: true;
      readonly ops: readonly PatchOp[];
      readonly selection: readonly string[] | undefined;
    }
  | { readonly ok: false; readonly reason: string };

export interface PlanContext {
  readonly factories?: NodeDefaults;
  readonly maxOps?: number;
}

export const DEFAULT_MAX_OPS = 50_000;
const PROTECTED_KEYS = new Set(['id', 'type']);
const LIST_KEYS = new Set(['children', 'empty', 'slots']);
const CONTAINER_TYPES = new Set(['stack', 'row', 'grid', 'fixed', 'section', 'repeater']);
const WRAPPERS = new Set(['stack', 'row', 'grid', 'section']);

class Workspace {
  doc: JsonValue;
  readonly ops: PatchOp[] = [];
  private cached: NodeIndex | undefined;
  readonly maxOps: number;

  constructor(doc: JsonValue, maxOps: number) {
    this.doc = doc;
    this.maxOps = maxOps;
  }

  index(): NodeIndex {
    this.cached ??= buildIndex(this.doc);
    return this.cached;
  }

  apply(op: PatchOp): string | undefined {
    if (this.ops.length >= this.maxOps) return 'too many operations in one command';
    const result = applyOp(this.doc, op);
    if (!result.ok) return result.reason;
    this.doc = result.doc;
    this.cached = undefined;
    this.ops.push(op);
    return undefined;
  }

  get(pointer: string): JsonValue | undefined {
    const segments = parsePointer(pointer);
    if (segments === undefined) return undefined;
    let current: JsonValue | undefined = this.doc;
    for (const segment of segments) {
      if (Array.isArray(current)) current = current[Number(segment)];
      else if (isJsonObject(current) && Object.hasOwn(current, segment)) current = current[segment];
      else return undefined;
    }
    return current;
  }
}

function fail(reason: string): Plan {
  return { ok: false, reason };
}

function collectIds(node: JsonValue, into: string[]): void {
  const stack: JsonValue[] = [node];
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    if (Array.isArray(item)) {
      for (const child of item) stack.push(child);
    } else if (isJsonObject(item)) {
      if (typeof item['id'] === 'string' && typeof item['type'] === 'string') into.push(item['id']);
      for (const key of ['children', 'empty']) {
        const list = item[key];
        if (Array.isArray(list)) stack.push(list);
      }
      const slots = item['slots'];
      if (isJsonObject(slots)) for (const list of Object.values(slots)) stack.push(list);
    }
  }
}

function regionPointer(container: ContainerRef): string | undefined {
  if (container.kind === 'header') return '/page/header';
  if (container.kind === 'footer') return '/page/footer';
  return undefined;
}

function ensureList(ws: Workspace, container: ContainerRef): string | undefined {
  const existing = containerPointer(ws.index(), container);
  if (container.kind === 'body') return existing;
  const region = regionPointer(container);
  if (region !== undefined) {
    if (ws.get(`${region}/children`) !== undefined) return existing;
    if (ws.get('/page') === undefined) {
      const key = region === '/page/header' ? 'header' : 'footer';
      const error = ws.apply({
        op: 'add',
        path: '/page',
        value: { [key]: { height: 20, children: [] } },
      });
      return error === undefined ? existing : undefined;
    }
    if (ws.get(region) === undefined) {
      const error = ws.apply({ op: 'add', path: region, value: { height: 20, children: [] } });
      return error === undefined ? existing : undefined;
    }
    const error = ws.apply({ op: 'add', path: `${region}/children`, value: [] });
    return error === undefined ? existing : undefined;
  }
  if (container.kind === 'node') {
    const entry = ws.index().entries.get(container.id);
    if (entry === undefined) return undefined;
    if (ws.get(`${entry.pointer}/${container.list}`) === undefined) {
      const allowed =
        container.list === 'empty' ? entry.type === 'repeater' : CONTAINER_TYPES.has(entry.type);
      if (!allowed) return undefined;
      const error = ws.apply({ op: 'add', path: `${entry.pointer}/${container.list}`, value: [] });
      if (error !== undefined) return undefined;
    }
    return containerPointer(ws.index(), container);
  }
  if (container.kind !== 'slot') return undefined;
  const entry = ws.index().entries.get(container.id);
  if (entry === undefined || entry.type !== 'component') return undefined;
  if (ws.get(`${entry.pointer}/slots`) === undefined) {
    const error = ws.apply({ op: 'add', path: `${entry.pointer}/slots`, value: {} });
    if (error !== undefined) return undefined;
  }
  const pointer = containerPointer(ws.index(), container);
  if (pointer !== undefined && ws.get(pointer) === undefined) {
    if (ws.apply({ op: 'add', path: pointer, value: [] }) !== undefined) return undefined;
  }
  return pointer;
}

function containerIsFixed(ws: Workspace, container: ContainerRef): boolean {
  if (container.kind !== 'node' || container.list !== 'children') return false;
  return ws.index().entries.get(container.id)?.type === 'fixed';
}

function adjustFrame(node: JsonObject, intoFixed: boolean): JsonObject {
  const copy = cloneJson(node);
  if (!isJsonObject(copy)) return node;
  if (intoFixed) {
    if (copy['frame'] === undefined) copy['frame'] = { ...DEFAULT_FRAME };
  } else {
    Reflect.deleteProperty(copy, 'frame');
  }
  return copy;
}

function insertInto(
  ws: Workspace,
  container: ContainerRef,
  requestedIndex: number | undefined,
  node: JsonObject,
): string | undefined {
  const ids: string[] = [];
  collectIds(node, ids);
  if (ids.length === 0 || typeof node['id'] !== 'string') return 'node needs an id and a type';
  const unique = new Set(ids);
  if (unique.size !== ids.length) return 'node contains duplicate ids';
  for (const id of ids) if (ws.index().entries.has(id)) return `id ${id} already exists`;
  const list = ensureList(ws, container);
  if (list === undefined) return 'container not found';
  const current = ws.get(list);
  if (!Array.isArray(current)) return 'container is not a list';
  const position =
    requestedIndex === undefined ? current.length : Math.min(requestedIndex, current.length);
  if (!Number.isInteger(position) || position < 0) {
    return 'index out of range';
  }
  const prepared = adjustFrame(node, containerIsFixed(ws, container));
  return ws.apply({ op: 'add', path: appendPointer(list, position), value: prepared });
}

function reverseDocumentOrder(entries: readonly NodeEntry[]): NodeEntry[] {
  const keyOf = (entry: NodeEntry): string[] => parsePointer(entry.pointer) ?? [];
  return [...entries].sort((a, b) => {
    const left = keyOf(a);
    const right = keyOf(b);
    const length = Math.min(left.length, right.length);
    for (let i = 0; i < length; i += 1) {
      const l = left[i] ?? '';
      const r = right[i] ?? '';
      if (l === r) continue;
      const ln = Number(l);
      const rn = Number(r);
      if (Number.isInteger(ln) && Number.isInteger(rn)) return rn - ln;
      return r < l ? -1 : 1;
    }
    return right.length - left.length;
  });
}

function planDelete(ws: Workspace, ids: readonly string[]): Plan {
  const index = ws.index();
  const unique = [...new Set(ids)];
  const entries: NodeEntry[] = [];
  for (const id of unique) {
    const entry = index.entries.get(id);
    if (entry === undefined) return fail(`node ${id} not found`);
    entries.push(entry);
  }
  const roots = entries.filter(
    (entry) =>
      !entries.some((other) => other !== entry && isDescendantOrSelf(index, other.id, entry.id)),
  );
  if (roots.length === 0) return fail('nothing to delete');
  for (const entry of reverseDocumentOrder(roots)) {
    const error = ws.apply({ op: 'remove', path: entry.pointer });
    if (error !== undefined) return fail(error);
  }
  return { ok: true, ops: ws.ops, selection: [] };
}

function renameIds(node: JsonObject, index: NodeIndex, taken: Set<string>): JsonObject {
  const copy = cloneJson(node);
  if (!isJsonObject(copy)) return node;
  const stack: JsonObject[] = [copy];
  for (let item = stack.pop(); item !== undefined; item = stack.pop()) {
    const id = item['id'];
    if (typeof id === 'string' && typeof item['type'] === 'string') {
      const next = uniqueId(index, id.replace(/-\d+$/, ''), taken);
      taken.add(next);
      item['id'] = next;
    }
    const lists: JsonValue[] = [];
    for (const key of ['children', 'empty']) {
      const value = item[key];
      if (Array.isArray(value)) lists.push(...value);
    }
    const slots = item['slots'];
    if (isJsonObject(slots)) {
      for (const value of Object.values(slots)) if (Array.isArray(value)) lists.push(...value);
    }
    for (const child of lists) if (isJsonObject(child)) stack.push(child);
  }
  return copy;
}

function planDuplicate(ws: Workspace, id: string): Plan {
  const entry = ws.index().entries.get(id);
  if (entry === undefined) return fail(`node ${id} not found`);
  const taken = new Set<string>();
  const copy = renameIds(entry.node, ws.index(), taken);
  const frame = copy['frame'];
  if (isJsonObject(frame) && typeof frame['x'] === 'number' && typeof frame['y'] === 'number') {
    copy['frame'] = { ...frame, x: frame['x'] + 5, y: frame['y'] + 5 };
  }
  const error = insertInto(ws, entry.container, entry.index + 1, copy);
  if (error !== undefined) return fail(error);
  const newId = copy['id'];
  return { ok: true, ops: ws.ops, selection: typeof newId === 'string' ? [newId] : undefined };
}

function planMove(ws: Workspace, id: string, container: ContainerRef, index: number): Plan {
  const start = ws.index();
  const entry = start.entries.get(id);
  if (entry === undefined) return fail(`node ${id} not found`);
  if (container.kind === 'node' && isDescendantOrSelf(start, id, container.id)) {
    return fail('cannot move a node into itself');
  }
  if (container.kind === 'slot' && isDescendantOrSelf(start, id, container.id)) {
    return fail('cannot move a node into itself');
  }
  const targetBefore = containerPointer(start, container);
  const sameList = targetBefore === entry.listPointer;
  const adjusted = sameList && entry.index < index ? index - 1 : index;
  if (sameList && adjusted === entry.index) return fail('node is already at that position');
  const node = entry.node;
  const removeError = ws.apply({ op: 'remove', path: entry.pointer });
  if (removeError !== undefined) return fail(removeError);
  const error = insertInto(ws, container, adjusted, node);
  if (error !== undefined) return fail(error);
  return { ok: true, ops: ws.ops, selection: [id] };
}

function pruneTarget(ws: Workspace, base: string, path: readonly string[]): void {
  for (let depth = path.length - 1; depth >= 1; depth -= 1) {
    const pointer = path.slice(0, depth).reduce((acc, seg) => appendPointer(acc, seg), base);
    const value = ws.get(pointer);
    if (isJsonObject(value) && Object.keys(value).length === 0) {
      if (ws.apply({ op: 'remove', path: pointer }) !== undefined) return;
    } else {
      return;
    }
  }
}

function planSet(
  ws: Workspace,
  target: SetTarget,
  path: readonly string[],
  value: JsonValue | undefined,
): Plan {
  if (path.length === 0) return fail('empty property path');
  let base = '';
  if (target.kind === 'node') {
    const entry = ws.index().entries.get(target.id);
    if (entry === undefined) return fail(`node ${target.id} not found`);
    base = entry.pointer;
    const first = path[0] ?? '';
    if (PROTECTED_KEYS.has(first) || LIST_KEYS.has(first)) {
      return fail(`property ${first} is edited through structural commands`);
    }
  } else {
    const first = path[0] ?? '';
    if (first === 'body') return fail('body is edited through structural commands');
  }
  for (let depth = 1; depth <= path.length; depth += 1) {
    const pointer = path.slice(0, depth).reduce((acc, seg) => appendPointer(acc, seg), base);
    const existing = ws.get(pointer);
    const last = depth === path.length;
    if (last) {
      if (value === undefined) {
        if (existing === undefined) return { ok: true, ops: [], selection: undefined };
        const error = ws.apply({ op: 'remove', path: pointer });
        if (error !== undefined) return fail(error);
        pruneTarget(ws, base, path);
      } else {
        const error = ws.apply(
          existing === undefined
            ? { op: 'add', path: pointer, value }
            : { op: 'replace', path: pointer, value },
        );
        if (error !== undefined) return fail(error);
      }
    } else if (existing === undefined) {
      if (value === undefined) return { ok: true, ops: [], selection: undefined };
      const error = ws.apply({ op: 'add', path: pointer, value: {} });
      if (error !== undefined) return fail(error);
    } else if (!isJsonObject(existing)) {
      return fail(`cannot set inside a non-object at ${pointer}`);
    }
  }
  return { ok: true, ops: ws.ops, selection: undefined };
}

function planWrap(
  ws: Workspace,
  ids: readonly string[],
  type: string,
  factories: NodeDefaults,
): Plan {
  if (!WRAPPERS.has(type)) return fail(`cannot wrap in ${type}`);
  const factory = factories[type];
  if (factory === undefined) return fail(`unknown wrapper ${type}`);
  const index = ws.index();
  const unique = [...new Set(ids)];
  const entries: NodeEntry[] = [];
  for (const id of unique) {
    const entry = index.entries.get(id);
    if (entry === undefined) return fail(`node ${id} not found`);
    entries.push(entry);
  }
  const first = entries[0];
  if (first === undefined) return fail('nothing to wrap');
  if (entries.some((entry) => entry.listPointer !== first.listPointer)) {
    return fail('nodes to wrap must share one parent');
  }
  if (containerIsFixed(ws, first.container))
    return fail('nodes in a fixed region cannot be wrapped');
  entries.sort((a, b) => a.index - b.index);
  const wrapper = factory();
  const id = uniqueId(index, type, new Set());
  const children: JsonValue[] = entries.map((entry) => {
    const copy = cloneJson(entry.node);
    return copy;
  });
  wrapper['id'] = id;
  wrapper['children'] = children;
  const at = first.index;
  const container = first.container;
  for (const entry of [...entries].reverse()) {
    const error = ws.apply({ op: 'remove', path: entry.pointer });
    if (error !== undefined) return fail(error);
  }
  const list = containerPointer(ws.index(), container);
  if (list === undefined) return fail('container not found');
  const error = ws.apply({ op: 'add', path: appendPointer(list, at), value: wrapper });
  if (error !== undefined) return fail(error);
  return { ok: true, ops: ws.ops, selection: [id] };
}

function planUnwrap(ws: Workspace, id: string): Plan {
  const entry = ws.index().entries.get(id);
  if (entry === undefined) return fail(`node ${id} not found`);
  const children = entry.node['children'];
  if (!Array.isArray(children) || entry.type === 'repeater' || entry.type === 'fixed') {
    return fail('node cannot be unwrapped');
  }
  if (containerIsFixed(ws, entry.container))
    return fail('node in a fixed region cannot be unwrapped');
  const lifted = children.map((child) => cloneJson(child));
  const error = ws.apply({ op: 'remove', path: entry.pointer });
  if (error !== undefined) return fail(error);
  const selection: string[] = [];
  for (let i = 0; i < lifted.length; i += 1) {
    const child = lifted[i];
    if (child === undefined) continue;
    const addError = ws.apply({
      op: 'add',
      path: appendPointer(entry.listPointer, entry.index + i),
      value: child,
    });
    if (addError !== undefined) return fail(addError);
    if (isJsonObject(child) && typeof child['id'] === 'string') selection.push(child['id']);
  }
  return { ok: true, ops: ws.ops, selection };
}

function planInto(ws: Workspace, command: Command, context: PlanContext): Plan {
  switch (command.kind) {
    case 'insert': {
      const error = insertInto(ws, command.container, command.index, command.node);
      if (error !== undefined) return fail(error);
      const id = command.node['id'];
      return { ok: true, ops: ws.ops, selection: typeof id === 'string' ? [id] : undefined };
    }
    case 'insertType': {
      const factories = context.factories ?? DEFAULT_NODE_FACTORIES;
      const factory = factories[command.type];
      if (factory === undefined) return fail(`no default node for ${command.type}`);
      const node = factory();
      node['id'] = uniqueId(ws.index(), command.type, new Set());
      const error = insertInto(ws, command.container, command.index, node);
      if (error !== undefined) return fail(error);
      return { ok: true, ops: ws.ops, selection: [node['id']] };
    }
    case 'delete':
      return planDelete(ws, command.ids);
    case 'duplicate':
      return planDuplicate(ws, command.id);
    case 'move':
      return planMove(ws, command.id, command.container, command.index);
    case 'set':
      return planSet(ws, command.target, command.path, command.value);
    case 'wrap':
      return planWrap(ws, command.ids, command.type, context.factories ?? DEFAULT_NODE_FACTORIES);
    case 'unwrap':
      return planUnwrap(ws, command.id);
    case 'replaceDocument': {
      const error = ws.apply({ op: 'replace', path: '', value: command.document });
      return error === undefined ? { ok: true, ops: ws.ops, selection: [] } : fail(error);
    }
    case 'batch': {
      let selection: readonly string[] | undefined;
      for (const inner of command.commands) {
        const result = planInto(ws, inner, context);
        if (!result.ok) return result;
        if (result.selection !== undefined) selection = result.selection;
      }
      return { ok: true, ops: ws.ops, selection };
    }
  }
}

export function planCommand(doc: JsonValue, command: Command, context: PlanContext = {}): Plan {
  const ws = new Workspace(doc, context.maxOps ?? DEFAULT_MAX_OPS);
  const plan = planInto(ws, command, context);
  if (!plan.ok) return plan;
  return { ok: true, ops: [...ws.ops], selection: plan.selection };
}
