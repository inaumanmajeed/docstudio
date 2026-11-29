import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { HANDLES, clampFrame, moveFrame, nudgeFrame, resizeFrame, rotateFrame, roundMm, snapToleranceMm, snapTargetsFor, } from './frame-math.js';
export const OVERSHOOT_MM = 5;
export const ROTATE_STEP = 15;
export function frameToJson(frame, z) {
    const value = {
        x: roundMm(frame.x),
        y: roundMm(frame.y),
        w: roundMm(frame.w),
        h: roundMm(frame.h),
    };
    if (frame.rotate !== undefined && frame.rotate !== 0)
        value['rotate'] = frame.rotate;
    if (z !== undefined)
        value['z'] = z;
    return value;
}
export function FrameEditor(props) {
    const { container, containerMm, zoom } = props;
    const pxPerMm = container.w / containerMm.w;
    const tolerance = snapToleranceMm(pxPerMm, zoom);
    const [preview, setPreview] = useState(undefined);
    const [guides, setGuides] = useState([]);
    const gesture = useRef(undefined);
    const targets = useRef(undefined);
    const current = preview ?? props.frame;
    const previewSink = useRef(props.onPreview);
    previewSink.current = props.onPreview;
    useEffect(() => {
        previewSink.current?.(preview);
    }, [preview]);
    useEffect(() => () => {
        previewSink.current?.(undefined);
    }, []);
    useEffect(() => {
        const onKey = (event) => {
            if (event.key !== 'Escape' || gesture.current === undefined)
                return;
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
    const begin = (event, next) => {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        targets.current = snapTargetsFor(containerMm, props.siblings);
        gesture.current = next;
    };
    const track = (event) => {
        const active = gesture.current;
        if (active === undefined)
            return;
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
        const result = active.kind === 'move'
            ? moveFrame(active.start, dx, dy, targets.current, snap, tolerance)
            : resizeFrame(active.start, active.handle, dx, dy, targets.current, snap, tolerance);
        setPreview(clampFrame(result.frame, containerMm, OVERSHOOT_MM));
        setGuides(result.guides);
    };
    const finish = (event) => {
        if (gesture.current === undefined)
            return;
        gesture.current = undefined;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        const final = preview;
        setPreview(undefined);
        setGuides([]);
        if (final !== undefined)
            props.onCommit(frameToJson(final, props.z), undefined);
    };
    const cancel = (event) => {
        gesture.current = undefined;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        setPreview(undefined);
        setGuides([]);
    };
    const onKeyDown = (event) => {
        const next = nudgeFrame(props.frame, event.key, event.shiftKey);
        if (next === undefined)
            return;
        event.preventDefault();
        event.stopPropagation();
        props.onCommit(frameToJson(clampFrame(next, containerMm, OVERSHOOT_MM), props.z), 'frame-nudge');
    };
    const style = {
        left: container.x + current.x * pxPerMm,
        top: container.y + current.y * pxPerMm,
        width: current.w * pxPerMm,
        height: current.h * pxPerMm,
        transform: current.rotate === undefined ? undefined : `rotate(${String(current.rotate)}deg)`,
    };
    const position = (handle) => ({
        left: handle.includes('w') ? '0%' : handle.includes('e') ? '100%' : '50%',
        top: handle.includes('n') ? '0%' : handle.includes('s') ? '100%' : '50%',
    });
    return (_jsxs(_Fragment, { children: [_jsxs("div", { className: "dsd-frame", role: "group", tabIndex: 0, "aria-label": props.label, style: style, onPointerDown: (event) => {
                    begin(event, {
                        kind: 'move',
                        startX: event.clientX,
                        startY: event.clientY,
                        start: props.frame,
                    });
                }, onPointerMove: track, onPointerUp: finish, onPointerCancel: cancel, onKeyDown: onKeyDown, "data-testid": "frame-editor", children: [HANDLES.map((handle) => (_jsx("div", { className: "dsd-handle", "data-handle": handle, style: { ...position(handle), cursor: `${handle}-resize` }, onPointerDown: (event) => {
                            begin(event, {
                                kind: 'resize',
                                handle,
                                startX: event.clientX,
                                startY: event.clientY,
                                start: props.frame,
                            });
                        }, onPointerMove: track, onPointerUp: finish, onPointerCancel: cancel }, handle))), _jsx("div", { className: "dsd-rotate", "data-handle": "rotate", onPointerDown: (event) => {
                            begin(event, { kind: 'rotate', start: props.frame });
                        }, onPointerMove: track, onPointerUp: finish, onPointerCancel: cancel })] }), guides.map((guide) => guide.axis === 'x' ? (_jsx("div", { className: "dsd-guide", style: {
                    left: container.x + guide.at * pxPerMm,
                    top: container.y,
                    width: 1,
                    height: container.h,
                } }, `x${String(guide.at)}`)) : (_jsx("div", { className: "dsd-guide", style: {
                    left: container.x,
                    top: container.y + guide.at * pxPerMm,
                    width: container.w,
                    height: 1,
                } }, `y${String(guide.at)}`)))] }));
}
