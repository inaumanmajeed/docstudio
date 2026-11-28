import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { JsonObject } from '../core/index.js';
import {
  HANDLES,
  clampFrame,
  moveFrame,
  nudgeFrame,
  resizeFrame,
  rotateFrame,
  roundMm,
  snapToleranceMm,
  snapTargetsFor,
  type FrameValue,
  type Guide,
  type Handle,
  type SnapTargets,
} from './frame-math.js';
import type { Box } from './geometry.js';

export const OVERSHOOT_MM = 5;
export const ROTATE_STEP = 15;

type Gesture =
  | {
      readonly kind: 'move';
      readonly startX: number;
      readonly startY: number;
      readonly start: FrameValue;
    }
  | {
      readonly kind: 'resize';
      readonly handle: Handle;
      readonly startX: number;
      readonly startY: number;
      readonly start: FrameValue;
    }
  | { readonly kind: 'rotate'; readonly start: FrameValue };

export interface FrameEditorProps {
  readonly frame: FrameValue;
  readonly z: number | undefined;
  readonly container: Box;
  readonly containerMm: { readonly w: number; readonly h: number };
  readonly siblings: readonly FrameValue[];
  readonly zoom: number;
  readonly label: string;
  readonly onCommit: (value: JsonObject, coalesceKey: string | undefined) => void;
}

export function frameToJson(frame: FrameValue, z: number | undefined): JsonObject {
  const value: JsonObject = {
    x: roundMm(frame.x),
    y: roundMm(frame.y),
    w: roundMm(frame.w),
    h: roundMm(frame.h),
  };
  if (frame.rotate !== undefined && frame.rotate !== 0) value['rotate'] = frame.rotate;
  if (z !== undefined) value['z'] = z;
  return value;
}

export function FrameEditor(props: FrameEditorProps): React.JSX.Element {
  const { container, containerMm, zoom } = props;
  const pxPerMm = container.w / containerMm.w;
  const tolerance = snapToleranceMm(pxPerMm, zoom);
  const [preview, setPreview] = useState<FrameValue | undefined>(undefined);
  const [guides, setGuides] = useState<readonly Guide[]>([]);
  const gesture = useRef<Gesture | undefined>(undefined);
  const targets = useRef<SnapTargets | undefined>(undefined);
  const current = preview ?? props.frame;

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape' || gesture.current === undefined) return;
      event.preventDefault();
      gesture.current = undefined;
      setPreview(undefined);
      setGuides([]);
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
    };
  }, []);

  const begin = (event: PointerEvent<HTMLDivElement>, next: Gesture): void => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    targets.current = snapTargetsFor(containerMm, props.siblings);
    gesture.current = next;
  };

  const track = (event: PointerEvent<HTMLDivElement>): void => {
    const active = gesture.current;
    if (active === undefined) return;
    const snap = !event.altKey;
    if (active.kind === 'rotate') {
      const rect = event.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
      const originX = rect?.left ?? 0;
      const originY = rect?.top ?? 0;
      const pointer = {
        x: ((event.clientX - originX) / zoom - container.x) / pxPerMm,
        y: ((event.clientY - originY) / zoom - container.y) / pxPerMm,
      };
      setPreview(rotateFrame(active.start, pointer, event.shiftKey ? 1 : ROTATE_STEP));
      return;
    }
    const dx = (event.clientX - active.startX) / zoom / pxPerMm;
    const dy = (event.clientY - active.startY) / zoom / pxPerMm;
    const result =
      active.kind === 'move'
        ? moveFrame(active.start, dx, dy, targets.current, snap, tolerance)
        : resizeFrame(active.start, active.handle, dx, dy, targets.current, snap, tolerance);
    setPreview(clampFrame(result.frame, containerMm, OVERSHOOT_MM));
    setGuides(result.guides);
  };

  const finish = (event: PointerEvent<HTMLDivElement>): void => {
    if (gesture.current === undefined) return;
    gesture.current = undefined;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const final = preview;
    setPreview(undefined);
    setGuides([]);
    if (final !== undefined) props.onCommit(frameToJson(final, props.z), undefined);
  };

  const cancel = (event: PointerEvent<HTMLDivElement>): void => {
    gesture.current = undefined;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setPreview(undefined);
    setGuides([]);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const next = nudgeFrame(props.frame, event.key, event.shiftKey);
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    props.onCommit(
      frameToJson(clampFrame(next, containerMm, OVERSHOOT_MM), props.z),
      'frame-nudge',
    );
  };

  const style = {
    left: container.x + current.x * pxPerMm,
    top: container.y + current.y * pxPerMm,
    width: current.w * pxPerMm,
    height: current.h * pxPerMm,
    transform: current.rotate === undefined ? undefined : `rotate(${String(current.rotate)}deg)`,
  };
  const position = (handle: Handle): { left: string; top: string } => ({
    left: handle.includes('w') ? '0%' : handle.includes('e') ? '100%' : '50%',
    top: handle.includes('n') ? '0%' : handle.includes('s') ? '100%' : '50%',
  });

  return (
    <>
      <div
        className="dsd-frame"
        role="group"
        tabIndex={0}
        aria-label={props.label}
        style={style}
        onPointerDown={(event) => {
          begin(event, {
            kind: 'move',
            startX: event.clientX,
            startY: event.clientY,
            start: props.frame,
          });
        }}
        onPointerMove={track}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onKeyDown={onKeyDown}
        data-testid="frame-editor"
      >
        {HANDLES.map((handle) => (
          <div
            key={handle}
            className="dsd-handle"
            data-handle={handle}
            style={{ ...position(handle), cursor: `${handle}-resize` }}
            onPointerDown={(event) => {
              begin(event, {
                kind: 'resize',
                handle,
                startX: event.clientX,
                startY: event.clientY,
                start: props.frame,
              });
            }}
            onPointerMove={track}
            onPointerUp={finish}
            onPointerCancel={cancel}
          />
        ))}
        {preview === undefined ? null : (
          <div
            className="dsd-readout"
            aria-hidden="true"
            style={{ transform: `scale(${String(1 / zoom)})`, transformOrigin: '0 0' }}
          >
            {`X ${String(roundMm(current.x))}  Y ${String(roundMm(current.y))}  W ${String(roundMm(current.w))}  H ${String(roundMm(current.h))}`}
          </div>
        )}
        <div
          className="dsd-rotate"
          data-handle="rotate"
          onPointerDown={(event) => {
            begin(event, { kind: 'rotate', start: props.frame });
          }}
          onPointerMove={track}
          onPointerUp={finish}
          onPointerCancel={cancel}
        />
      </div>
      {guides.map((guide) =>
        guide.axis === 'x' ? (
          <div
            key={`x${String(guide.at)}`}
            className="dsd-guide"
            style={{
              left: container.x + guide.at * pxPerMm,
              top: container.y,
              width: 1,
              height: container.h,
            }}
          />
        ) : (
          <div
            key={`y${String(guide.at)}`}
            className="dsd-guide"
            style={{
              left: container.x,
              top: container.y + guide.at * pxPerMm,
              width: container.w,
              height: 1,
            }}
          />
        ),
      )}
    </>
  );
}
