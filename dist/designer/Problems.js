import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { EmptyState } from './ui/primitives.js';
import { useDesigner, useEditorState } from './context.js';
import { entryForPointer } from './model.js';
export function DiagnosticList(props) {
    if (props.diagnostics.length === 0)
        return props.empty === '' ? _jsx("p", {}) : _jsx(EmptyState, { icon: "check", title: props.empty });
    return (_jsx("ul", { className: "dsd-diag", children: props.diagnostics.map((diagnostic, i) => {
            const entry = entryForPointer(props.index, diagnostic.path);
            return (_jsxs("li", { className: `dsd-sev-${diagnostic.severity}`, children: [_jsx("button", { type: "button", className: "dsd-btn", disabled: entry === undefined, onClick: () => {
                            if (entry !== undefined)
                                props.onSelect(entry.id);
                        }, children: diagnostic.severity }), _jsx("code", { children: diagnostic.code }), _jsx("span", { children: diagnostic.message }), _jsx("code", { className: "dsd-diag-path", children: diagnostic.path })] }, `${diagnostic.code}${diagnostic.path}${String(i)}`));
        }) }));
}
export function Problems() {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    return (_jsxs("section", { className: "dsd-panel", "aria-label": ctx.messages.problems, children: [_jsx("h2", { children: ctx.messages.problems }), _jsx(DiagnosticList, { diagnostics: [...state.diagnostics, ...ctx.compileDiagnostics, ...ctx.bindingDiagnostics], index: state.index, empty: ctx.messages.noProblems, onSelect: (id) => {
                    ctx.editor.select([id]);
                } })] }));
}
