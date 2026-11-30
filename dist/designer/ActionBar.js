import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useState } from 'react';
import { isJsonValue } from '../core/index.js';
import { printHtml } from '../pdf/index.js';
import { resolveActions } from './actions.js';
import { libraryStore } from './library.js';
import { useDesigner } from './context.js';
import { buildDocumentOutput } from './canvas-html.js';
import { PreviewDialog } from './PreviewDialog.js';
export function ActionBar(props) {
    const ctx = useDesigner();
    const t = ctx.messages.actions;
    const [preview, setPreview] = useState(undefined);
    const [busy, setBusy] = useState('idle');
    const resolved = resolveActions(props, ctx.mode === 'component');
    const closePreview = useCallback(() => {
        setPreview(undefined);
    }, []);
    if (resolved.length === 0)
        return null;
    const payload = () => {
        const data = isJsonValue(ctx.data.sample) ? ctx.data.sample : {};
        return { template: ctx.editor.getState().document, data };
    };
    const render = (current) => buildDocumentOutput(current.template, current.data, {
        registry: ctx.registry,
        limits: ctx.editor.limits,
        ...(ctx.library === undefined ? {} : { components: libraryStore(ctx.library) }),
        ...(ctx.migrations === undefined ? {} : { migrations: ctx.migrations }),
        ...(ctx.formatters === undefined ? {} : { formatters: ctx.formatters }),
    });
    const view = () => {
        const current = payload();
        if (props.onView !== undefined) {
            props.onView(current);
            return;
        }
        setPreview(render(current));
    };
    const print = () => {
        const current = payload();
        if (props.onPrint !== undefined) {
            props.onPrint(current);
            return;
        }
        const result = render(current);
        if (!result.ok) {
            setPreview(result);
            ctx.announce(t.printFailed);
            return;
        }
        printHtml(result.html).then(() => {
            ctx.announce(t.printed);
        }, () => {
            ctx.announce(t.printFailed);
        });
    };
    const submit = () => {
        if (props.onSubmit === undefined || busy === 'submitting')
            return;
        const current = payload();
        setBusy('submitting');
        ctx.announce(t.submitting);
        Promise.resolve()
            .then(() => props.onSubmit?.(current))
            .then(() => {
            ctx.editor.markSaved();
            ctx.announce(t.submitted);
        }, () => {
            ctx.announce(t.submitFailed);
        })
            .finally(() => {
            setBusy('idle');
        });
    };
    const run = { view, print, submit };
    const defaults = { view: t.view, print: t.print, submit: t.submit };
    return (_jsxs(_Fragment, { children: [_jsx("div", { className: "dsd-tgroup dsd-actions", role: "group", "aria-label": t.group, children: resolved.map((action) => (_jsx("button", { type: "button", className: `dsd-btn dsd-action${action.name === 'submit' ? ' dsd-primary' : ''}`, "data-action": action.name, disabled: action.name === 'submit' && busy === 'submitting', onClick: run[action.name], children: action.label ?? defaults[action.name] }, action.name))) }), preview === undefined ? null : _jsx(PreviewDialog, { result: preview, onClose: closePreview })] }));
}
