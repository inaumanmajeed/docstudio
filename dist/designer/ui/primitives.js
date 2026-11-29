import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useState } from 'react';
import { Icon } from './icons.js';
export function IconButton(props) {
    return (_jsx("button", { type: "button", className: "dsd-ibtn", "aria-label": props.label, title: props.tip ?? props.label, "data-tone": props.tone, "aria-pressed": props.pressed, disabled: props.disabled, onClick: props.onClick, children: _jsx(Icon, { name: props.icon }) }));
}
export function Segmented(props) {
    return (_jsx("div", { className: "dsd-seg", role: "radiogroup", "aria-label": props.label, "data-icons": props.iconOnly === true ? 'true' : undefined, children: props.options.map((option) => (_jsxs("button", { type: "button", role: "radio", "aria-checked": props.none !== true && props.value === option.value, className: "dsd-seg-item", disabled: props.disabled, title: option.tip ?? option.label, onClick: () => {
                props.onChange(option.value);
            }, children: [option.icon === undefined ? null : _jsx(Icon, { name: option.icon, size: 14 }), _jsx("span", { children: option.label })] }, option.value))) }));
}
export function Group(props) {
    const [inner, setInner] = useState(props.defaultOpen ?? true);
    const open = props.open ?? inner;
    const id = useId();
    return (_jsxs("div", { className: "dsd-group", "data-open": open, role: "group", "aria-label": props.title, children: [_jsxs("button", { type: "button", className: "dsd-group-head", "aria-expanded": open, "aria-controls": id, onClick: () => {
                    if (props.onToggle === undefined)
                        setInner((value) => !value);
                    else
                        props.onToggle();
                }, children: [_jsx(Icon, { name: open ? 'chevronDown' : 'chevronRight', size: 14 }), _jsx("span", { children: props.title })] }), _jsx("div", { id: id, className: "dsd-group-body", hidden: !open, children: props.children })] }));
}
export function EmptyState(props) {
    return (_jsxs("div", { className: "dsd-empty", children: [_jsx(Icon, { name: props.icon, size: 22 }), _jsx("strong", { children: props.title }), props.hint === undefined ? null : _jsx("span", { children: props.hint })] }));
}
export function SwitchRow(props) {
    const id = useId();
    return (_jsxs("div", { className: "dsd-field", "data-inline": "true", children: [_jsx("label", { htmlFor: id, children: props.label }), _jsx("input", { id: id, className: "dsd-switch", type: "checkbox", role: "switch", "aria-label": props.ariaLabel ?? props.label, checked: props.checked, disabled: props.disabled, onChange: (event) => {
                    props.onChange(event.target.checked);
                } })] }));
}
export function ToggleButton(props) {
    return (_jsx("button", { type: "button", className: "dsd-btn dsd-toggle", "aria-label": props.label, title: props.label, "aria-pressed": props.pressed, "data-style": props.style, disabled: props.disabled, onClick: props.onClick, children: props.children }));
}
