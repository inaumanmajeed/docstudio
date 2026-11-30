import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { memo, useEffect, useId, useState } from 'react';
import { isJsonValue } from '../core/index.js';
import {} from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { Select } from './ui/Select.js';
import { parseFieldValue } from './schema-fields.js';
export function formatValue(value) {
    if (value === undefined)
        return '';
    if (typeof value === 'string')
        return value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    return JSON.stringify(value);
}
const HEX = /^#[0-9a-fA-F]{6}$/;
function stepFor(event) {
    if (event.shiftKey)
        return 10;
    if (event.altKey)
        return 0.1;
    return 1;
}
function roundStep(value) {
    return String(Math.round(value * 1000) / 1000);
}
function FieldBase(props) {
    const { spec, prefix } = props;
    const shown = formatValue(props.value);
    const [draft, setDraft] = useState(shown);
    const [error, setError] = useState(undefined);
    useEffect(() => {
        setDraft(shown);
        setError(undefined);
    }, [shown]);
    const id = useId();
    const numeric = spec.kind === 'number' || spec.kind === 'integer';
    const change = (input) => {
        setDraft(input);
        const parsed = parseFieldValue(spec, input);
        if (!parsed.ok) {
            setError(parsed.message);
            return;
        }
        setError(undefined);
        props.onCommit(parsed.value);
    };
    if (spec.expression === true && props.scope !== undefined) {
        return (_jsxs("div", { className: "dsd-field", "data-kind": "expression", title: props.title, children: [_jsx("span", { className: "dsd-field-label", children: props.label }), _jsx(ExpressionEditor, { label: props.label, value: isExpr(props.value) ? props.value : null, scope: props.scope, purpose: spec.key === 'source' ? 'collection' : 'text', disabled: props.disabled, onChange: (next) => {
                        if (isJsonValue(next))
                            props.onCommit(next);
                    } })] }));
    }
    const invalid = error !== undefined;
    const common = {
        id,
        disabled: props.disabled,
        'aria-invalid': invalid,
        ...(prefix === undefined ? {} : { 'aria-label': props.label }),
    };
    let control;
    if (spec.kind === 'select') {
        control = (_jsx(Select, { id: id, label: props.label, value: draft, allowEmpty: !spec.required && props.mixed !== true, ...(props.mixed === true
                ? { placeholder: 'Mixed' }
                : props.placeholder === undefined
                    ? {}
                    : { placeholder: props.placeholder }), options: (spec.options ?? []).map((option) => ({ value: option, label: option })), disabled: props.disabled, invalid: invalid, onChange: change }));
    }
    else if (numeric && spec.min === 0 && spec.max === 1) {
        const shownValue = draft === '' ? (props.placeholder ?? '1') : draft;
        control = (_jsxs("div", { className: "dsd-range", "data-invalid": invalid, children: [_jsx("input", { id: id, type: "range", min: 0, max: 1, step: 0.05, disabled: props.disabled, value: Number.parseFloat(shownValue) || 0, style: {
                        background: `linear-gradient(to right, var(--a) ${String((Number.parseFloat(shownValue) || 0) * 100)}%, var(--l) ${String((Number.parseFloat(shownValue) || 0) * 100)}%)`,
                    }, onChange: (event) => {
                        change(roundStep(Number.parseFloat(event.target.value)));
                    } }), _jsx("output", { htmlFor: id, children: shownValue })] }));
    }
    else if (spec.kind === 'boolean') {
        control = (_jsx("input", { ...common, className: "dsd-switch", type: "checkbox", role: "switch", checked: draft === 'true', onChange: (event) => {
                change(event.target.checked ? 'true' : 'false');
            } }));
    }
    else if (spec.kind === 'json') {
        control = (_jsx("textarea", { ...common, rows: 2, value: draft, onChange: (event) => {
                change(event.target.value);
            } }));
    }
    else if (spec.kind === 'color') {
        control = (_jsxs("div", { className: "dsd-color", "data-invalid": invalid, children: [_jsx("input", { type: "color", className: "dsd-swatch", "aria-label": `${props.label} picker`, "data-empty": draft === '', "data-mixed": props.mixed === true ? 'true' : undefined, value: HEX.test(draft)
                        ? draft
                        : HEX.test(props.placeholder ?? '')
                            ? (props.placeholder ?? '#000000')
                            : '#000000', disabled: props.disabled, onChange: (event) => {
                        change(event.target.value);
                    } }), _jsx("input", { ...common, type: "text", spellCheck: false, placeholder: props.mixed === true ? 'Mixed' : (props.placeholder ?? 'none'), value: draft, onChange: (event) => {
                        change(event.target.value);
                    } })] }));
    }
    else {
        const input = (_jsx("input", { ...common, type: "text", inputMode: numeric || spec.kind === 'size' ? 'decimal' : 'text', ...(props.mixed === true
                ? { placeholder: 'Mixed' }
                : props.placeholder === undefined
                    ? {}
                    : { placeholder: props.placeholder }), value: draft, onKeyDown: numeric
                ? (event) => {
                    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
                        return;
                    event.preventDefault();
                    const current = Number.parseFloat(draft);
                    const base = Number.isNaN(current) ? 0 : current;
                    const next = base + (event.key === 'ArrowUp' ? 1 : -1) * stepFor(event);
                    const bounded = Math.max(spec.min ?? -Infinity, Math.min(spec.max ?? Infinity, next));
                    change(roundStep(bounded));
                }
                : undefined, onChange: (event) => {
                change(event.target.value);
            } }));
        control =
            props.unit === undefined ? (input) : (_jsxs("div", { className: "dsd-unit", "data-invalid": invalid, children: [input, _jsx("span", { "aria-hidden": "true", children: props.unit })] }));
    }
    const message = error === undefined ? null : (_jsx("span", { className: "dsd-error", role: "alert", children: error }));
    const hint = props.hint === undefined || invalid ? null : (_jsx("span", { className: "dsd-hint-text", children: props.hint }));
    if (prefix !== undefined) {
        return (_jsxs("div", { className: "dsd-field", "data-kind": "mini", title: props.title ?? props.label, children: [_jsxs("div", { className: "dsd-mini", "data-invalid": invalid, children: [_jsx("label", { htmlFor: id, "aria-hidden": "true", children: prefix }), control] }), message] }));
    }
    return (_jsxs("div", { className: "dsd-field", "data-kind": spec.kind, "data-inline": spec.kind === 'boolean' ? 'true' : undefined, title: props.title, children: [_jsx("label", { htmlFor: id, children: props.label }), control, hint, message] }));
}
export const Field = memo(FieldBase);
