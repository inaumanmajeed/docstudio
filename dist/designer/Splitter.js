import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef } from 'react';
const STEP = 16;
const LARGE_STEP = 64;
export function clampWidth(value, min, max) {
    return Math.min(Math.max(Math.round(value), min), max);
}
export function Splitter(props) {
    const { value, min, max, growsOnRight, onChange } = props;
    const sign = growsOnRight ? 1 : -1;
    const drag = useRef(undefined);
    useEffect(() => {
        const onEscape = (event) => {
            const active = drag.current;
            if (event.key !== 'Escape' || active === undefined)
                return;
            drag.current = undefined;
            onChange(active.start);
        };
        document.addEventListener('keydown', onEscape);
        return () => {
            document.removeEventListener('keydown', onEscape);
        };
    }, [onChange]);
    const onKeyDown = (event) => {
        const step = event.shiftKey ? LARGE_STEP : STEP;
        let next;
        if (event.key === 'ArrowRight')
            next = value + sign * step;
        else if (event.key === 'ArrowLeft')
            next = value - sign * step;
        else if (event.key === 'Home')
            next = min;
        else if (event.key === 'End')
            next = max;
        if (next === undefined)
            return;
        event.preventDefault();
        onChange(clampWidth(next, min, max));
    };
    const onPointerDown = (event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { startX: event.clientX, start: value };
    };
    const onPointerMove = (event) => {
        const active = drag.current;
        if (active === undefined)
            return;
        onChange(clampWidth(active.start + sign * (event.clientX - active.startX), min, max));
    };
    const onPointerEnd = (event) => {
        drag.current = undefined;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    };
    return (_jsx("div", { className: "dsd-splitter", role: "separator", "aria-orientation": "vertical", "aria-label": props.label, "aria-valuenow": value, "aria-valuemin": min, "aria-valuemax": max, tabIndex: 0, onKeyDown: onKeyDown, onPointerDown: onPointerDown, onPointerMove: onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd }));
}
