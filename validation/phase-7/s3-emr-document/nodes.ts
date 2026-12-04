export type Json =
  null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type Obj = { readonly [key: string]: Json };

export function text(id: string, content: readonly Json[], style?: Obj, extra?: Obj): Obj {
  return {
    id,
    type: 'text',
    content,
    ...(style === undefined ? {} : { style }),
    ...(extra === undefined ? {} : extra),
  };
}

export function stack(id: string, children: readonly Json[], extra?: Obj): Obj {
  return { id, type: 'stack', children, ...(extra === undefined ? {} : extra) };
}

export function row(id: string, children: readonly Json[], extra?: Obj): Obj {
  return { id, type: 'row', children, ...(extra === undefined ? {} : extra) };
}

export function grid(
  id: string,
  columns: readonly Json[],
  children: readonly Json[],
  extra?: Obj,
): Obj {
  return { id, type: 'grid', columns, children, ...(extra === undefined ? {} : extra) };
}

export function divider(id: string, color: string, thickness: number, extra?: Obj): Obj {
  return { id, type: 'divider', color, thickness, ...(extra === undefined ? {} : extra) };
}

export function repeater(
  id: string,
  source: string,
  children: readonly Json[],
  empty?: readonly Json[],
): Obj {
  return {
    id,
    type: 'repeater',
    source: { path: source },
    children,
    ...(empty === undefined ? {} : { empty }),
  };
}

export function path(value: string, fallback?: Json): Obj {
  return fallback === undefined ? { path: value } : { path: value, fallback };
}
