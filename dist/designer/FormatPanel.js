import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useDesigner } from './context.js';
import { BUILTIN_FORMATTER_DESCRIPTORS, describeFormatter, } from './descriptors.js';
import { applyFormat, changeFormatter, parseFormatCall, removeFormat, setFormatOption, } from './formatting.js';
import { Select } from './ui/Select.js';
function OptionInput(props) {
    const shown = typeof props.value === 'string' || typeof props.value === 'number' ? String(props.value) : '';
    const [draft, setDraft] = useState(shown);
    useEffect(() => {
        setDraft(shown);
    }, [shown]);
    if (props.option.kind === 'select') {
        return (_jsx(Select, { label: props.label, value: shown === ''
                ? props.option.fallback === undefined
                    ? ''
                    : String(props.option.fallback)
                : shown, disabled: props.disabled, options: (props.option.options ?? []).map((entry) => ({ value: entry, label: entry })), onChange: (next) => {
                props.onCommit(next);
            } }));
    }
    return (_jsx("input", { type: "text", "aria-label": props.label, "aria-invalid": props.problem !== undefined, inputMode: props.option.kind === 'integer' ? 'numeric' : 'text', dir: "ltr", value: draft, disabled: props.disabled, onChange: (event) => {
            const text = event.target.value;
            setDraft(text);
            if (text === '') {
                props.onCommit(undefined);
            }
            else if (props.option.kind === 'integer') {
                props.onCommit(Number(text));
            }
            else {
                props.onCommit(text);
            }
        } }));
}
export function FormatPanel(props) {
    const ctx = useDesigner();
    const t = ctx.messages.expression;
    const descriptors = [
        ...BUILTIN_FORMATTER_DESCRIPTORS,
        ...ctx.formatterDescriptors,
    ];
    const call = parseFormatCall(props.value);
    const [problem, setProblem] = useState(undefined);
    const report = (result) => {
        setProblem(result.ok ? undefined : result.reason);
        props.onResult(result);
    };
    if (call === undefined) {
        return (_jsx("div", { className: "dsd-format", children: _jsx(Select, { label: `${props.label}: ${t.formatAs}`, value: "", placeholder: t.formatAs, disabled: props.disabled, options: descriptors.map((entry) => ({ value: entry.name, label: entry.label })), onChange: (next) => {
                    const chosen = descriptors.find((entry) => entry.name === next);
                    if (chosen !== undefined)
                        report(applyFormat(props.value, chosen));
                } }) }));
    }
    const descriptor = describeFormatter(call.name, ctx.formatterDescriptors);
    return (_jsxs("div", { className: "dsd-format", role: "group", "aria-label": `${props.label}: ${t.formatter}`, children: [_jsx(Select, { label: `${props.label}: ${t.formatter}`, value: call.name, disabled: props.disabled, options: [
                    ...(descriptor === undefined ? [{ value: call.name, label: call.name }] : []),
                    ...descriptors.map((entry) => ({ value: entry.name, label: entry.label })),
                ], onChange: (next) => {
                    const chosen = descriptors.find((entry) => entry.name === next);
                    if (chosen !== undefined)
                        report(changeFormatter(call, chosen));
                } }), descriptor === undefined ? (_jsx("small", { children: t.noDescriptor })) : (descriptor.options.map((option, position) => (_jsxs("label", { children: [option.label, _jsx(OptionInput, { label: `${props.label}: ${option.label}`, option: option, value: call.options[position], disabled: props.disabled, problem: problem, onCommit: (value) => {
                            report(setFormatOption(call, descriptor, option.key, value));
                        } })] }, option.key)))), _jsx("button", { type: "button", className: "dsd-btn", disabled: props.disabled, "aria-label": `${props.label}: ${t.removeFormat}`, onClick: () => {
                    props.onResult({ ok: true, value: removeFormat(call) });
                }, children: t.removeFormat })] }));
}
