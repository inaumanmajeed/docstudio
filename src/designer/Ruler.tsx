import { memo } from 'react';
import { mmToView } from './viewport.js';
import { rulerTicks } from './ruler-ticks.js';

export interface RulerProps {
  readonly orientation: 'x' | 'y';
  readonly origin: number;
  readonly scroll: number;
  readonly zoom: number;
  readonly length: number;
  readonly pageMm: number;
  readonly range: { readonly start: number; readonly end: number } | undefined;
  readonly label: string;
}

const THICKNESS = 22;
const LEVEL_SIZE = { major: 12, mid: 8, minor: 4 } as const;

function RulerBase(props: RulerProps): React.JSX.Element {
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
    </svg>
  );
}

export const Ruler = memo(RulerBase);
export const RULER_THICKNESS = THICKNESS;
