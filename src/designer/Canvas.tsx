import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { JsonObject, JsonValue } from '../core/index.js';
import { BindPopover } from './BindPopover.js';
import { buildCanvasHtml, FRAME_CSP } from './canvas-html.js';
import { useDesigner, useEditorState } from './context.js';
import { FrameEditor } from './FrameEditor.js';
import { roundMm, type FrameValue } from './frame-math.js';
import { resolveDrop, type Box, type Dragged } from './geometry.js';
import {
  cellPositionAt,
  columnBoxesOf,
  elementIdAt,
  measureDocument,
  scrollSize,
  type Measured,
} from './measure.js';
import { scopeFor } from './data-context.js';
import { PREVIEW_INSTANCE } from './canvas-html.js';
import { libraryStore } from './library.js';
import { visibleColumns } from './table-map.js';
import { isJsonObject, mapRdtId } from './model.js';
import { EmptyState } from './ui/primitives.js';
import { Ruler } from './Ruler.js';
import {
  EMPTY_METRICS,
  PX_PER_MM,
  clampZoom,
  fitZoom,
  sameMetrics,
  scrollForAnchor,
  viewToMm,
  type ViewportMetrics,
} from './viewport.js';

const DEFAULT_PAGE_WIDTH = 794;
const FIT_MARGIN = { x: 12, y: 46 } as const;
type FitMode = 'width' | 'page';
interface FitState {
  readonly mode: FitMode | undefined;
  readonly cap: boolean;
  readonly auto: number | undefined;
}

function isStyled(element: Element): element is HTMLElement {
  return 'style' in element;
}

function boxStyle(box: Box): { left: number; top: number; width: number; height: number } {
  return { left: box.x, top: box.y, width: box.w, height: box.h };
}

function numberOf(value: JsonValue | undefined): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

function MoveHandle(props: {
  readonly id: string;
  readonly box: Box;
  readonly label: string;
  readonly bindable: boolean;
}): React.JSX.Element {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `canvas-node:${props.id}`,
    data: { kind: 'node', id: props.id },
  });
  const element = useRef<HTMLDivElement | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | undefined>(undefined);
  const close = useCallback(() => {
    setAnchor(undefined);
  }, []);
  return (
    <>
      <div
        ref={(node) => {
          element.current = node;
          setNodeRef(node);
        }}
        className="dsd-move-handle"
        style={{ left: props.box.x, top: props.box.y }}
        {...attributes}
        {...listeners}
        aria-label={props.label}
        data-bindable={props.bindable ? 'true' : undefined}
        onClick={() => {
          if (props.bindable && element.current !== null) {
            setAnchor(element.current.getBoundingClientRect());
          }
        }}
      >
        {props.id}
      </div>
      {anchor === undefined ? null : (
        <BindPopover nodeId={props.id} anchor={anchor} onClose={close} />
      )}
    </>
  );
}

function frameOf(node: JsonObject, box: Box | undefined, pxPerMm: number): FrameValue | undefined {
  const raw = node['frame'];
  if (!isJsonObject(raw)) return undefined;
  const x = numberOf(raw['x']);
  const y = numberOf(raw['y']);
  if (x === undefined || y === undefined) return undefined;
  const w = numberOf(raw['w']) ?? (box === undefined ? 20 : box.w / pxPerMm);
  const h = numberOf(raw['h']) ?? (box === undefined ? 10 : box.h / pxPerMm);
  const rotate = numberOf(raw['rotate']);
  return { x, y, w, h, ...(rotate === undefined ? {} : { rotate }) };
}

function hasRegionContent(document: JsonValue): boolean {
  if (!isJsonObject(document)) return false;
  const page = document['page'];
  if (!isJsonObject(page)) return false;
  return ['header', 'footer'].some((key) => {
    const region = page[key];
    return (
      isJsonObject(region) && Array.isArray(region['children']) && region['children'].length > 0
    );
  });
}

function isEmptyDocument(document: JsonValue): boolean {
  if (!isJsonObject(document)) return false;
  const body = document['body'];
  return Array.isArray(body) && body.length === 0;
}

