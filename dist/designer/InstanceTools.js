import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { isJsonValue, parseComponentRef } from '../core/index.js';
import { propNames } from './component-info.js';
import { useDesigner } from './context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { isJsonObject } from './model.js';
import { Select } from './ui/Select.js';
const PROP_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
export function validPropName(name) {
    return PROP_NAME.test(name) && !BLOCKED.has(name);
}
export function InstanceTools(props) {
    const ctx = useDesigner();
    const t = ctx.messages.library;
    const [custom, setCustom] = useState('');
    const [problem, setProblem] = useState(undefined);
    const ref = typeof props.entry.node['ref'] === 'string' ? props.entry.node['ref'] : '';
    const parsed = parseComponentRef(ref);
    const record = ctx.library === undefined || parsed.version === undefined
        ? undefined
        : ctx.library.get(parsed.name, parsed.version);
    const current = isJsonObject(props.entry.node['props'])
        ? props.entry.node['props']
        : {};
    const used = record === undefined ? [] : propNames(record.template);
    const suggestions = used.filter((name) => !Object.hasOwn(current, name));
    const commit = (next, coalesce) => {
        const result = ctx.editor.execute({ kind: 'set', target: { kind: 'node', id: props.entry.id }, path: ['props'], value: next }, coalesce === undefined ? {} : { coalesceKey: coalesce });
        if (!result.ok)
            ctx.announce(`${ctx.messages.refused}: ${result.reason}`);
    };
    const add = (name) => {
        if (!validPropName(name)) {
            setProblem(`${ctx.messages.refused}: ${t.propName}`);
            return;
        }
        if (Object.hasOwn(current, name)) {
            setProblem(`${ctx.messages.refused}: ${name}`);
            return;
        }
        setProblem(undefined);
        setCustom('');
        commit({ ...current, [name]: '' });
    };
    return (_jsxs("div", { className: "dsd-instance", role: "group", "aria-label": t.instance, "data-testid": "instance-tools", children: [_jsx("h3", { children: t.instance }), _jsx("p", { "data-testid": "instance-ref", children: `${t.pinned} ${ref}` }), record === undefined ? null : _jsx("p", { className: "dsd-muted", children: record.notes }), _jsx("h3", { children: t.props }), Object.keys(current).length === 0 && used.length === 0 ? _jsx("p", { children: t.noProps }) : null, Object.keys(current).map((key) => {
                const value = current[key];
                return (_jsxs("div", { className: "dsd-prop", "data-prop": key, children: [_jsx("span", { children: key }), _jsx(ExpressionEditor, { label: `${t.props} ${key}`, value: isExpr(value) ? value : null, scope: props.scope, purpose: "text", disabled: ctx.readOnly, onChange: (next) => {
                                if (isJsonValue(next))
                                    commit({ ...current, [key]: next }, `${props.entry.id}:prop:${key}`);
                            } }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.removeProp} ${key}`, disabled: ctx.readOnly, onClick: () => {
                                const next = {};
                                for (const [name, entry] of Object.entries(current))
                                    if (name !== key)
                                        next[name] = entry;
                                commit(next);
                            }, children: t.removeProp })] }, key));
            }), suggestions.length > 0 ? (_jsx(Select, { label: `${t.addProp}: ${t.used}`, value: "", placeholder: t.used, disabled: ctx.readOnly, options: suggestions.map((name) => ({ value: name, label: name })), onChange: (next) => {
                    if (next !== '')
                        add(next);
                } })) : null, _jsxs("label", { children: [t.propName, _jsx("input", { type: "text", "aria-label": t.propName, dir: "ltr", value: custom, disabled: ctx.readOnly, onChange: (event) => {
                            setCustom(event.target.value);
                        } })] }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly || custom === '', onClick: () => {
                    add(custom);
                }, children: t.addProp }), problem === undefined ? null : (_jsx("p", { className: "dsd-error", role: "alert", children: problem }))] }));
}
