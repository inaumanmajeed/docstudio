import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useDraggable } from '@dnd-kit/core';
import { useDesigner, useEditorState } from './context.js';
import { insertTarget } from './insert-target.js';
import { typeLabel } from './messages.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Group } from './ui/primitives.js';
function ToolItem(props) {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const { attributes, listeners, setNodeRef } = useDraggable({
        id: `tool:${props.type}`,
        data: { kind: 'tool', type: props.type },
        disabled: ctx.readOnly,
    });
    const label = typeLabel(ctx.messages, props.type);
    const insert = () => {
        const where = ctx.targetRegion !== undefined && state.selection.length === 0
            ? { container: { kind: ctx.targetRegion }, index: undefined }
            : insertTarget(state.index, state.selection[0]);
        const result = ctx.editor.execute({
            kind: 'insertType',
            container: where.container,
            ...(where.index === undefined ? {} : { index: where.index }),
            type: props.type,
        });
        if (result.ok)
            ctx.closeDrawers();
        ctx.announce(result.ok
            ? `${ctx.messages.inserted}: ${label}`
            : `${ctx.messages.refused}: ${result.reason}`);
    };
    return (_jsxs("button", { type: "button", ref: setNodeRef, className: "dsd-btn dsd-tool", disabled: ctx.readOnly, onClick: insert, "data-tool": props.type, ...attributes, ...listeners, children: [_jsx(Icon, { name: typeIcon(props.type), size: 16 }), _jsx("span", { children: label })] }));
}
const CONTENT = new Set(['text', 'image', 'divider', 'shape', 'pageNumber', 'qr', 'barcode']);
const LAYOUT = new Set(['stack', 'row', 'grid', 'fixed', 'section']);
const DATA = new Set(['table', 'repeater']);
export function Toolbox() {
    const ctx = useDesigner();
    const ui = ctx.messages.ui;
    const types = ctx.registry
        .types()
        .filter((type) => Object.hasOwn(ctx.factories, type))
        .sort();
    const categories = [
        { label: ui.groupContent, items: types.filter((type) => CONTENT.has(type)) },
        { label: ui.groupLayout, items: types.filter((type) => LAYOUT.has(type)) },
        { label: ui.categoryData, items: types.filter((type) => DATA.has(type)) },
        {
            label: ui.categoryOther,
            items: types.filter((type) => !CONTENT.has(type) && !LAYOUT.has(type) && !DATA.has(type)),
        },
    ].filter((category) => category.items.length > 0);
    return (_jsxs("section", { className: "dsd-panel dsd-toolbox", "aria-label": ctx.messages.toolbox, children: [_jsx("h2", { children: ctx.messages.toolbox }), categories.map((category) => (_jsx(Group, { title: category.label, children: _jsx("div", { className: "dsd-tools", children: category.items.map((type) => (_jsx(ToolItem, { type: type }, type))) }) }, category.label)))] }));
}
