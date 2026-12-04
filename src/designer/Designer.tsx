import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  checkBindings,
  compileLocks,
  TEMPLATE_SCHEMA_VERSION,
  validateTemplate,
  createDefaultRegistry,
  type DataSchema,
  type Diagnostic,
  type MigrationRegistry,
  type FormatterRegistry,
  type JsonValue,
  type Registry,
} from '../core/index.js';
import type { RenderTarget } from '../render/index.js';
import { Canvas } from './Canvas.js';
import {
  DesignerContext,
  useEditorState,
  type CanvasApi,
  type ColumnSelection,
  type DesignerContextValue,
} from './context.js';
import { capSample, createDataContext, scopeFor } from './data-context.js';
import { DataPanel } from './DataPanel.js';
import { LibraryPanel } from './LibraryPanel.js';
import { MigrationBanner } from './MigrationBanner.js';
import { isPending, prepareTemplate, type MigrationOutcome } from './migration.js';
import type { ComponentLibrary, PublishedComponent } from './library.js';
import type { Catalog } from './references.js';
import { DESIGNER_CSS } from './designer-css.js';
import type { FormatterDescriptor } from './descriptors.js';
import { createEditor, type Editor } from './editor.js';
import {
  COMPONENT_NODE_FACTORIES,
  DEFAULT_FRAME,
  DEFAULT_NODE_FACTORIES,
  uniqueId,
  type NodeDefaults,
} from './factory.js';
import { moveCommandIndex, type Dragged, type DropTarget } from './geometry.js';
import { Inspector } from './Inspector.js';
import { JsonView } from './JsonView.js';
import { Layers, canContain, dropZone } from './Layers.js';
import { DEFAULT_MESSAGES, typeLabel, type Messages } from './messages.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Select } from './ui/Select.js';
import { IconButton, Segmented } from './ui/primitives.js';
import { isJsonObject, type ContainerRef } from './model.js';
import type { Patch } from './json-patch.js';
import { Problems } from './Problems.js';
import {
  END_LIMITS,
  NARROW_QUERY,
  START_LIMITS,
  fitPanels,
  maxFor,
  panelDefaults,
} from './panel-layout.js';
import { Splitter } from './Splitter.js';
import { visibleColumns } from './table-map.js';
import { ActionBar } from './ActionBar.js';
import type { ActionHandlers } from './actions.js';
import { Toolbox } from './Toolbox.js';
import { TooltipLayer } from './TooltipLayer.js';

export interface DesignerProps extends ActionHandlers {
  readonly editor?: Editor;
  readonly defaultTemplate?: unknown;
  readonly onChange?: (template: JsonValue, patch: Patch) => void;
  readonly sampleData?: unknown;
  readonly dataSchema?: DataSchema;
  readonly onSampleDataChange?: (data: unknown) => void;
  readonly formatterDescriptors?: readonly FormatterDescriptor[];
  readonly previewRows?: number;
  readonly themes?: readonly string[];
  readonly registry?: Registry;
  readonly formatters?: FormatterRegistry;
  readonly factories?: NodeDefaults;
  readonly locks?: readonly string[];
  readonly messages?: Partial<Messages>;
  readonly direction?: 'ltr' | 'rtl';
  readonly readOnly?: boolean;
  readonly initialFit?: 'width' | 'page';
  readonly target?: RenderTarget;
  readonly library?: ComponentLibrary;
  readonly catalog?: Catalog;
  readonly migrations?: MigrationRegistry;
  readonly mode?: 'template' | 'component';
  readonly sampleProps?: JsonValue;
  readonly migration?: MigrationOutcome;
  readonly onPublish?: (published: PublishedComponent) => void;
}

const EMPTY_TEMPLATE: JsonValue = { schemaVersion: TEMPLATE_SCHEMA_VERSION, body: [] };
const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
type Tab = 'inspector' | 'data' | 'library' | 'json' | 'problems';
const NO_THEMES: readonly string[] = [];
const DEFAULT_PREVIEW_ROWS = 50;
const NO_DESCRIPTORS: readonly FormatterDescriptor[] = [];

