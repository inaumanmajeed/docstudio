import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import { IconButton, Segmented } from './ui/primitives.js';
const SPACING_SPEC = {
    key: 'spacing',
    kind: 'number',
    min: 0,
    max: 1000,
    required: false,
};
const SIDES = ['top', 'right', 'bottom', 'left'];
const SIDE_PREFIX = {
    top: 'T',
    right: 'R',
    bottom: 'B',
    left: 'L',
};
function numbers(value) {
    if (typeof value === 'number')
        return [value];
    if (!Array.isArray(value))
        return undefined;
    const list = value.filter((entry) => typeof entry === 'number');
    return list.length === value.length && list.length > 0 ? list : undefined;
}
function expand(list) {
    const [a = 0, b = a, c = a, d = b] = list;
    if (list.length === 1)
        return [a, a, a, a];
    if (list.length === 2)
        return [a, b, a, b];
    if (list.length === 3)
        return [a, b, c, b];
    return [a, b, c, d];
}
export function SpacingControl(props) {
    const ctx = useDesigner();
    const m = ctx.messages.insp;
    const list = numbers(props.value);
    const quad = list === undefined ? undefined : expand(list);
    const uneven = quad !== undefined && new Set(quad).size > 1;
    const [forced, setForced] = useState(false);
    const sides = forced || uneven;
    return (_jsxs("div", { className: "dsd-spacing", role: "group", "aria-label": props.label, children: [_jsxs("div", { className: "dsd-spacing-head", children: [_jsx("span", { className: "dsd-field-label", children: props.label }), _jsx(IconButton, { icon: "sides", label: `${props.label}: ${sides ? (m['allSides'] ?? '') : (m['sides'] ?? '')}`, pressed: sides, disabled: props.disabled || uneven, onClick: () => {
                            setForced(!forced);
                        } })] }), sides ? (_jsx("div", { className: "dsd-grid", "data-cols": "2", children: SIDES.map((side, index) => (_jsx(Field, { spec: SPACING_SPEC, label: `${props.label} ${m[side] ?? side}`, prefix: SIDE_PREFIX[side], unit: props.unit, mixed: props.mixed === true, ...(props.placeholder === undefined ? {} : { placeholder: props.placeholder }), value: quad?.[index], disabled: props.disabled, ...(props.title === undefined ? {} : { title: props.title }), onCommit: (value) => {
                        const next = [...(quad ?? [0, 0, 0, 0])];
                        next[index] = typeof value === 'number' ? value : 0;
                        props.onCommit(next);
                    } }, side))) })) : (_jsx(Field, { spec: SPACING_SPEC, label: `${props.label} ${m['all'] ?? ''}`, prefix: m['all'] ?? 'All', unit: props.unit, mixed: props.mixed === true, ...(props.placeholder === undefined ? {} : { placeholder: props.placeholder }), value: quad?.[0], disabled: props.disabled, ...(props.title === undefined ? {} : { title: props.title }), onCommit: (value) => {
                    props.onCommit(typeof value === 'number' ? value : undefined);
                } }))] }));
}
const WIDTH_SPEC = { key: 'width', kind: 'number', min: 0, max: 100, required: false };
const RADIUS_SPEC = {
    key: 'radius',
    kind: 'number',
    min: 0,
    max: 1000,
    required: false,
};
const STYLE_SPEC = {
    key: 'style',
    kind: 'select',
    options: ['solid', 'dashed', 'dotted', 'none'],
    required: false,
};
const COLOR_SPEC = { key: 'color', kind: 'color', required: false };
export function BorderControl(props) {
    const ctx = useDesigner();
    const m = ctx.messages.insp;
    const current = typeof props.value === 'object' && props.value !== null && !Array.isArray(props.value)
        ? props.value
        : {};
    const patch = (key, value) => {
        if (props.onPatch !== undefined) {
            props.onPatch(key, value);
            return;
        }
        const next = {};
        for (const [name, existing] of Object.entries(current))
            if (name !== key)
                next[name] = existing;
        if (value !== undefined)
            next[key] = value;
        props.onCommit(Object.keys(next).length === 0 ? undefined : next);
    };
    return (_jsx("div", { className: "dsd-border", children: _jsxs("div", { className: "dsd-grid", "data-cols": "2", children: [_jsx(Field, { spec: WIDTH_SPEC, label: m['borderWidth'] ?? 'Width', unit: "mm", value: current['width'], mixed: props.mixed === true, disabled: props.disabled, onCommit: (value) => {
                        patch('width', value);
                    } }), _jsx(Field, { spec: STYLE_SPEC, label: m['borderStyle'] ?? 'Style', value: current['style'], mixed: props.mixed === true, disabled: props.disabled, onCommit: (value) => {
                        patch('style', value);
                    } }), _jsx(Field, { spec: COLOR_SPEC, label: m['borderColor'] ?? 'Color', value: current['color'], mixed: props.mixed === true, disabled: props.disabled, onCommit: (value) => {
                        patch('color', value);
                    } }), _jsx(Field, { spec: RADIUS_SPEC, label: m['borderRadius'] ?? 'Radius', unit: "mm", value: current['radius'], mixed: props.mixed === true, disabled: props.disabled, onCommit: (value) => {
                        patch('radius', value);
                    } })] }) }));
}
function isAlign(value) {
    return value === 'start' || value === 'center' || value === 'end' || value === 'justify';
}
export function TextAlignControl(props) {
    const ctx = useDesigner();
    const m = ctx.messages.insp;
    const current = typeof props.value === 'string' ? props.value : '';
    return (_jsxs("div", { className: "dsd-field", "data-kind": "align", children: [_jsx("span", { className: "dsd-field-label", children: m['textAlign'] }), _jsx(Segmented, { label: m['textAlign'] ?? 'Text alignment', value: isAlign(current) ? current : 'start', none: !isAlign(current), iconOnly: true, disabled: props.disabled, options: [
                    { value: 'start', label: m['alignStart'] ?? 'Start', icon: 'alignStart' },
                    { value: 'center', label: m['alignCenter'] ?? 'Center', icon: 'alignCenter' },
                    { value: 'end', label: m['alignEnd'] ?? 'End', icon: 'alignEnd' },
                    { value: 'justify', label: m['alignJustify'] ?? 'Justify', icon: 'alignJustify' },
                ], onChange: (next) => {
                    props.onCommit(next === current ? undefined : next);
                } })] }));
}
