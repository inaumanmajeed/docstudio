import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import { setStyleProperty } from './list-edit.js';
import { styleFields } from './schema-fields.js';
import { StyleProps } from './StyleProps.js';
import { ToggleButton } from './ui/primitives.js';
const ALIGN_SPEC = {
    key: 'textAlign',
    kind: 'select',
    required: false,
    options: ['start', 'center', 'end'],
};
export function QuickStyle(props) {
    const ctx = useDesigner();
    const t = ctx.messages.table;
    const fields = styleFields();
    const spec = (key, fallback) => fields.find((field) => field.key === key) ?? fallback;
    const set = (key, value, coalesce) => {
        props.onChange(setStyleProperty(props.style, key, value), coalesce);
    };
    const field = (key, label, fallback) => (_jsx(Field, { spec: spec(key, fallback), label: label, value: props.style[key], disabled: ctx.readOnly, onCommit: (value) => {
            set(key, value, `${props.prefix}:${key}`);
        } }));
    return (_jsxs("div", { className: "dsd-quick", role: "group", "aria-label": props.label, children: [_jsxs("div", { className: "dsd-quick-toggles", children: [_jsx(ToggleButton, { label: t.bold, style: "bold", pressed: props.style['fontWeight'] === 'bold', disabled: ctx.readOnly, onClick: () => {
                            set('fontWeight', props.style['fontWeight'] === 'bold' ? undefined : 'bold');
                        }, children: "B" }), _jsx(ToggleButton, { label: t.italic, style: "italic", pressed: props.style['fontStyle'] === 'italic', disabled: ctx.readOnly, onClick: () => {
                            set('fontStyle', props.style['fontStyle'] === 'italic' ? undefined : 'italic');
                        }, children: "I" })] }), _jsxs("div", { className: "dsd-quick-grid", children: [field('color', t.textColor, { key: 'color', kind: 'color', required: false }), field('background', t.background, { key: 'background', kind: 'color', required: false }), field('fontSize', t.fontSize, { key: 'fontSize', kind: 'number', required: false }), field('textAlign', t.align, ALIGN_SPEC)] }), _jsxs("details", { className: "dsd-more", children: [_jsx("summary", { children: t.allStyleProperties }), _jsx(StyleProps, { style: props.style, label: props.label, ordinal: "", coalescePrefix: `${props.prefix}:all`, onChange: props.onChange })] }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly || Object.keys(props.style).length === 0, onClick: () => {
                    props.onChange({});
                }, children: t.clearFormat })] }));
}