type DragSource =
  { readonly kind: 'tool'; readonly type: string } | { readonly kind: 'node'; readonly id: string };

function dragSource(data: unknown): DragSource | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const kind: unknown = Reflect.get(data, 'kind');
  if (kind === 'tool') {
    const type: unknown = Reflect.get(data, 'type');
    return typeof type === 'string' ? { kind: 'tool', type } : undefined;
  }
  if (kind === 'node') {
    const id: unknown = Reflect.get(data, 'id');
    return typeof id === 'string' ? { kind: 'node', id } : undefined;
  }
  return undefined;
}

function rowId(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null || Reflect.get(data, 'kind') !== 'row')
    return undefined;
  const id: unknown = Reflect.get(data, 'id');
  return typeof id === 'string' ? id : undefined;
}

function regionTarget(
  data: unknown,
): { readonly container: ContainerRef; readonly layerId: string } | undefined {
  if (typeof data !== 'object' || data === null || Reflect.get(data, 'kind') !== 'region') {
    return undefined;
  }
  const owner: unknown = Reflect.get(data, 'owner');
  const layerId: unknown = Reflect.get(data, 'layerId');
  const zone: unknown = Reflect.get(data, 'zone');
  if (typeof layerId === 'string' && (zone === 'header' || zone === 'footer' || zone === 'body')) {
    return { container: { kind: zone }, layerId };
  }
  const slot: unknown = Reflect.get(data, 'slot');
  if (typeof owner !== 'string' || typeof layerId !== 'string') return undefined;
  return typeof slot === 'string'
    ? { container: { kind: 'slot', id: owner, name: slot }, layerId }
    : { container: { kind: 'node', id: owner, list: 'empty' }, layerId };
}

function pointerOf(event: DragMoveEvent | DragEndEvent): { x: number; y: number } | undefined {
  const origin = event.activatorEvent;
  if (!('clientX' in origin) || !('clientY' in origin)) return undefined;
  const x: unknown = origin.clientX;
  const y: unknown = origin.clientY;
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  return { x: x + event.delta.x, y: y + event.delta.y };
}

interface Resolved {
  readonly drop: DropTarget;
  readonly fromCanvas: boolean;
  readonly layer: { readonly id: string; readonly zone: 'before' | 'inside' | 'after' } | undefined;
}

function isCompact(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 1100;
}

function isNarrow(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(NARROW_QUERY).matches
  );
}

