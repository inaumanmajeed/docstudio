import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
const SHOW_DELAY_MS = 350;
const EDGE = 8;
const TARGET = '[title],[data-tip],.dsd-ibtn[aria-label]';
function textOf(element) {
    const own = element.getAttribute('data-tip') ?? element.getAttribute('title');
    if (own !== null && own !== '')
        return own;
    return element.classList.contains('dsd-ibtn') ? element.getAttribute('aria-label') : null;
}
function place(element, text) {
    const rect = element.getBoundingClientRect();
    const left = rect.left + rect.width / 2;
    const above = rect.bottom + 52 > window.innerHeight;
    return { text, left, top: above ? rect.top - 8 : rect.bottom + 8, above };
}
export function TooltipLayer() {
    const anchor = useRef(null);
    const bubble = useRef(null);
    const [shown, setShown] = useState(undefined);
    useLayoutEffect(() => {
        const element = bubble.current;
        if (element === null || shown === undefined)
            return;
        const half = element.offsetWidth / 2;
        const left = Math.max(EDGE + half, Math.min(window.innerWidth - EDGE - half, shown.left));
        element.style.left = `${String(left)}px`;
    }, [shown]);
    useEffect(() => {
        const host = anchor.current?.closest('.dsd-root');
        if (host === null || host === undefined)
            return;
        let timer = 0;
        let current;
        let stored = null;
        const hide = () => {
            window.clearTimeout(timer);
            if (current !== undefined && stored !== null)
                current.setAttribute('title', stored);
            current = undefined;
            stored = null;
            setShown(undefined);
        };
        const start = (target, immediate) => {
            if (target === current)
                return;
            hide();
            const text = textOf(target);
            if (text === null)
                return;
            current = target;
            stored = target.getAttribute('title');
            if (stored !== null)
                target.removeAttribute('title');
            if (immediate)
                setShown(place(target, text));
            else
                timer = window.setTimeout(() => {
                    setShown(place(target, text));
                }, SHOW_DELAY_MS);
        };
        const onOver = (event) => {
            if (event instanceof PointerEvent && event.pointerType === 'touch')
                return;
            const target = event.target instanceof Element ? event.target.closest(TARGET) : null;
            if (target === null || !host.contains(target) || target.closest('.dsd-workspace') !== null)
                return;
            start(target, false);
        };
        const onOut = (event) => {
            if (!(event instanceof PointerEvent) || current === undefined)
                return;
            const next = event.relatedTarget;
            if (next instanceof Node && current.contains(next))
                return;
            hide();
        };
        const onFocus = (event) => {
            const target = event.target instanceof Element ? event.target.closest(TARGET) : null;
            if (target === null || !host.contains(target) || !target.matches(':focus-visible'))
                return;
            start(target, true);
        };
        host.addEventListener('pointerover', onOver);
        host.addEventListener('pointerout', onOut);
        host.addEventListener('focusin', onFocus);
        host.addEventListener('focusout', hide);
        host.addEventListener('pointerdown', hide, true);
        host.addEventListener('keydown', hide, true);
        document.addEventListener('scroll', hide, true);
        return () => {
            hide();
            host.removeEventListener('pointerover', onOver);
            host.removeEventListener('pointerout', onOut);
            host.removeEventListener('focusin', onFocus);
            host.removeEventListener('focusout', hide);
            host.removeEventListener('pointerdown', hide, true);
            host.removeEventListener('keydown', hide, true);
            document.removeEventListener('scroll', hide, true);
        };
    }, []);
    return (_jsxs(_Fragment, { children: [_jsx("span", { ref: anchor, hidden: true }), shown === undefined ? null : (_jsx("div", { ref: bubble, role: "tooltip", className: "dsd-tooltip", "data-above": shown.above ? 'true' : undefined, style: { left: shown.left, top: shown.top }, children: shown.text }))] }));
}
