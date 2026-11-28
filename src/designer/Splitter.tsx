import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

const STEP = 16;
const LARGE_STEP = 64;

export interface SplitterProps {
  readonly label: string;
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly growsOnRight: boolean;
  readonly onChange: (value: number) => void;
}

export function clampWidth(value: number, min: number, max: number): number {
  return Math.min(Math.max(Math.round(value), min), max);
}

export function Splitter(props: SplitterProps): React.JSX.Element {
  const { value, min, max, growsOnRight, onChange } = props;
  const sign = growsOnRight ? 1 : -1;
  const drag = useRef<{ readonly startX: number; readonly start: number } | undefined>(undefined);

  useEffect(() => {
    const onEscape = (event: globalThis.KeyboardEvent): void => {
      const active = drag.current;
      if (event.key !== 'Escape' || active === undefined) return;
      drag.current = undefined;
      onChange(active.start);
    };
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('keydown', onEscape);
    };
  }, [onChange]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = event.shiftKey ? LARGE_STEP : STEP;
    let next: number | undefined;
    if (event.key === 'ArrowRight') next = value + sign * step;
    else if (event.key === 'ArrowLeft') next = value - sign * step;
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    if (next === undefined) return;
    event.preventDefault();
    onChange(clampWidth(next, min, max));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, start: value };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const active = drag.current;
    if (active === undefined) return;
    onChange(clampWidth(active.start + sign * (event.clientX - active.startX), min, max));
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>): void => {
    drag.current = undefined;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      className="dsd-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label={props.label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    />
  );
}
