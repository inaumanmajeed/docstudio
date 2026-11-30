import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useId, useState } from 'react';
import type { JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { declaredSlots } from './component-info.js';
import { scopeFor } from './data-context.js';
import { isExpr } from './expression-edit.js';
import { previewExpression } from './expression-preview.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { typeLabel } from './messages.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Group } from './ui/primitives.js';

export interface LayerNode {
  readonly id: string;
  readonly type: string;
  readonly name: string | undefined;
  readonly children: readonly LayerNode[];
  readonly region?:
    | { readonly owner: string; readonly kind: 'empty' }
    | { readonly owner: string; readonly kind: 'slot'; readonly name: string };
}

function layerList(
  list: JsonValue | undefined,
  depth: number,
  slotsOf: (ref: unknown) => readonly string[] = () => [],
): LayerNode[] {
  if (!Array.isArray(list) || depth > 64) return [];
  const result: LayerNode[] = [];
  for (const node of list) {
    if (!isJsonObject(node) || typeof node['id'] !== 'string' || typeof node['type'] !== 'string')
      continue;
    const id = node['id'];
    const slots = node['slots'];
    const slotRegions: LayerNode[] = [];
    if (node['type'] === 'component') {
      const present = isJsonObject(slots) ? Object.keys(slots) : [];
      for (const name of [...new Set([...slotsOf(node['ref']), ...present])].sort()) {
        slotRegions.push({
          id: `${id}::slot:${name}`,
          type: 'slotRegion',
          name,
          region: { owner: id, kind: 'slot', name },
          children: isJsonObject(slots) ? layerList(slots[name], depth + 1, slotsOf) : [],
        });
      }
    }
    const emptyRegion: LayerNode[] =
      node['type'] === 'repeater'
        ? [
            {
              id: `${id}::empty`,
              type: 'emptyState',
              name: undefined,
              region: { owner: id, kind: 'empty' },
              children: layerList(node['empty'], depth + 1, slotsOf),
            },
          ]
        : layerList(node['empty'], depth + 1, slotsOf);
    result.push({
      id,
      type: node['type'],
      name: typeof node['name'] === 'string' ? node['name'] : undefined,
      children: [
        ...layerList(node['children'], depth + 1, slotsOf),
        ...emptyRegion,
        ...slotRegions,
      ],
    });
  }
  return result;
}

export interface LayerGroup {
  readonly key: 'header' | 'body' | 'footer';
  readonly nodes: readonly LayerNode[];
}

export function layerGroups(
  document: JsonValue,
  slotsOf: (ref: unknown) => readonly string[] = () => [],
): LayerGroup[] {
  if (!isJsonObject(document)) return [];
  const page = document['page'];
  const region = (key: 'header' | 'footer'): LayerNode[] =>
    isJsonObject(page) && isJsonObject(page[key])
      ? layerList(page[key]['children'], 0, slotsOf)
      : [];
  return [
    { key: 'header', nodes: region('header') },
    { key: 'body', nodes: layerList(document['body'], 0, slotsOf) },
    { key: 'footer', nodes: region('footer') },
  ];
}

export function dropZone(
  rectTop: number,
  rectHeight: number,
  pointerY: number,
  canContain: boolean,
): 'before' | 'inside' | 'after' {
  const ratio = (pointerY - rectTop) / Math.max(rectHeight, 1);
  if (canContain && ratio > 0.25 && ratio < 0.75) return 'inside';
  return ratio < 0.5 ? 'before' : 'after';
}

const CONTAINER_TYPES = new Set(['stack', 'row', 'grid', 'section', 'fixed', 'repeater']);

export function canContain(type: string): boolean {
  return CONTAINER_TYPES.has(type);
}

function problemCount(pointers: readonly string[], entry: NodeEntry): number {
  return pointers.filter(
    (pointer) => pointer === entry.pointer || pointer.startsWith(`${entry.pointer}/`),
  ).length;
}

