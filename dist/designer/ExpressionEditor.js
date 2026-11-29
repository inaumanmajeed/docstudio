import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { isFunctionName } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { ofScope, unknownPathIn, pathChoices } from './data-context.js';
import { FUNCTION_DESCRIPTORS, FUNCTION_GROUPS, OF_FUNCTIONS, arityOf, functionsIn, } from './descriptors.js';
import { addArg, defaultCall, exprAt, isExpr, kindOf, removeArg, replaceAt, setFallback, setFunction, setLiteral, setOf, setPath, unwrapCall, wrapInCall, } from './expression-edit.js';
import { previewEnvironment, previewExpression, summarize, } from './expression-preview.js';
import { FormatPanel } from './FormatPanel.js';
import { PathPicker } from './PathPicker.js';
import { SwitchRow } from './ui/primitives.js';
import { Select } from './ui/Select.js';
function literalTypeOf(value) {
    if (typeof value === 'number')
        return 'number';
    if (typeof value === 'boolean')
        return 'boolean';
    if (value === null)
        return 'empty';
    return 'text';
}
function convertLiteral(value, to) {
    switch (to) {
        case 'text':
            if (typeof value === 'string')
                return value;
            return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
        case 'number': {
            if (typeof value === 'number')
                return value;
            const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
            return Number.isFinite(parsed) ? parsed : 0;
        }
        case 'boolean':
            return typeof value === 'boolean' ? value : true;
        case 'empty':
            return null;
    }
}
function FunctionSelect(props) {
    return (_jsx(Select, { label: props.label, value: props.value, disabled: props.disabled, ...(props.placeholder === undefined ? {} : { placeholder: props.placeholder }), options: FUNCTION_GROUPS.flatMap((group) => functionsIn(group).map((name) => ({
            value: name,
            label: FUNCTION_DESCRIPTORS[name].label,
            group: props.t.groups[group] ?? group,
        }))), onChange: (next) => {
            if (next !== '')
                props.onPick(next);
        } }));
}
function NumberInput(props) {
    const [draft, setDraft] = useState(String(props.value));
    const [error, setError] = useState(false);
    useEffect(() => {
        setDraft(String(props.value));
        setError(false);
    }, [props.value]);
    return (_jsxs(_Fragment, { children: [_jsx("input", { type: "text", inputMode: "decimal", "aria-label": props.label, "aria-invalid": error, value: draft, disabled: props.disabled, dir: "ltr", onChange: (event) => {
                    setDraft(event.target.value);
                    const parsed = event.target.value.trim() === '' ? Number.NaN : Number(event.target.value);
                    if (Number.isFinite(parsed)) {
                        setError(false);
                        props.onCommit(parsed);
                    }
                    else {
                        setError(true);
                    }
                } }), error ? (_jsx("span", { className: "dsd-error", role: "alert", children: props.invalid })) : null] }));
}
function ExprNode(props) {
    const { root, at, label, scope, purpose, disabled, t, apply } = props;
    const expr = exprAt(root, at);
    const kind = kindOf(expr);
    const changeKind = (next) => {
        if (next === kind)
            return;
        if (next === 'literal')
            apply(replaceAt(root, at, ''));
        else if (next === 'path') {
            apply(replaceAt(root, at, { path: pathChoices(scope)[0]?.path ?? 'value' }));
        }
        else {
            apply(replaceAt(root, at, defaultCall(purpose === 'condition' && at.length === 0 ? 'eq' : 'concat')));
        }
    };
    return (_jsxs("div", { className: "dsd-expr-node", children: [_jsx(Select, { label: `${label}: ${t.kind}`, value: kind, disabled: disabled, options: [
                    { value: 'literal', label: t.literal },
                    { value: 'path', label: t.path },
                    { value: 'call', label: t.call },
                ], onChange: (next) => {
                    if (next === 'literal' || next === 'path' || next === 'call')
                        changeKind(next);
                } }), kind === 'literal' ? (_jsxs(_Fragment, { children: [_jsx(Select, { label: `${label}: ${t.literalType}`, value: literalTypeOf(expr), disabled: disabled, options: [
                            { value: 'text', label: t.literalText },
                            { value: 'number', label: t.literalNumber },
                            { value: 'boolean', label: t.literalBoolean },
                            { value: 'empty', label: t.literalEmpty },
                        ], onChange: (next) => {
                            if (next === 'text' || next === 'number' || next === 'boolean' || next === 'empty') {
                                apply(setLiteral(root, at, convertLiteral(expr, next)));
                            }
                        } }), typeof expr === 'string' ? (_jsx("input", { type: "text", "aria-label": `${label}: ${t.literalText}`, value: expr, disabled: disabled, onChange: (event) => {
                            apply(setLiteral(root, at, event.target.value));
                        } })) : null, typeof expr === 'number' ? (_jsx(NumberInput, { label: `${label}: ${t.literalNumber}`, value: expr, disabled: disabled, invalid: t.invalidNumber, onCommit: (value) => {
                            apply(setLiteral(root, at, value));
                        } })) : null, typeof expr === 'boolean' ? (_jsx(Select, { label: `${label}: ${t.literalBoolean}`, value: expr ? 'yes' : 'no', disabled: disabled, options: [
                            { value: 'yes', label: t.yes },
                            { value: 'no', label: t.no },
                        ], onChange: (next) => {
                            apply(setLiteral(root, at, next === 'yes'));
                        } })) : null] })) : null, kind === 'path' && typeof expr === 'object' && expr !== null && 'path' in expr ? (_jsxs(_Fragment, { children: [_jsx(PathPicker, { label: `${label}: ${t.path}`, value: expr.path, scope: scope, disabled: disabled, onCommit: (path) => {
                            apply(setPath(root, at, path));
                        } }), unknownPathIn(expr, scope) ? (_jsx("span", { className: "dsd-warn", role: "status", children: t.unknownPath })) : null, _jsx(SwitchRow, { label: t.fallback, ariaLabel: `${label}: ${t.fallback}`, checked: expr.fallback !== undefined, disabled: disabled, onChange: (checked) => {
                            apply(setFallback(root, at, checked ? '' : undefined));
                        } }), expr.fallback !== undefined ? (_jsx("div", { className: "dsd-expr-children", children: _jsx(ExprNode, { ...props, at: [...at, 'fallback'], label: `${label} ${t.fallbackValue}` }) })) : null] })) : null, kind === 'call' && typeof expr === 'object' && expr !== null && 'fn' in expr ? (_jsxs(_Fragment, { children: [_jsx(FunctionSelect, { label: `${label}: ${t.function}`, value: expr.fn, t: t, disabled: disabled, onPick: (name) => {
                            apply(setFunction(root, at, name));
                        } }), _jsx("small", { children: isFunctionName(expr.fn) ? FUNCTION_DESCRIPTORS[expr.fn].help : '' }), _jsxs("div", { className: "dsd-expr-children", children: [expr.args.map((_, index) => (_jsxs("div", { className: "dsd-expr-arg", children: [_jsx("span", { children: `${t.argument} ${String(index + 1)}` }), _jsx(ExprNode, { ...props, at: [...at, index], label: `${label} ${t.argument} ${String(index + 1)}` }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${label}: ${t.removeArgument} ${String(index + 1)}`, disabled: disabled || expr.args.length <= arityOf(expr.fn).min, onClick: () => {
                                            apply(removeArg(root, at, index));
                                        }, children: t.removeArgument })] }, index))), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${label}: ${t.addArgument}`, disabled: disabled || expr.args.length >= arityOf(expr.fn).max, onClick: () => {
                                    apply(addArg(root, at));
                                }, children: t.addArgument }), OF_FUNCTIONS.has(expr.fn) ? (_jsxs(_Fragment, { children: [_jsx(SwitchRow, { label: t.perItem, ariaLabel: `${label}: ${t.perItem}`, checked: expr.of !== undefined, disabled: disabled, onChange: (checked) => {
                                            apply(setOf(root, at, checked ? { path: 'value' } : undefined));
                                        } }), expr.of !== undefined ? (_jsx(ExprNode, { ...props, at: [...at, 'of'], label: `${label} ${t.perItem}`, scope: ofScope(scope, expr.args[0] ?? null) })) : null] })) : null] }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${label}: ${t.unwrap}`, disabled: disabled, onClick: () => {
                            apply(unwrapCall(root, at));
                        }, children: t.unwrap })] })) : null, _jsx(FunctionSelect, { label: `${label}: ${t.wrap}`, value: "", t: t, disabled: disabled, placeholder: t.wrap, onPick: (name) => {
                    apply(wrapInCall(root, at, name));
                } })] }));
}
function ExpressionPreview(props) {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const environment = previewEnvironment(state.document, ctx.formatters);
    const result = previewExpression(props.expr, props.scope.data, {
        purpose: props.purpose,
        policy: environment.policy,
        formatters: environment.formatters,
        limits: ctx.editor.limits,
    });
    return (_jsxs("div", { className: "dsd-preview", role: "group", "aria-label": props.t.preview, children: [_jsxs("div", { children: [props.t.preview, ":", ' ', _jsx("output", { "data-testid": "expr-preview-text", dir: "auto", children: result.state === 'unavailable' ? result.binding : result.text })] }), _jsxs("div", { children: [props.t.previewValue, ":", ' ', _jsx("code", { "data-testid": "expr-preview-value", children: summarize(result.value) })] }), _jsxs("div", { children: [props.t.previewType, ": ", _jsx("span", { "data-testid": "expr-preview-type", children: result.valueType })] }), _jsxs("div", { children: [props.t.previewBinding, ": ", _jsx("span", { "data-testid": "expr-preview-binding", children: result.binding })] }), result.diagnostics.length > 0 ? (_jsx("div", { "data-testid": "expr-preview-diagnostics", children: result.diagnostics.map((d) => d.code).join(', ') })) : null] }));
}
export function ExpressionEditor(props) {
    const ctx = useDesigner();
    const t = ctx.messages.expression;
    const [error, setError] = useState(undefined);
    const [json, setJson] = useState(undefined);
    const text = JSON.stringify(props.value);
    useEffect(() => {
        setJson((open) => (open === undefined ? undefined : JSON.stringify(props.value, null, 2)));
        setError(undefined);
    }, [text, props.value]);
    const apply = (result) => {
        if (result.ok) {
            setError(undefined);
            props.onChange(result.value);
        }
        else {
            setError(`${ctx.messages.refused}: ${result.reason}`);
        }
    };
    const applyJson = () => {
        let parsed;
        try {
            parsed = JSON.parse(json ?? '');
        }
        catch {
            setError(`${ctx.messages.refused}: ${t.invalidJson}`);
            return;
        }
        if (!isExpr(parsed)) {
            setError(`${ctx.messages.refused}: ${t.invalidJson}`);
            return;
        }
        apply(replaceAt(props.value, [], parsed));
    };
    return (_jsxs("div", { className: "dsd-expr", role: "group", "aria-label": props.label, children: [_jsx(ExprNode, { root: props.value, at: [], label: props.label, scope: props.scope, purpose: props.purpose, disabled: props.disabled, t: t, apply: apply }), error === undefined ? null : (_jsx("p", { className: "dsd-error", role: "alert", children: error })), _jsx(FormatPanel, { label: props.label, value: props.value, disabled: props.disabled, onResult: (result) => {
                    apply(result.ok ? replaceAt(props.value, [], result.value) : result);
                } }), _jsx(ExpressionPreview, { expr: props.value, scope: props.scope, purpose: props.purpose, t: t }), _jsx("button", { type: "button", className: "dsd-btn", "aria-expanded": json !== undefined, onClick: () => {
                    setJson(json === undefined ? JSON.stringify(props.value, null, 2) : undefined);
                }, children: json === undefined ? t.editJson : t.hideJson }), json === undefined ? null : (_jsxs("div", { children: [_jsx("textarea", { className: "dsd-json", spellCheck: false, dir: "ltr", "aria-label": `${props.label}: JSON`, value: json, disabled: props.disabled, onChange: (event) => {
                            setJson(event.target.value);
                        } }), _jsx("button", { type: "button", className: "dsd-btn", disabled: props.disabled, onClick: applyJson, children: t.applyJson })] }))] }));
}
