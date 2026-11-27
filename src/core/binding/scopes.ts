import type { JsonValue } from '../json.js';
import type { Scope } from '../expr/evaluate.js';

export function enterItem(parent: Scope, item: JsonValue, index: number, rows: JsonValue[]): Scope {
  return { root: parent.root, current: item, parent, index, rows, props: parent.props };
}

export function enterProps(scope: Scope, props: JsonValue): Scope {
  return {
    root: scope.root,
    current: scope.current,
    parent: scope.parent,
    index: scope.index,
    rows: scope.rows,
    props,
  };
}

interface CursorScope {
  root: JsonValue;
  current: JsonValue;
  parent: Scope | undefined;
  index: number | undefined;
  rows: JsonValue[] | undefined;
  props: JsonValue | undefined;
}

export interface ItemCursor {
  at(index: number): Scope;
}

export function createItemCursor(parent: Scope, rows: JsonValue[]): ItemCursor {
  const scope: CursorScope = {
    root: parent.root,
    current: null,
    parent,
    index: 0,
    rows,
    props: parent.props,
  };
  return {
    at(index: number): Scope {
      scope.current = rows[index] ?? null;
      scope.index = index;
      return scope;
    },
  };
}
