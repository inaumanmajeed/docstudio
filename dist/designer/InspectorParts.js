import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { isJsonObject } from './model.js';
import { Group } from './ui/primitives.js';
export function valueAt(root, path) {
    let current = root;
    for (const key of path) {
        if (!isJsonObject(current) || !Object.hasOwn(current, key))
            return undefined;
        current = current[key];
    }
    return current;
}
const CLOSED_BY_DEFAULT = ['border', 'spacing', 'advanced'];
export function Section(props) {
    return (_jsx(Group, { title: props.title, open: props.open(props.id), onToggle: () => {
            props.toggle(props.id);
        }, children: props.children }));
}
export function useSections() {
    const [closed, setClosed] = useState(new Set(CLOSED_BY_DEFAULT));
    return {
        open: (key) => !closed.has(key),
        toggle: (key) => {
            setClosed((previous) => {
                const next = new Set(previous);
                if (next.has(key))
                    next.delete(key);
                else
                    next.add(key);
                return next;
            });
        },
    };
}
export function Header(props) {
    return (_jsxs("header", { className: "dsd-insp-head", children: [_jsx("span", { className: "dsd-insp-icon", children: props.icon }), _jsxs("div", { className: "dsd-insp-title", children: [_jsx("h2", { children: props.title }), _jsxs("div", { className: "dsd-insp-sub", children: [props.subtitle === undefined ? null : (_jsx("code", { title: props.subtitle, children: props.subtitle })), props.chip === undefined ? null : (_jsx("span", { className: "dsd-chip-tag", "data-position": props.chip.position, children: props.chip.text }))] })] }), props.children === undefined ? null : (_jsx("div", { className: "dsd-insp-actions", children: props.children }))] }));
}
