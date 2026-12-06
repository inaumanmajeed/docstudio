import { createDefaultRegistry } from '../registry/builtins.js';
import type { Registry } from '../registry/types.js';
import type { Template, TemplateNode } from '../template/types.js';
import { parseComponentRef } from './refs.js';
import type { ComponentRef } from './types.js';

function childArrays(node: TemplateNode, registry: Registry): (readonly TemplateNode[])[] {
  const arrays: (readonly TemplateNode[])[] = [];
  if (node.type === 'component') {
    for (const children of Object.values(node.slots ?? {})) arrays.push(children);
    return arrays;
  }
  for (const slot of registry.get(node.type)?.childSlots ?? []) {
    const value: unknown = Reflect.get(node, slot);
    if (Array.isArray(value)) {
      arrays.push(value.filter((item): item is TemplateNode => isNode(item)));
    }
  }
  return arrays;
}

function isNode(value: unknown): value is TemplateNode {
  return typeof value === 'object' && value !== null && 'type' in value && 'id' in value;
}

export function extractDependencies(
  template: Template,
  registry: Registry = createDefaultRegistry(),
): readonly ComponentRef[] {
  const found = new Map<string, { alias: string | undefined; imported: boolean; used: boolean }>();
  for (const entry of template.imports ?? []) {
    found.set(entry.ref, { alias: entry.alias, imported: true, used: false });
  }
  const pending: TemplateNode[] = [
    ...template.body,
    ...(template.page?.header?.children ?? []),
    ...(template.page?.footer?.children ?? []),
    ...(template.page?.regions ?? []).flatMap((region) => region.children),
  ];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.type === 'component') {
      const existing = found.get(node.ref);
      if (existing === undefined) {
        found.set(node.ref, { alias: undefined, imported: false, used: true });
      } else {
        existing.used = true;
      }
    }
    for (const children of childArrays(node, registry)) pending.push(...children);
  }
  return [...found.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([ref, info]) => {
      const parsed = parseComponentRef(ref);
      return { ref, name: parsed.name, version: parsed.version, ...info };
    });
}
