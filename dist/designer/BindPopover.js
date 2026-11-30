import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDesigner, useEditorState } from './context.js';
import { pathChoices, scopeFor } from './data-context.js';
export function BindPopover(props) {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const list = useRef(null);
    const { onClose } = props;
    const choices = useMemo(() => pathChoices(scopeFor(ctx.data, state.index, props.nodeId)).filter((c) => c.type !== 'object' && c.type !== 'array'), [ctx.data, state.index, props.nodeId]);
    useEffect(() => {
        const away = (event) => {
            if (event.target instanceof Node && list.current?.contains(event.target) === true)
                return;
            onClose();
        };
        const key = (event) => {
            if (event.key === 'Escape')
                onClose();
        };
        document.addEventListener('pointerdown', away, true);
        document.addEventListener('keydown', key);
        list.current?.querySelector('button')?.focus();
        return () => {
            document.removeEventListener('pointerdown', away, true);
            document.removeEventListener('keydown', key);
        };
    }, [onClose]);
    const host = document.querySelector('.dsd-root');
    if (host === null)
        return null;
    const left = Math.max(8, Math.min(props.anchor.left, window.innerWidth - 268));
    const below = window.innerHeight - props.anchor.bottom > 220;
    return createPortal(_jsxs("div", { ref: list, className: "dsd-bind-pop", role: "dialog", "aria-label": ctx.messages.bindValue, style: {
            left,
            ...(below
                ? { top: props.anchor.bottom + 4 }
                : { bottom: window.innerHeight - props.anchor.top + 4 }),
        }, children: [_jsx("h3", { children: ctx.messages.bindValue }), choices.length === 0 ? (_jsx("p", { children: ctx.messages.noBindablePaths })) : (_jsx("ul", { children: choices.map((choice) => (_jsx("li", { children: _jsxs("button", { type: "button", onClick: () => {
                            ctx.editor.execute({
                                kind: 'set',
                                target: { kind: 'node', id: props.nodeId },
                                path: ['content'],
                                value: [{ path: choice.path }],
                            });
                            onClose();
                        }, children: [_jsx("code", { children: choice.path }), _jsx("span", { children: choice.type })] }) }, choice.path))) }))] }), host);
}
