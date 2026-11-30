import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useRef } from 'react';
import { FRAME_CSP } from './canvas-html.js';
import { useDesigner } from './context.js';
export function PreviewDialog(props) {
    const ctx = useDesigner();
    const t = ctx.messages.actions;
    const close = useRef(null);
    const slot = useRef(null);
    const { onClose } = props;
    useEffect(() => {
        const previous = document.activeElement;
        close.current?.focus();
        const onKey = (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onClose();
            }
        };
        document.addEventListener('keydown', onKey, true);
        return () => {
            document.removeEventListener('keydown', onKey, true);
            if (previous instanceof HTMLElement)
                previous.focus();
        };
    }, [onClose]);
    const { html } = props.result;
    const title = t.previewTitle;
    useLayoutEffect(() => {
        const host = slot.current;
        if (host === null || html === '')
            return;
        const frame = host.ownerDocument.createElement('iframe');
        frame.className = 'dsd-modal-frame';
        frame.setAttribute('title', title);
        frame.setAttribute('sandbox', 'allow-same-origin');
        frame.setAttribute('csp', FRAME_CSP);
        frame.srcdoc = html;
        host.replaceChildren(frame);
        return () => {
            frame.remove();
        };
    }, [html, title]);
    const errors = props.result.diagnostics.filter((entry) => entry.severity === 'error');
    const warnings = props.result.diagnostics.filter((entry) => entry.severity === 'warning');
    const showDocument = html !== '';
    return (_jsx("div", { className: "dsd-modal", onPointerDown: (event) => {
            if (event.target === event.currentTarget)
                onClose();
        }, children: _jsxs("div", { className: "dsd-modal-card", role: "dialog", "aria-modal": "true", "aria-label": t.previewTitle, children: [_jsxs("header", { className: "dsd-modal-head", children: [_jsx("h2", { children: t.previewTitle }), warnings.length > 0 && errors.length === 0 ? (_jsx("span", { className: "dsd-muted", "data-testid": "preview-warnings", children: `${String(warnings.length)} ${t.warnings}` })) : null, _jsx("span", { className: "dsd-spacer" }), _jsx("button", { ref: close, type: "button", className: "dsd-btn dsd-primary", onClick: onClose, children: t.close })] }), errors.length > 0 ? (_jsxs("div", { className: "dsd-alert", role: "alert", "data-testid": "preview-errors", children: [_jsx("strong", { children: t.cannotRender }), _jsx("ul", { children: errors.map((entry, position) => (_jsxs("li", { children: [_jsx("code", { children: entry.code }), " ", entry.message] }, `${entry.code}${entry.path}${String(position)}`))) })] })) : null, showDocument ? _jsx("div", { ref: slot, className: "dsd-modal-slot" }) : null] }) }));
}