export function Designer(props: DesignerProps): React.JSX.Element {
  const registry = useMemo(() => props.registry ?? createDefaultRegistry(), [props.registry]);
  const [prepared] = useState<MigrationOutcome | undefined>(() =>
    props.editor === undefined && props.migrations !== undefined
      ? prepareTemplate(props.defaultTemplate ?? EMPTY_TEMPLATE, props.migrations, registry)
      : undefined,
  );
  const [editor] = useState<Editor>(
    () =>
      props.editor ??
      createEditor({
        template:
          prepared === undefined ? (props.defaultTemplate ?? EMPTY_TEMPLATE) : prepared.original,
        registry,
        component: props.mode === 'component',
        ...(props.formatters === undefined ? {} : { formatters: props.formatters }),
        ...(props.factories === undefined ? {} : { factories: props.factories }),
      }),
  );
  const state = useEditorState(editor);
  const messages = useMemo<Messages>(
    () => ({ ...DEFAULT_MESSAGES, ...props.messages }),
    [props.messages],
  );
  const factories =
    props.factories ?? (editor.component ? COMPONENT_NODE_FACTORIES : DEFAULT_NODE_FACTORIES);
  const [target, setTarget] = useState<RenderTarget>(props.target ?? 'screen');
  const [zoom, setZoom] = useState(1);
  const [startOpen, setStartOpen] = useState(() => !isNarrow() && !isCompact());
  const [endOpen, setEndOpen] = useState(() => !isNarrow());
  const [tab, setTab] = useState<Tab>('inspector');
  const [announcement, setAnnouncement] = useState('');
  const [compileDiagnostics, setCompileDiagnostics] = useState<readonly Diagnostic[]>([]);
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [resolved, setResolved] = useState<Resolved | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  const [activeSource, setActiveSource] = useState<DragSource | undefined>(undefined);
  const [sampleData, setSampleDataState] = useState<unknown>(props.sampleData);
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined' ? 1440 : window.innerWidth,
  );
  const defaults = panelDefaults(viewport);
  const [startWidth, setStartWidth] = useState<number>(defaults.start);
  const [endWidth, setEndWidth] = useState<number>(defaults.end);
  const [narrow, setNarrow] = useState(() => isNarrow());
  const userSized = useRef(false);
  const [targetRegion, setTargetRegion] = useState<'header' | 'body' | 'footer' | undefined>(
    undefined,
  );
  const canvasApi = useRef<CanvasApi | undefined>(undefined);
  const lastResolved = useRef<Resolved | undefined>(undefined);
  const migration = props.migration ?? prepared;
  const migrationPending = isPending(migration, state.document);
  const [migrationKept, setMigrationKept] = useState(false);
  const readOnly = (props.readOnly ?? false) || migrationPending;
  const previewTemplate = useMemo(
    () =>
      migrationPending && migration?.status === 'migrated'
        ? validateTemplate(migration.document, { registry }).template
        : undefined,
    [migrationPending, migration, registry],
  );

  const onChange = props.onChange;
  const onSampleDataChange = props.onSampleDataChange;
  const incomingSample = props.sampleData;
  useEffect(() => {
    if (!dragging) return;
    const release = (event: PointerEvent): void => {
      if (event.buttons !== 0) return;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    };
    document.addEventListener('pointermove', release, true);
    return () => {
      document.removeEventListener('pointermove', release, true);
    };
  }, [dragging]);

  useEffect(() => {
    setSampleDataState(incomingSample);
  }, [incomingSample]);
  const setSampleData = useCallback(
    (value: unknown): void => {
      setSampleDataState(value);
      onSampleDataChange?.(value);
    },
    [onSampleDataChange],
  );
  const data = useMemo(
    () =>
      createDataContext({
        sampleData,
        limits: editor.limits,
        ...(props.dataSchema === undefined ? {} : { dataSchema: props.dataSchema }),
        ...(props.sampleProps === undefined ? {} : { sampleProps: props.sampleProps }),
      }),
    [sampleData, props.dataSchema, props.sampleProps, editor.limits],
  );
  const [columnSelection, setColumnSelection] = useState<ColumnSelection | undefined>(undefined);
  const selectedIds = state.selection;
  useEffect(() => {
    if (columnSelection === undefined) return;
    const entry = editor.getState().index.entries.get(columnSelection.tableId);
    const columns = entry?.node['columns'];
    const present =
      Array.isArray(columns) &&
      columns.some((column) => isJsonObject(column) && column['id'] === columnSelection.columnId);
    const only = selectedIds.length === 1 && selectedIds[0] === columnSelection.tableId;
    if (!present || !only) setColumnSelection(undefined);
  }, [columnSelection, selectedIds, editor, state.template]);
  const selectCell = useCallback(
    (tableId: string, position: number): void => {
      const current = editor.getState();
      const entry = current.index.entries.get(tableId);
      if (entry === undefined || entry.type !== 'table') return;
      const rows = scopeFor(data, current.index, tableId, 'rows');
      const column = visibleColumns(entry.node, rows.data)[position];
      if (column === undefined) return;
      editor.select([tableId]);
      setColumnSelection({ tableId, columnId: column.id });
    },
    [editor, data],
  );
  const previewRows = props.previewRows ?? DEFAULT_PREVIEW_ROWS;
  const capped = useMemo(() => capSample(data.sample, previewRows), [data.sample, previewRows]);
  const bindingDiagnostics = useMemo(
    () =>
      data.schema === undefined || state.template === undefined
        ? []
        : checkBindings(state.template, data.schema, { limits: editor.limits }),
    [data.schema, state.template, editor.limits],
  );
  const lockSet = useMemo(() => compileLocks(props.locks).locks, [props.locks]);

  useEffect(() => {
    if (onChange === undefined) return undefined;
    return editor.subscribe((next, patch) => {
      if (patch.length > 0) onChange(next.document, patch);
    });
  }, [editor, onChange]);

  const announce = useCallback((message: string): void => {
    setAnnouncement(message);
  }, []);
  const acceptMigration = useCallback((): void => {
    if (migration === undefined || migration.status !== 'migrated') return;
    const result = editor.execute(
      { kind: 'replaceDocument', document: migration.document },
      { label: 'migration' },
    );
    setMigrationKept(false);
    announce(result.ok ? messages.migration.accepted : `${messages.refused}: ${result.reason}`);
  }, [editor, migration, announce, messages]);
  const keepOriginal = useCallback((): void => {
    setMigrationKept(true);
  }, []);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const resolve = (event: DragMoveEvent | DragEndEvent): Resolved | undefined => {
    const source = dragSource(event.active.data.current);
    const pointer = pointerOf(event);
    if (source === undefined || pointer === undefined || event.over === null) return undefined;
    const dragged: Dragged =
      source.kind === 'tool' ? { kind: 'new', type: source.type } : { kind: 'move', id: source.id };
    const region = regionTarget(event.over.data.current);
    if (region !== undefined) {
      return {
        drop: {
          ok: true,
          container: region.container,
          index: Number.MAX_SAFE_INTEGER,
          indicator: { x: 0, y: 0, w: 0, h: 0 },
          fixedAt: undefined,
        },
        fromCanvas: false,
        layer: { id: region.layerId, zone: 'inside' },
      };
    }
    const row = rowId(event.over.data.current);
    if (event.over.id === 'canvas') {
      const drop = canvasApi.current?.resolveAt(pointer.x, pointer.y, dragged);
      return drop === undefined ? undefined : { drop, fromCanvas: true, layer: undefined };
    }
    if (row === undefined) return undefined;
    const entry = editor.getState().index.entries.get(row);
    if (entry === undefined) return undefined;
    const zone = dropZone(
      event.over.rect.top,
      event.over.rect.height,
      pointer.y,
      canContain(entry.type),
    );
    const container: ContainerRef =
      zone === 'inside' ? { kind: 'node', id: entry.id, list: 'children' } : entry.container;
    const index =
      zone === 'before'
        ? entry.index
        : zone === 'after'
          ? entry.index + 1
          : Number.MAX_SAFE_INTEGER;
    return {
      drop: {
        ok: true,
        container,
        index,
        indicator: { x: 0, y: 0, w: 0, h: 0 },
        fixedAt: undefined,
      },
      fromCanvas: false,
      layer: { id: entry.id, zone },
    };
  };

  const onDragMove = (event: DragMoveEvent): void => {
    const next = resolve(event);
    lastResolved.current = next;
    setResolved(next);
  };

  const onDragEnd = (event: DragEndEvent): void => {
    setDragging(false);
    setActiveSource(undefined);
    const source = dragSource(event.active.data.current);
    const next = resolve(event) ?? lastResolved.current;
    lastResolved.current = undefined;
    setResolved(undefined);
    if (source === undefined || next === undefined || readOnly) return;
    if (!next.drop.ok) {
      announce(`${messages.refused}: ${next.drop.reason}`);
      return;
    }
    const { container, index, fixedAt } = next.drop;
    const current = editor.getState();
    if (source.kind === 'tool') {
      const factory = factories[source.type];
      if (factory === undefined) return;
      const node = factory();
      node['id'] = uniqueId(current.index, source.type, new Set());
      if (fixedAt !== undefined) node['frame'] = { ...DEFAULT_FRAME, x: fixedAt.x, y: fixedAt.y };
      const result = editor.execute({ kind: 'insert', container, index, node });
      announce(result.ok ? messages.inserted : `${messages.refused}: ${result.reason}`);
      return;
    }
    const position = next.fromCanvas
      ? moveCommandIndex(current.index, source.id, container, index)
      : index;
    const commands: Parameters<Editor['execute']>[0][] = [
      { kind: 'move', id: source.id, container, index: position },
    ];
    if (fixedAt !== undefined) {
      commands.push({
        kind: 'set',
        target: { kind: 'node', id: source.id },
        path: ['frame'],
        value: { x: fixedAt.x, y: fixedAt.y, w: DEFAULT_FRAME.w, h: DEFAULT_FRAME.h },
      });
    }
    const result = editor.execute({ kind: 'batch', commands, label: 'move' });
    announce(result.ok ? messages.moved : `${messages.refused}: ${result.reason}`);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const element = event.target;
    const typing =
      element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement ||
      (element instanceof HTMLElement && element.getAttribute('role') === 'combobox');
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (modifier && key === 'z' && !typing) {
      event.preventDefault();
      if (event.shiftKey) {
        if (editor.redo()) announce(messages.redone);
      } else if (editor.undo()) announce(messages.undone);
      return;
    }
    if (modifier && key === 'y' && !typing) {
      event.preventDefault();
      if (editor.redo()) announce(messages.redone);
      return;
    }
    if (typing || readOnly) return;
    const selection = editor.getState().selection;
    if ((key === 'delete' || key === 'backspace') && selection.length > 0) {
      event.preventDefault();
      const result = editor.execute({ kind: 'delete', ids: selection });
      announce(result.ok ? messages.deleted : `${messages.refused}: ${result.reason}`);
    } else if (modifier && key === 'd' && selection.length === 1 && selection[0] !== undefined) {
      event.preventDefault();
      editor.execute({ kind: 'duplicate', id: selection[0] });
    }
  };

  const toggleHidden = useCallback((id: string): void => {
    setHiddenIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const value: DesignerContextValue = {
    editor,
    messages,
    registry,
    formatters: props.formatters,
    factories,
    data,
    migration,
    migrationPending,
    migrationKept,
    acceptMigration,
    keepOriginal,
    previewTemplate,
    library: props.library,
    catalog: props.catalog,
    migrations: props.migrations,
    mode: editor.component ? 'component' : 'template',
    sampleProps: props.sampleProps,
    columnSelection,
    selectColumn: setColumnSelection,
    selectCell,
    setSampleData,
    canvasData: capped.data,
    truncations: capped.truncations,
    previewRows,
    themes: props.themes ?? NO_THEMES,
    bindingDiagnostics,
    formatterDescriptors: props.formatterDescriptors ?? NO_DESCRIPTORS,
    readOnly,
    target,
    setTarget,
    zoom,
    setZoom,
    locks: lockSet,
    hiddenIds,
    announce,
    canvasApi,
    initialFit: props.initialFit,
    targetRegion,
    setTargetRegion,
    closeDrawers: () => {
      if (!narrow) return;
      setStartOpen(false);
      setEndOpen(false);
    },
    dragging,
    drop: resolved?.fromCanvas === true ? resolved.drop : undefined,
    layerDrop: resolved?.layer,
    compileDiagnostics,
    setCompileDiagnostics,
  };

  const errors =
    state.diagnostics.filter((d) => d.severity === 'error').length +
    compileDiagnostics.filter((d) => d.severity === 'error').length;
  const problemCount = errors + bindingDiagnostics.length;
  const ui = messages.ui;
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(NARROW_QUERY);
    const onChange = (event: MediaQueryListEvent): void => {
      setNarrow(event.matches);
      setStartOpen(!event.matches);
      setEndOpen(!event.matches);
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);
  useEffect(() => {
    let frame = 0;
    const onResize = (): void => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setViewport(window.innerWidth);
      });
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (state.selection.length > 0) setTargetRegion(undefined);
  }, [state.selection]);
  const bucketStart = defaults.start;
  const bucketEnd = defaults.end;
  useEffect(() => {
    if (userSized.current) return;
    setStartWidth(bucketStart);
    setEndWidth(bucketEnd);
  }, [bucketStart, bucketEnd]);
  useEffect(() => {
    if (!narrow || (!startOpen && !endOpen)) return undefined;
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      setStartOpen(false);
      setEndOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [narrow, startOpen, endOpen]);
  const fitted = fitPanels(viewport, startWidth, endWidth, startOpen, endOpen);
  const columns = `${startOpen ? `${String(fitted.start)}px 6px` : '0 0'} minmax(0, 1fr) ${endOpen ? `6px ${String(fitted.end)}px` : '0 0'}`;
  const tabs: readonly { id: Tab; label: string }[] = [
    { id: 'inspector', label: messages.inspector },
    { id: 'data', label: messages.data },
    ...(props.library === undefined
      ? []
      : [{ id: 'library' as const, label: messages.library.tab }]),
    { id: 'json', label: messages.json },
    {
      id: 'problems',
      label: `${messages.problems}${problemCount > 0 ? ` (${String(problemCount)})` : ''}`,
    },
  ];

  return (
    <DesignerContext.Provider value={value}>
      <style>{DESIGNER_CSS}</style>
      <div
        className={`dsd-root${dragging ? ' dsd-dragging' : ''}`}
        dir={props.direction}
        onKeyDown={onKeyDown}
        data-testid="designer"
      >
        <div className="dsd-top">
          <MigrationBanner />
          <div className="dsd-toolbar" role="toolbar" aria-label="Designer">
            <div className="dsd-tgroup">
              <IconButton
                icon="panelLeft"
                label={ui.togglePanelStart}
                pressed={startOpen}
                onClick={() => {
                  if (!startOpen && isNarrow()) setEndOpen(false);
                  setStartOpen((value) => !value);
                }}
              />
            </div>
            <span className="dsd-sep" />
            <div className="dsd-tgroup">
              <button
                type="button"
                className="dsd-ibtn"
                aria-label={messages.undo}
                title={messages.undo}
                disabled={!state.canUndo || readOnly}
                onClick={() => {
                  if (editor.undo()) announce(messages.undone);
                }}
              >
                <Icon name="undo" />
              </button>
              <button
                type="button"
                className="dsd-ibtn"
                aria-label={messages.redo}
                title={messages.redo}
                disabled={!state.canRedo || readOnly}
                onClick={() => {
                  if (editor.redo()) announce(messages.redone);
                }}
              >
                <Icon name="redo" />
              </button>
            </div>
            <span className="dsd-sep" />
            <div className="dsd-tgroup">
              <IconButton
                icon="zoomOut"
                label={ui.zoomOut}
                disabled={zoom <= (ZOOMS[0] ?? 0.5)}
                onClick={() => {
                  setZoom(ZOOMS.filter((z) => z < zoom).pop() ?? zoom);
                }}
              />
              <Select
                className="dsd-zoom"
                label={messages.zoom}
                value={String(zoom)}
                options={(ZOOMS.includes(zoom)
                  ? ZOOMS
                  : [...ZOOMS, zoom].sort((a, b) => a - b)
                ).map((z) => ({ value: String(z), label: `${String(Math.round(z * 100))}%` }))}
                onChange={(next) => {
                  setZoom(Number(next));
                }}
              />
              <IconButton
                icon="zoomIn"
                label={ui.zoomIn}
                disabled={zoom >= (ZOOMS[ZOOMS.length - 1] ?? 4)}
                onClick={() => {
                  setZoom(ZOOMS.find((z) => z > zoom) ?? zoom);
                }}
              />
              <IconButton
                icon="fitWidth"
                label={ui.fitWidth}
                onClick={() => {
                  canvasApi.current?.fit('width');
                }}
              />
              <IconButton
                icon="fitPage"
                label={ui.fitPage}
                onClick={() => {
                  canvasApi.current?.fit('page');
                }}
              />
            </div>
            <span className="dsd-spacer" />
            <Segmented
              label={messages.target}
              value={target}
              options={[
                { value: 'screen', label: ui.viewScreen, icon: 'monitor', tip: ui.tipScreen },
                { value: 'print', label: ui.viewPrint, icon: 'print', tip: ui.tipPrint },
                { value: 'pdf', label: ui.viewPdf, icon: 'pdf', tip: ui.tipPdf },
              ]}
              onChange={setTarget}
            />
            <span className="dsd-spacer" />
            <ActionBar
              {...(props.actions === undefined ? {} : { actions: props.actions })}
              {...(props.onView === undefined ? {} : { onView: props.onView })}
              {...(props.onPrint === undefined ? {} : { onPrint: props.onPrint })}
              {...(props.onSubmit === undefined ? {} : { onSubmit: props.onSubmit })}
            />
            <span
              className="dsd-status"
              data-state={state.dirty ? 'unsaved' : 'saved'}
              aria-label={state.dirty ? 'unsaved changes' : undefined}
            >
              {state.dirty ? ui.unsaved : ui.saved}
            </span>
            <IconButton
              icon="panelRight"
              label={ui.togglePanelEnd}
              pressed={endOpen}
              onClick={() => {
                if (!endOpen && isNarrow()) setStartOpen(false);
                setEndOpen((value) => !value);
              }}
            />
          </div>
        </div>
        <DndContext
          sensors={sensors}
          onDragStart={(event: DragStartEvent) => {
            setDragging(true);
            setActiveSource(dragSource(event.active.data.current));
          }}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setDragging(false);
            setActiveSource(undefined);
            setResolved(undefined);
          }}
        >
          <div
            className="dsd-main"
            data-start={startOpen ? 'open' : 'closed'}
            data-end={endOpen ? 'open' : 'closed'}
            style={{ gridTemplateColumns: columns }}
          >
            {narrow && (startOpen || endOpen) ? (
              <div
                className="dsd-scrim"
                aria-hidden="true"
                onClick={() => {
                  setStartOpen(false);
                  setEndOpen(false);
                }}
              />
            ) : null}
            <div className="dsd-side">
              <Toolbox />
              <Layers hidden={hiddenIds} toggleHidden={toggleHidden} />
            </div>
            <Splitter
              label={messages.resizeLayers}
              value={fitted.start}
              min={START_LIMITS.min}
              max={maxFor(viewport, fitted.end, endOpen, START_LIMITS)}
              growsOnRight={props.direction !== 'rtl'}
              onChange={(value) => {
                userSized.current = true;
                setStartWidth(value);
              }}
            />
            <Canvas />
            <Splitter
              label={messages.resizeInspector}
              value={fitted.end}
              min={END_LIMITS.min}
              max={maxFor(viewport, fitted.start, startOpen, END_LIMITS)}
              growsOnRight={props.direction === 'rtl'}
              onChange={(value) => {
                userSized.current = true;
                setEndWidth(value);
              }}
            />
            <div className="dsd-side dsd-right">
              <div className="dsd-tabs" role="tablist">
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    className="dsd-tab"
                    aria-selected={tab === item.id}
                    onClick={() => {
                      setTab(item.id);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {tab === 'inspector' ? <Inspector /> : null}
              {tab === 'data' ? <DataPanel /> : null}
              {tab === 'library' ? <LibraryPanel onPublish={props.onPublish} /> : null}
              {tab === 'json' ? <JsonView /> : null}
              {tab === 'problems' ? <Problems /> : null}
            </div>
          </div>
          <DragOverlay dropAnimation={null}>
            {activeSource === undefined ? null : (
              <div className="dsd-ghost" data-testid="drag-ghost">
                <Icon
                  name={typeIcon(
                    activeSource.kind === 'tool'
                      ? activeSource.type
                      : (state.index.entries.get(activeSource.id)?.type ?? 'component'),
                  )}
                  size={16}
                />
                <span>
                  {activeSource.kind === 'tool'
                    ? typeLabel(messages, activeSource.type)
                    : `${typeLabel(messages, state.index.entries.get(activeSource.id)?.type ?? '')} ${activeSource.id}`}
                </span>
              </div>
            )}
          </DragOverlay>
        </DndContext>
        <TooltipLayer />
        <div className="dsd-live" role="status" aria-live="polite">
          {announcement}
        </div>
      </div>
    </DesignerContext.Provider>
  );
}