function LayerRow(props: {
  readonly node: LayerNode;
  readonly pointers: readonly string[];
  readonly hidden: ReadonlySet<string>;
  readonly toggleHidden: (id: string) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const { node } = props;
  const entry = state.index.entries.get(node.id);
  const region = node.region;
  const draggable = useDraggable({
    id: `layer:${node.id}`,
    data: { kind: 'node', id: node.id },
    disabled: ctx.readOnly || region !== undefined,
  });
  const droppable = useDroppable({
    id: `row:${node.id}`,
    data:
      region === undefined
        ? { kind: 'row', id: node.id }
        : {
            kind: 'region',
            owner: region.owner,
            ...(region.kind === 'slot' ? { slot: region.name } : { list: 'empty' }),
            layerId: node.id,
          },
  });
  const selected = state.selection.includes(node.id);
  const when = entry?.node['when'];
  const hiddenByCondition =
    when !== undefined &&
    isExpr(when) &&
    (() => {
      const scope = scopeFor(ctx.data, state.index, node.id);
      return (
        scope.data !== undefined &&
        previewExpression(when, scope.data, { purpose: 'condition' }).text === 'false'
      );
    })();
  const zone = ctx.layerDrop?.id === node.id ? ctx.layerDrop.zone : undefined;
  const count = entry === undefined ? 0 : problemCount(props.pointers, entry);
  const label =
    region === undefined
      ? `${typeLabel(ctx.messages, node.type)}${node.name === undefined ? '' : `: ${node.name}`} (${node.id})`
      : region.kind === 'slot'
        ? `${ctx.messages.library.slot}: ${region.name}`
        : ctx.messages.content.emptyState;
  const move = (direction: -1 | 1): void => {
    if (entry === undefined) return;
    const result = ctx.editor.execute({
      kind: 'move',
      id: node.id,
      container: entry.container,
      index: direction === -1 ? entry.index - 1 : entry.index + 2,
    });
    ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (ctx.readOnly || region !== undefined) return;
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      move(event.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (event.altKey && event.key === 'ArrowRight') {
      event.preventDefault();
      indent();
      return;
    }
    if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      outdent();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      ctx.editor.select([node.id]);
    }
  };
  const indent = (): void => {
    if (entry === undefined || entry.index === 0) return;
    const parentList = entry.listPointer;
    let previous: NodeEntry | undefined;
    for (const candidate of state.index.entries.values()) {
      if (candidate.listPointer === parentList && candidate.index === entry.index - 1)
        previous = candidate;
    }
    if (previous === undefined || !canContain(previous.type)) return;
    const result = ctx.editor.execute({
      kind: 'move',
      id: node.id,
      container: { kind: 'node', id: previous.id, list: 'children' },
      index: Number.MAX_SAFE_INTEGER,
    });
    ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
  };
  const outdent = (): void => {
    if (entry === undefined) return;
    const container = entry.container;
    if (container.kind !== 'node' && container.kind !== 'slot') return;
    const owner = state.index.entries.get(container.id);
    if (owner === undefined) return;
    const result = ctx.editor.execute({
      kind: 'move',
      id: node.id,
      container: owner.container,
      index: owner.index + 1,
    });
    ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
  };
  const dropClass = zone === undefined ? '' : ` dsd-drop-${zone}`;
  const hidden = props.hidden.has(node.id);
  return (
    <li
      role="treeitem"
      aria-selected={selected}
      aria-expanded={node.children.length > 0 ? true : undefined}
    >
      <div
        ref={(element) => {
          droppable.setNodeRef(element);
          draggable.setNodeRef(element);
        }}
        className={`dsd-row${dropClass}${hidden ? ' dsd-hidden' : ''}`}
        aria-selected={selected}
        data-layer={node.id}
        data-condition={hiddenByCondition ? 'hidden' : undefined}
        data-region={region?.kind}
        onClick={(event) => {
          if (region !== undefined) return;
          if (event.shiftKey || event.metaKey || event.ctrlKey) {
            const current = ctx.editor.getState().selection;
            ctx.editor.select(
              current.includes(node.id)
                ? current.filter((item) => item !== node.id)
                : [...current, node.id],
            );
          } else {
            ctx.editor.select([node.id]);
          }
        }}
        onKeyDown={onKeyDown}
        {...draggable.attributes}
        {...draggable.listeners}
      >
        <span className="dsd-grip" aria-hidden="true">
          <Icon name="grip" size={14} />
        </span>
        <span className="dsd-row-icon" aria-hidden="true">
          <Icon name={typeIcon(node.type === 'slotRegion' ? 'slot' : node.type)} size={14} />
        </span>
        <span className="dsd-row-name" title={label}>
          {label}
        </span>
        {hiddenByCondition ? (
          <span className="dsd-cond" title={ctx.messages.content.hiddenByCondition}>
            <Icon name="eyeOff" size={12} />
            <span className="dsd-sr">{`(${ctx.messages.content.hiddenByCondition})`}</span>
          </span>
        ) : null}
        {region === undefined ? (
          <button
            type="button"
            className="dsd-ibtn dsd-row-act"
            aria-pressed={hidden}
            aria-label={`Hide ${node.id}`}
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              props.toggleHidden(node.id);
            }}
          >
            <Icon name={hidden ? 'eyeOff' : 'eye'} size={14} />
          </button>
        ) : null}
        {count > 0 ? <span className="dsd-badge">{count}</span> : null}
      </div>
      {node.children.length > 0 ? (
        <ul role="group" className="dsd-tree">
          {node.children.map((child) => (
            <LayerRow
              key={child.id}
              node={child}
              pointers={props.pointers}
              hidden={props.hidden}
              toggleHidden={props.toggleHidden}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function RegionSection(props: {
  readonly region: 'header' | 'body' | 'footer';
  readonly label: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const ctx = useDesigner();
  const id = `region:${props.region}`;
  const droppable = useDroppable({
    id: `row:${id}`,
    data: { kind: 'region', zone: props.region, layerId: id },
  });
  const [open, setOpen] = useState(props.region === 'body');
  const bodyId = useId();
  const active = ctx.targetRegion === props.region;
  const over = ctx.layerDrop?.id === id;
  return (
    <div className="dsd-group dsd-region-group" data-open={open}>
      <button
        type="button"
        ref={droppable.setNodeRef}
        className={`dsd-group-head dsd-region-head${over ? ' dsd-drop-inside' : ''}`}
        aria-expanded={open}
        aria-controls={bodyId}
        aria-pressed={active}
        title={`${ctx.messages.ui.addTo}: ${props.label}`}
        disabled={ctx.readOnly}
        onClick={() => {
          ctx.editor.select([]);
          if (open) {
            setOpen(false);
            if (active) ctx.setTargetRegion(undefined);
          } else {
            setOpen(true);
            ctx.setTargetRegion(props.region);
          }
        }}
      >
        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
        <span>{props.label}</span>
      </button>
      <div id={bodyId} className="dsd-group-body" hidden={!open}>
        {props.children}
      </div>
    </div>
  );
}

export function Layers(props: {
  readonly hidden: ReadonlySet<string>;
  readonly toggleHidden: (id: string) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const groups = layerGroups(state.document, (ref) => declaredSlots(ctx.library, ref));
  const pointers = [...state.diagnostics, ...ctx.compileDiagnostics, ...ctx.bindingDiagnostics]
    .filter((d) => d.severity === 'error' || d.severity === 'warning')
    .map((d) => d.path);
  const labels = {
    header: ctx.messages.header,
    body: ctx.messages.body,
    footer: ctx.messages.footer,
  };
  return (
    <section className="dsd-panel dsd-layers" aria-label={ctx.messages.layers}>
      <Group title={ctx.messages.layers} defaultOpen={false}>
        {groups.map((group) => (
          <RegionSection key={group.key} region={group.key} label={labels[group.key]}>
            <ul role="tree" className="dsd-tree" aria-label={labels[group.key]}>
              {group.nodes.map((node) => (
                <LayerRow
                  key={node.id}
                  node={node}
                  pointers={pointers}
                  hidden={props.hidden}
                  toggleHidden={props.toggleHidden}
                />
              ))}
            </ul>
          </RegionSection>
        ))}
      </Group>
    </section>
  );
}