export function Canvas(): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages, zoom, target } = ctx;
  const state = useEditorState(editor);
  const deferred = useDeferredValue(state.template);
  const deferredDocument = useDeferredValue(state.document);
  const previewPrefix = editor.component ? PREVIEW_INSTANCE : undefined;
  const prefixRef = useRef(previewPrefix);
  prefixRef.current = previewPrefix;
  const output = useMemo(
    () =>
      buildCanvasHtml({
        template: ctx.previewTemplate ?? deferred,
        data: ctx.canvasData,
        target,
        registry: ctx.registry,
        limits: editor.limits,
        ...(editor.component ? { componentDocument: deferredDocument } : {}),
        ...(ctx.sampleProps === undefined ? {} : { sampleProps: ctx.sampleProps }),
        ...(ctx.library === undefined ? {} : { components: libraryStore(ctx.library) }),
        ...(ctx.migrations === undefined ? {} : { migrations: ctx.migrations }),
        ...(ctx.formatters === undefined ? {} : { formatters: ctx.formatters }),
      }),
    [
      deferred,
      ctx.previewTemplate,
      ctx.canvasData,
      target,
      ctx.registry,
      ctx.formatters,
      editor.limits,
      ctx.library,
      ctx.migrations,
      deferredDocument,
      editor.component,
      ctx.sampleProps,
    ],
  );
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const indexRef = useRef(state.index);
  const selectCellRef = useRef(ctx.selectCell);
  selectCellRef.current = ctx.selectCell;
  const measuredRef = useRef<Measured | undefined>(undefined);
  const [measured, setMeasured] = useState<Measured | undefined>(undefined);
  const [hover, setHover] = useState<string | undefined>(undefined);
  const [size, setSize] = useState({ w: DEFAULT_PAGE_WIDTH, h: 1123 });
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [metrics, setMetrics] = useState<ViewportMetrics>(EMPTY_METRICS);
  const anchorRef = useRef<{ mmX: number; mmY: number; x: number; y: number } | undefined>(
    undefined,
  );
  const [livePx, setLivePx] = useState<
    { x0: number; x1: number; y0: number; y1: number } | undefined
  >(undefined);
  const fittedRef = useRef(false);
  const fitRef = useRef<FitState>({ mode: undefined, cap: false, auto: undefined });
  const applyFitRef = useRef<
    (mode: FitMode, cap: boolean, page?: { w: number; h: number }) => void
  >(() => undefined);
  const initialFitRef = useRef(ctx.initialFit);
  const wheelRef = useRef<((event: WheelEvent, frame?: DOMRect) => void) | undefined>(undefined);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const measureViewport = useCallback(() => {
    const scroller = scrollRef.current;
    const stage = stageRef.current;
    if (scroller === null || stage === null) return;
    const outer = scroller.getBoundingClientRect();
    const inner = stage.getBoundingClientRect();
    const round = (value: number): number => Math.round(value * 100) / 100;
    const next: ViewportMetrics = {
      originX: round(inner.left - outer.left + scroller.scrollLeft),
      originY: round(inner.top - outer.top + scroller.scrollTop),
      scrollLeft: scroller.scrollLeft,
      scrollTop: scroller.scrollTop,
      zoom: zoomRef.current,
      width: scroller.clientWidth,
      height: scroller.clientHeight,
    };
    setMetrics((previous) => (sameMetrics(previous, next) ? previous : next));
  }, []);
  const { setNodeRef } = useDroppable({ id: 'canvas' });
  indexRef.current = state.index;
  measuredRef.current = measured;

  const setCompileDiagnostics = ctx.setCompileDiagnostics;
  useEffect(() => {
    setCompileDiagnostics(output.diagnostics);
  }, [output.diagnostics, setCompileDiagnostics]);

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return undefined;
    const frame = host.ownerDocument.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('csp', FRAME_CSP);
    frame.setAttribute('aria-label', messages.canvas);
    frame.tabIndex = -1;
    frame.style.width = `${String(DEFAULT_PAGE_WIDTH)}px`;
    const onLoad = (): void => {
      const doc = frame.contentDocument;
      const rootSize = doc === null ? undefined : scrollSize(doc);
      if (doc === null || rootSize === undefined) return;
      frame.style.width = '100px';
      const sheet = doc.querySelector('.ds-sheet');
      const width =
        doc.body.childElementCount === 0 ? DEFAULT_PAGE_WIDTH : Math.max(rootSize.w, 100);
      frame.style.width = `${String(width)}px`;
      const height = Math.max(rootSize.h, 100);
      frame.style.height = `${String(height)}px`;
      setSize({ w: width, h: height });
      if (!fittedRef.current && sheet !== null && initialFitRef.current !== undefined) {
        fittedRef.current = true;
        applyFitRef.current(initialFitRef.current, true, { w: width, h: height });
      }
      setMeasured(measureDocument(doc, indexRef.current, prefixRef.current));
      doc.addEventListener('click', (event) => {
        event.preventDefault();
        const id = elementIdAt(event.target, indexRef.current, prefixRef.current);
        if (id === undefined) editor.select([]);
        else if (event.shiftKey) {
          const selected = editor.getState().selection;
          editor.select(
            selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
          );
        } else {
          editor.select([id]);
          const position = cellPositionAt(event.target);
          if (position !== undefined) selectCellRef.current(id, position);
        }
      });
      doc.addEventListener('mousemove', (event) => {
        setHover(elementIdAt(event.target, indexRef.current, prefixRef.current));
      });
      doc.addEventListener('mouseleave', () => {
        setHover(undefined);
      });
      doc.addEventListener(
        'wheel',
        (event) => {
          wheelRef.current?.(event, frame.getBoundingClientRect());
        },
        { passive: false },
      );
    };
    frame.addEventListener('load', onLoad);
    host.appendChild(frame);
    frameRef.current = frame;
    return () => {
      frame.removeEventListener('load', onLoad);
      frame.remove();
      frameRef.current = null;
    };
  }, [editor, messages.canvas]);

  useEffect(() => {
    const frame = frameRef.current;
    if (frame !== null && frame.srcdoc !== output.html) frame.srcdoc = output.html;
  }, [output.html]);

  const dragging = ctx.dragging;
  useEffect(() => {
    const frame = frameRef.current;
    if (frame !== null) frame.style.pointerEvents = dragging ? 'none' : '';
  }, [dragging]);

  const hiddenIds = ctx.hiddenIds;
  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (doc === null || doc === undefined) return;
    for (const element of doc.querySelectorAll('[data-ds-id]')) {
      const raw = element.getAttribute('data-ds-id');
      const id = raw === null ? undefined : mapRdtId(raw, state.index, previewPrefix);
      if (isStyled(element)) {
        element.style.visibility = id !== undefined && hiddenIds.has(id) ? 'hidden' : '';
      }
    }
  }, [hiddenIds, measured, state.index]);

  useEffect(() => {
    const frame = frameRef.current;
    const doc = frame?.contentDocument;
    if (doc !== null && doc !== undefined && doc.readyState === 'complete') {
      setMeasured(measureDocument(doc, state.index, previewPrefix));
    }
  }, [state.index]);

  const setZoom = ctx.setZoom;
  applyFitRef.current = (mode, cap, page = sizeRef.current) => {
    const scroller = scrollRef.current;
    if (scroller === null || scroller.clientWidth <= 0) return;
    const raw = fitZoom(
      { width: scroller.clientWidth, height: scroller.clientHeight },
      { width: page.w, height: page.h },
      mode,
      FIT_MARGIN,
    );
    const target = cap ? Math.min(1, raw) : raw;
    fitRef.current = { mode, cap, auto: target };
    setZoom(target);
    scroller.scrollLeft = 0;
    scroller.scrollTop = 0;
  };
  useEffect(() => {
    const fitting = fitRef.current;
    if (fitting.mode !== undefined && fitting.auto === zoomRef.current) {
      applyFitRef.current(fitting.mode, fitting.cap);
    }
  }, [size.w, size.h]);
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    const anchor = anchorRef.current;
    measureViewport();
    if (scroller === null || anchor === undefined) return;
    anchorRef.current = undefined;
    const stage = stageRef.current;
    if (stage === null) return;
    const outer = scroller.getBoundingClientRect();
    const inner = stage.getBoundingClientRect();
    scroller.scrollLeft = scrollForAnchor(
      anchor.mmX,
      anchor.x,
      inner.left - outer.left + scroller.scrollLeft,
      zoom,
    );
    scroller.scrollTop = scrollForAnchor(
      anchor.mmY,
      anchor.y,
      inner.top - outer.top + scroller.scrollTop,
      zoom,
    );
    measureViewport();
  }, [zoom, size, measureViewport]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller === null) return undefined;
    let frame = 0;
    const schedule = (): void => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measureViewport();
      });
    };
    const onWheel = (event: WheelEvent, fromFrame?: DOMRect): void => {
      const zooming = event.ctrlKey || event.metaKey;
      if (fromFrame !== undefined && !zooming) {
        event.preventDefault();
        scroller.scrollBy(event.deltaX, event.deltaY);
        return;
      }
      if (!zooming) return;
      event.preventDefault();
      const clientX =
        fromFrame === undefined ? event.clientX : fromFrame.left + event.clientX * zoomRef.current;
      const clientY =
        fromFrame === undefined ? event.clientY : fromFrame.top + event.clientY * zoomRef.current;
      const outer = scroller.getBoundingClientRect();
      const inner = stageRef.current?.getBoundingClientRect();
      if (inner === undefined) return;
      const current = zoomRef.current;
      const next = clampZoom(current * Math.exp(-event.deltaY * 0.0025));
      if (next === current) return;
      const x = clientX - outer.left;
      const y = clientY - outer.top;
      anchorRef.current = {
        mmX: viewToMm(
          x,
          inner.left - outer.left + scroller.scrollLeft,
          scroller.scrollLeft,
          current,
        ),
        mmY: viewToMm(y, inner.top - outer.top + scroller.scrollTop, scroller.scrollTop, current),
        x,
        y,
      };
      setZoom(next);
    };
    scroller.addEventListener('scroll', schedule, { passive: true });
    wheelRef.current = onWheel;
    const onScrollerWheel = (event: WheelEvent): void => {
      onWheel(event);
    };
    scroller.addEventListener('wheel', onScrollerWheel, { passive: false });
    const onResize = (): void => {
      schedule();
      const fitting = fitRef.current;
      if (fitting.mode !== undefined && fitting.auto === zoomRef.current) {
        applyFitRef.current(fitting.mode, fitting.cap);
      }
    };
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onResize);
    observer?.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', schedule);
      scroller.removeEventListener('wheel', onScrollerWheel);
      wheelRef.current = undefined;
      observer?.disconnect();
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [measureViewport, setZoom]);

  ctx.canvasApi.current = {
    fit(mode) {
      applyFitRef.current(mode, false);
    },
    resolveAt(clientX, clientY, dragged: Dragged) {
      const rect = stageRef.current?.getBoundingClientRect();
      const current = measuredRef.current;
      if (rect === undefined || current === undefined)
        return { ok: false, reason: 'canvas not ready' };
      const point = { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom };
      const target = resolveDrop(current.geometry, indexRef.current, point, dragged);
      if (!target.ok || target.fixedAt === undefined || target.container.kind !== 'node')
        return target;
      const owner = indexRef.current.entries.get(target.container.id);
      const size = owner?.node['size'];
      const widthMm = isJsonObject(size) ? numberOf(size['w']) : undefined;
      const box = owner === undefined ? undefined : current.all.get(owner.id)?.[0];
      if (widthMm === undefined || box === undefined || widthMm <= 0) return target;
      const scale = box.w / widthMm;
      return {
        ...target,
        fixedAt: { x: roundMm(target.fixedAt.x / scale), y: roundMm(target.fixedAt.y / scale) },
      };
    },
  };

  const selectedBoxes = state.selection.flatMap((id) =>
    (measured?.all.get(id) ?? []).map((box) => ({ id, box })),
  );
  const only = state.selection.length === 1 ? state.selection[0] : undefined;
  const onlyEntry = only === undefined ? undefined : state.index.entries.get(only);
  const parent =
    onlyEntry !== undefined && onlyEntry.container.kind === 'node'
      ? state.index.entries.get(onlyEntry.container.id)
      : undefined;
  const fixedParent =
    parent?.type === 'fixed' &&
    onlyEntry?.container.kind === 'node' &&
    onlyEntry.container.list === 'children'
      ? parent
      : undefined;
  const parentBox = fixedParent === undefined ? undefined : measured?.all.get(fixedParent.id)?.[0];
  const parentSize = fixedParent?.node['size'];
  const mm = isJsonObject(parentSize)
    ? { w: numberOf(parentSize['w']), h: numberOf(parentSize['h']) }
    : undefined;
  let frameEditor: React.JSX.Element | undefined;
  if (
    !ctx.readOnly &&
    only !== undefined &&
    onlyEntry !== undefined &&
    fixedParent !== undefined &&
    parentBox !== undefined &&
    mm?.w !== undefined &&
    mm.h !== undefined &&
    mm.w > 0
  ) {
    const pxPerMm = parentBox.w / mm.w;
    const own = frameOf(onlyEntry.node, measured?.all.get(only)?.[0], pxPerMm);
    const siblings: FrameValue[] = [];
    for (const entry of state.index.entries.values()) {
      if (
        entry.id === only ||
        entry.container.kind !== 'node' ||
        entry.container.id !== fixedParent.id
      )
        continue;
      const frame = frameOf(entry.node, measured?.all.get(entry.id)?.[0], pxPerMm);
      if (frame !== undefined) siblings.push(frame);
    }
    if (own !== undefined) {
      frameEditor = (
        <FrameEditor
          key={only}
          frame={own}
          z={numberOf(
            isJsonObject(onlyEntry.node['frame']) ? onlyEntry.node['frame']['z'] : undefined,
          )}
          container={parentBox}
          containerMm={{ w: mm.w, h: mm.h }}
          siblings={siblings}
          onPreview={(preview) => {
            setLivePx(
              preview === undefined
                ? undefined
                : {
                    x0: parentBox.x + preview.x * pxPerMm,
                    x1: parentBox.x + (preview.x + preview.w) * pxPerMm,
                    y0: parentBox.y + preview.y * pxPerMm,
                    y1: parentBox.y + (preview.y + preview.h) * pxPerMm,
                  },
            );
          }}
          zoom={zoom}
          label={`${messages.frame}: ${only}`}
          onCommit={(value, coalesceKey) => {
            editor.execute(
              { kind: 'set', target: { kind: 'node', id: only }, path: ['frame'], value },
              coalesceKey === undefined ? { label: 'frame' } : { coalesceKey, label: 'frame' },
            );
          }}
        />
      );
    }
  }

  let columnBoxes: ReturnType<typeof columnBoxesOf>;
  const columnSelection = ctx.columnSelection;
  if (columnSelection !== undefined && measured !== undefined && only === columnSelection.tableId) {
    const tableEntry = state.index.entries.get(columnSelection.tableId);
    const frameDoc = frameRef.current?.contentDocument;
    if (tableEntry !== undefined && frameDoc !== null && frameDoc !== undefined) {
      const rows = scopeFor(ctx.data, state.index, tableEntry.id, 'rows');
      const position = visibleColumns(tableEntry.node, rows.data).findIndex(
        (column) => column.id === columnSelection.columnId,
      );
      if (position >= 0) columnBoxes = columnBoxesOf(frameDoc, columnSelection.tableId, position);
    }
  }

  const hoverBoxes =
    hover === undefined || state.selection.includes(hover)
      ? []
      : (measured?.all.get(hover) ?? []).slice(0, 1);
  const firstBox = only === undefined ? undefined : measured?.all.get(only)?.[0];
  const drop = ctx.drop;

  const revealedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (only === undefined) {
      revealedRef.current = undefined;
      return;
    }
    const box = measured?.all.get(only)?.[0];
    const scroller = scrollRef.current;
    const stage = stageRef.current;
    if (box === undefined || scroller === null || stage === null || revealedRef.current === only)
      return;
    revealedRef.current = only;
    const outer = scroller.getBoundingClientRect();
    const inner = stage.getBoundingClientRect();
    const margin = 48;
    const left = inner.left + box.x * zoom - outer.left;
    const right = left + box.w * zoom;
    const top = inner.top + box.y * zoom - outer.top;
    const bottom = top + box.h * zoom;
    const shift = (start: number, end: number, extent: number): number => {
      if (start < margin) return start - margin;
      if (end > extent - margin) return Math.min(end - (extent - margin), start - margin);
      return 0;
    };
    const dx = shift(left, right, scroller.clientWidth);
    const dy = shift(top, bottom, scroller.clientHeight);
    if (dx !== 0 || dy !== 0) scroller.scrollBy(dx, dy);
  }, [only, measured, zoom]);

  const selectionBase = selectedBoxes.reduce<
    { x0: number; x1: number; y0: number; y1: number } | undefined
  >(
    (range, { box }) =>
      range === undefined
        ? { x0: box.x, x1: box.x + box.w, y0: box.y, y1: box.y + box.h }
        : {
            x0: Math.min(range.x0, box.x),
            x1: Math.max(range.x1, box.x + box.w),
            y0: Math.min(range.y0, box.y),
            y1: Math.max(range.y1, box.y + box.h),
          },
    undefined,
  );
  const selectionRange = livePx ?? selectionBase;
  const rangeX =
    selectionRange === undefined
      ? undefined
      : { start: selectionRange.x0 / PX_PER_MM, end: selectionRange.x1 / PX_PER_MM };
  const rangeY =
    selectionRange === undefined
      ? undefined
      : { start: selectionRange.y0 / PX_PER_MM, end: selectionRange.y1 / PX_PER_MM };

  return (
    <div className="dsd-workspace" data-testid="workspace">
      <div className="dsd-ruler-corner" aria-hidden="true" />
      <Ruler
        orientation="x"
        origin={metrics.originX}
        scroll={metrics.scrollLeft}
        zoom={zoom}
        length={Math.max(0, metrics.width)}
        pageMm={size.w / PX_PER_MM}
        range={rangeX}
        label={messages.ui.rulerHorizontal}
        scroller={scrollRef}
      />
      <Ruler
        orientation="y"
        origin={metrics.originY}
        scroll={metrics.scrollTop}
        zoom={zoom}
        length={Math.max(0, metrics.height)}
        pageMm={size.h / PX_PER_MM}
        range={rangeY}
        label={messages.ui.rulerVertical}
        scroller={scrollRef}
      />
      <div
        className="dsd-canvas"
        ref={(element) => {
          scrollRef.current = element;
          setNodeRef(element);
        }}
        role="region"
        aria-label={messages.canvas}
        data-testid="canvas"
        style={{
          overflowX: size.w * zoom + 16 <= metrics.width + 2 ? 'hidden' : 'auto',
          overflowY: size.h * zoom + 92 <= metrics.height + 2 ? 'hidden' : 'auto',
        }}
        data-drop={ctx.dragging && drop !== undefined ? (drop.ok ? 'ok' : 'refused') : undefined}
      >
        {target !== 'screen' && hasRegionContent(state.document) ? (
          <div className="dsd-note" role="status" data-testid="margin-note">
            {messages.ui.marginNote}
          </div>
        ) : null}
        {ctx.truncations.length > 0 ? (
          <div className="dsd-note" role="status" data-testid="canvas-truncated">
            {messages.canvasTruncated}{' '}
            {ctx.truncations
              .map((entry) => `${entry.path} (${String(entry.shown)} of ${String(entry.total)})`)
              .join(', ')}
          </div>
        ) : null}
        {ctx.dragging && drop?.ok === false ? (
          <div className="dsd-drop-hint" role="status">
            {messages.ui.dropInside}
          </div>
        ) : null}
        <div style={{ width: size.w * zoom, height: size.h * zoom }}>
          <div ref={stageRef} className="dsd-stage" style={{ transform: `scale(${String(zoom)})` }}>
            <div ref={hostRef} />
            <div className="dsd-overlay" data-testid="overlay">
              {isEmptyDocument(state.document) ? (
                <div className="dsd-canvas-empty">
                  <EmptyState
                    icon="layers"
                    title={messages.ui.emptyCanvasTitle}
                    hint={messages.ui.emptyCanvasHint}
                  />
                </div>
              ) : null}

              {columnBoxes === undefined ? null : (
                <>
                  <div className="dsd-col-band" style={boxStyle(columnBoxes.band)} />
                  <div
                    className="dsd-col-sel"
                    data-testid="column-overlay"
                    data-column={columnSelection?.columnId}
                    style={boxStyle(columnBoxes.header)}
                  />
                </>
              )}
              {hoverBoxes.map((box, i) => (
                <div key={`h${String(i)}`} className="dsd-hover" style={boxStyle(box)} />
              ))}
              {frameEditor === undefined
                ? selectedBoxes.map(({ id, box }, i) => (
                    <div
                      key={`${id}${String(i)}`}
                      className="dsd-sel"
                      data-selected={id}
                      style={boxStyle(box)}
                    />
                  ))
                : frameEditor}
              {frameEditor === undefined &&
              only !== undefined &&
              firstBox !== undefined &&
              !ctx.readOnly ? (
                <MoveHandle
                  id={only}
                  box={firstBox}
                  label={messages.dragHandle}
                  bindable={onlyEntry?.type === 'text'}
                />
              ) : null}
              {drop?.ok === true ? (
                <div
                  className="dsd-indicator"
                  data-testid="drop-indicator"
                  style={boxStyle(drop.indicator)}
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
