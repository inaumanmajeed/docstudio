import { memo, useEffect, useState, type RefObject } from 'react';
import { formatMm, rulerTicks } from './ruler-ticks.js';
import { mmToView, viewToMm } from './viewport.js';

export interface RulerProps {
  readonly orientation: 'x' | 'y';
  readonly origin: number;
  readonly scroll: number;
  readonly zoom: number;
  readonly length: number;
  readonly pageMm: number;
  readonly range: { readonly start: number; readonly end: number } | undefined;
  readonly label: string;
  readonly scroller: RefObject<HTMLElement | null>;
}

const THICKNESS = 22;
const LEVEL_SIZE = { major: 12, mid: 8, minor: 4 } as const;

interface MarkerProps {
  readonly orientation: 'x' | 'y';
  readonly origin: number;
  readonly scroll: number;
  readonly zoom: number;
  readonly scroller: RefObject<HTMLElement | null>;
}

function PointerMarker(props: MarkerProps): React.JSX.Element | null {
  const { orientation, origin, scroll, zoom, scroller } = props;
  const [position, setPosition] = useState<number | undefined>(undefined);
  useEffect(() => {
    let frame = 0;
    let latest: { x: number; y: number } | undefined;
    const apply = (): void => {
      frame = 0;
      const element = scroller.current;
      if (element === null || latest === undefined) {
        setPosition(undefined);
        return;
      }
      const rect = element.getBoundingClientRect();
      const inside =
        latest.x >= rect.left &&
        latest.x <= rect.right &&
        latest.y >= rect.top &&
        latest.y <= rect.bottom;
      if (!inside) {
        setPosition(undefined);
        return;
      }
      setPosition(orientation === 'x' ? latest.x - rect.left : latest.y - rect.top);
    };
    const onMove = (event: PointerEvent): void => {
      latest = { x: event.clientX, y: event.clientY };
      if (frame === 0) frame = requestAnimationFrame(apply);
    };
    const onLeave = (): void => {
      latest = undefined;
      if (frame === 0) frame = requestAnimationFrame(apply);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [orientation, scroller]);
  if (position === undefined) return null;
  const value = formatMm(viewToMm(position, origin, scroll, zoom));
  return orientation === 'x' ? (
    <g data-testid="ruler-marker-x" data-mm={value}>
      <line className="dsd-ruler-marker" x1={position} x2={position} y1={0} y2={THICKNESS} />
      <text className="dsd-ruler-marker-label" x={position + 3} y={19}>
        {value}
      </text>
    </g>
  ) : (
    <g data-testid="ruler-marker-y" data-mm={value}>
      <line className="dsd-ruler-marker" x1={0} x2={THICKNESS} y1={position} y2={position} />
      <text className="dsd-ruler-marker-label" x={3} y={position + 11}>
        {value}
      </text>
    </g>
  );
}

const Ticks = memo(function Ticks(props: {
  readonly orientation: 'x' | 'y';
  readonly origin: number;
  readonly scroll: number;
  readonly zoom: number;
  readonly length: number;
}): React.JSX.Element {
  const { orientation, origin, scroll, zoom, length } = props;
  const ticks = rulerTicks({ origin, scroll, zoom, length });
  const horizontal = orientation === 'x';
  const path = ticks
    .map((tick) => {
      const size = LEVEL_SIZE[tick.level];
      const at = tick.position.toFixed(2);
      return horizontal
        ? `M${at} ${String(THICKNESS)}V${String(THICKNESS - size)}`
        : `M${String(THICKNESS)} ${at}H${String(THICKNESS - size)}`;
    })
    .join('');
  return (
    <>
      <path className="dsd-ruler-ticks" d={path} />
      {ticks.map((tick) =>
        tick.label === undefined ? null : horizontal ? (
          <text
            key={tick.position}
            className="dsd-ruler-label"
            x={tick.position + 3}
            y={10}
            data-mm={tick.label}
          >
            {tick.label}
          </text>
        ) : (
          <text
            key={tick.position}
            className="dsd-ruler-label"
            transform={`translate(10 ${(tick.position - 3).toFixed(2)}) rotate(-90)`}
            data-mm={tick.label}
          >
            {tick.label}
          </text>
        ),
      )}
    </>
  );
});

function RulerBase(props: RulerProps): React.JSX.Element {
  const { orientation, origin, scroll, zoom, length } = props;
  const horizontal = orientation === 'x';
  const pageStart = mmToView(0, origin, scroll, zoom);
  const pageEnd = mmToView(props.pageMm, origin, scroll, zoom);
  const rangeStart =
    props.range === undefined ? undefined : mmToView(props.range.start, origin, scroll, zoom);
  const rangeEnd =
    props.range === undefined ? undefined : mmToView(props.range.end, origin, scroll, zoom);
  return (
    <svg
      className={`dsd-ruler dsd-ruler-${orientation}`}
      role="img"
      aria-label={props.label}
      data-testid={`ruler-${orientation}`}
      data-zoom={zoom}
      width={horizontal ? length : THICKNESS}
      height={horizontal ? THICKNESS : length}
    >
      <rect
        className="dsd-ruler-page"
        x={horizontal ? pageStart : 0}
        y={horizontal ? 0 : pageStart}
        width={horizontal ? Math.max(0, pageEnd - pageStart) : THICKNESS}
        height={horizontal ? THICKNESS : Math.max(0, pageEnd - pageStart)}
      />
      {rangeStart === undefined || rangeEnd === undefined ? null : (
        <rect
          className="dsd-ruler-range"
          data-testid={`ruler-range-${orientation}`}
          x={horizontal ? rangeStart : 0}
          y={horizontal ? 0 : rangeStart}
          width={horizontal ? Math.max(1, rangeEnd - rangeStart) : THICKNESS}
          height={horizontal ? THICKNESS : Math.max(1, rangeEnd - rangeStart)}
        />
      )}
      <Ticks
        orientation={orientation}
        origin={origin}
        scroll={scroll}
        zoom={zoom}
        length={length}
      />
      <PointerMarker
        orientation={orientation}
        origin={origin}
        scroll={scroll}
        zoom={zoom}
        scroller={props.scroller}
      />
    </svg>
  );
}

export const Ruler = memo(RulerBase);
