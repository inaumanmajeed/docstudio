import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { isJsonValue, validateTemplate } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { DiagnosticList } from './Problems.js';
export function parseJsonText(text) {
    try {
        const value = JSON.parse(text);
        return isJsonValue(value) ? { ok: true, value } : { ok: false };
    }
    catch {
        return { ok: false };
    }
}
export function JsonView() {
    const ctx = useDesigner();
    const { editor, messages } = ctx;
    const state = useEditorState(editor);
    const formatted = JSON.stringify(state.document, null, 2);
    const [draft, setDraft] = useState(formatted);
    const [outcome, setOutcome] = useState(undefined);
    useEffect(() => {
        setDraft(formatted);
        setOutcome(undefined);
    }, [formatted]);
    const apply = () => {
        const parsed = parseJsonText(draft);
        if (!parsed.ok) {
            setOutcome({ ok: false, message: messages.invalidJson, diagnostics: [] });
            return;
        }
        const checked = validateTemplate(parsed.value, {
            registry: ctx.registry,
            limits: editor.limits,
            ...(ctx.mode === 'component' ? { allowProps: true, allowSlots: true } : {}),
            ...(ctx.formatters === undefined ? {} : { formatters: ctx.formatters }),
        });
        if (!checked.valid) {
            setOutcome({ ok: false, message: messages.refused, diagnostics: checked.diagnostics });
            return;
        }
        const result = editor.execute({ kind: 'replaceDocument', document: parsed.value }, { label: 'json' });
        setOutcome(result.ok
            ? { ok: true }
            : { ok: false, message: result.reason, diagnostics: result.diagnostics });
        if (result.ok)
            ctx.announce(messages.applied);
    };
    return (_jsxs("section", { className: "dsd-panel dsd-fill", "aria-label": messages.json, children: [_jsx("textarea", { className: "dsd-json", spellCheck: false, dir: "ltr", value: draft, readOnly: ctx.readOnly, "aria-label": messages.json, onChange: (event) => {
                    setDraft(event.target.value);
                } }), _jsxs("div", { className: "dsd-btnrow", children: [_jsx("button", { type: "button", className: "dsd-btn dsd-primary", disabled: ctx.readOnly || draft === formatted, onClick: apply, children: messages.apply }), _jsx("button", { type: "button", className: "dsd-btn", disabled: draft === formatted, onClick: () => {
                            setDraft(formatted);
                            setOutcome(undefined);
                        }, children: messages.revert })] }), outcome === undefined || outcome.ok ? null : (_jsxs("div", { role: "alert", className: "dsd-alert", children: [_jsx("p", { children: outcome.message }), _jsx(DiagnosticList, { diagnostics: outcome.diagnostics, index: state.index, empty: "", onSelect: (id) => {
                            editor.select([id]);
                        } })] }))] }));
}
