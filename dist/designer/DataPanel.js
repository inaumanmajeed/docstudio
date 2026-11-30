import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from 'react';
import { listBindingPaths, rootScope } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { createDataContext } from './data-context.js';
import { previewEnvironment, previewExpression } from './expression-preview.js';
import { Group } from './ui/primitives.js';
const MAX_FILE_BYTES = 10_000_000;
const MAX_LISTED_PATHS = 200;
const MISSING_SAMPLE = { present: 'text', empty: null, object: { a: 1 } };
const MISSING_CASES = [
    { label: 'missing key', path: 'absent' },
    { label: 'null value', path: 'empty' },
    { label: 'wrong type (object)', path: 'object' },
    { label: 'present', path: 'present' },
];
function MissingDataPreview() {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const { policy, formatters } = previewEnvironment(state.document, ctx.formatters);
    const rows = MISSING_CASES.map((entry) => ({
        ...entry,
        preview: previewExpression({ path: entry.path }, rootScope(MISSING_SAMPLE), {
            purpose: 'text',
            policy,
            formatters,
        }),
    }));
    return (_jsxs("div", { children: [_jsx("p", { "data-testid": "missing-policy", children: policy }), _jsx("table", { className: "dsd-table", children: _jsx("tbody", { children: rows.map((row) => (_jsxs("tr", { children: [_jsx("th", { scope: "row", children: row.label }), _jsx("td", { "data-testid": `missing-${row.path}`, children: row.preview.text === '' ? '(empty)' : row.preview.text }), _jsx("td", { children: row.preview.binding }), _jsx("td", { children: row.preview.diagnostics.map((d) => d.code).join(', ') })] }, row.path))) }) })] }));
}
export function DataPanel() {
    const ctx = useDesigner();
    const { data, messages } = ctx;
    const formatted = useMemo(() => JSON.stringify(data.sample, null, 2), [data.sample]);
    const [draft, setDraft] = useState(formatted);
    const [problem, setProblem] = useState(undefined);
    useEffect(() => {
        setDraft(formatted);
        setProblem(undefined);
    }, [formatted]);
    const apply = () => {
        let parsed;
        try {
            parsed = JSON.parse(draft);
        }
        catch {
            setProblem(messages.invalidJson);
            return;
        }
        const checked = createDataContext({ sampleData: parsed, limits: ctx.editor.limits });
        const error = checked.diagnostics.find((entry) => entry.severity === 'error');
        if (error !== undefined) {
            setProblem(`${messages.sampleInvalid}: ${error.message}`);
            return;
        }
        setProblem(undefined);
        ctx.setSampleData(parsed);
        ctx.announce(messages.applied);
    };
    const load = (file) => {
        if (file === undefined)
            return;
        if (file.size > MAX_FILE_BYTES) {
            setProblem(`${messages.sampleInvalid}: the file is larger than ${String(MAX_FILE_BYTES)} bytes`);
            return;
        }
        void file.text().then((text) => {
            setDraft(text);
            setProblem(undefined);
        });
    };
    const paths = useMemo(() => data.schema === undefined
        ? []
        : listBindingPaths(data.schema, { maxPaths: MAX_LISTED_PATHS }), [data.schema]);
    const sourceLabel = data.schemaSource === 'supplied'
        ? messages.schemaSupplied
        : data.schemaSource === 'inferred'
            ? messages.schemaInferred
            : messages.schemaNone;
    return (_jsxs("section", { className: "dsd-panel dsd-fill", "aria-label": messages.data, children: [_jsxs(Group, { title: messages.sampleData, defaultOpen: true, children: [_jsx("textarea", { className: "dsd-json", spellCheck: false, dir: "ltr", value: draft, readOnly: ctx.readOnly, "aria-label": messages.sampleData, onChange: (event) => {
                            setDraft(event.target.value);
                        } }), _jsxs("div", { className: "dsd-btnrow", children: [_jsx("button", { type: "button", className: "dsd-btn dsd-primary", disabled: ctx.readOnly || draft === formatted, onClick: apply, children: messages.apply }), _jsxs("label", { className: "dsd-btn", children: [messages.loadFile, _jsx("input", { type: "file", accept: "application/json,.json", hidden: true, disabled: ctx.readOnly, onChange: (event) => {
                                            load(event.target.files?.[0]);
                                        } })] })] }), problem === undefined ? null : (_jsx("p", { className: "dsd-error", role: "alert", children: problem })), data.diagnostics.length > 0 ? (_jsx("p", { className: "dsd-error", role: "alert", children: data.diagnostics.map((entry) => entry.message).join('; ') })) : null] }), _jsxs(Group, { title: messages.bindingPaths, defaultOpen: false, children: [_jsx("p", { "data-testid": "schema-source", children: sourceLabel }), _jsx("ul", { className: "dsd-paths", "aria-label": messages.bindingPaths, children: paths.map((entry) => (_jsxs("li", { children: [_jsx("code", { children: entry.path }), _jsx("span", { className: "dsd-muted", children: entry.type })] }, entry.path))) })] }), _jsx(Group, { title: messages.missingData, defaultOpen: false, children: _jsx(MissingDataPreview, {}) })] }));
}
