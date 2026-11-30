import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { useId, useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { declaredSlots } from './component-info.js';
import { scopeFor } from './data-context.js';
import { isExpr } from './expression-edit.js';
import { previewExpression } from './expression-preview.js';
import { isJsonObject } from './model.js';
import { typeLabel } from './messages.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Group } from './ui/primitives.js';
function layerList(list, depth, slotsOf = () => []) {
    if (!Array.isArray(list) || depth > 64)
        return [];
    const result = [];
    for (const node of list) {
        if (!isJsonObject(node) || typeof node['id'] !== 'string' || typeof node['type'] !== 'string')
            continue;
        const id = node['id'];
        const slots = node['slots'];
        const slotRegions = [];
        if (node['type'] === 'component') {
            const present = isJsonObject(slots) ? Object.keys(slots) : [];
            for (const name of [...new Set([...slotsOf(node['ref']), ...present])].sort()) {
                slotRegions.push({
                    id: `${id}::slot:${name}`,
                    type: 'slotRegion',
                    name,
                    region: { owner: id, kind: 'slot', name },
                    children: isJsonObject(slots) ? layerList(slots[name], depth + 1, slotsOf) : [],
                });
            }
        }
        const emptyRegion = node['type'] === 'repeater'
            ? [
                {
                    id: `${id}::empty`,
                    type: 'emptyState',
                    name: undefined,
                    region: { owner: id, kind: 'empty' },
                    children: layerList(node['empty'], depth + 1, slotsOf),
                },
            ]
            : layerList(node['empty'], depth + 1, slotsOf);
        result.push({
            id,
            type: node['type'],
            name: typeof node['name'] === 'string' ? node['name'] : undefined,
            children: [
                ...layerList(node['children'], depth + 1, slotsOf),
                ...emptyRegion,
                ...slotRegions,
            ],
        });
    }
    return result;
}
export function layerGroups(document, slotsOf = () => []) {
    if (!isJsonObject(document))
        return [];
    const page = document['page'];
    const region = (key) => isJsonObject(page) && isJsonObject(page[key])
        ? layerList(page[key]['children'], 0, slotsOf)
        : [];
    return [
        { key: 'header', nodes: region('header') },
        { key: 'body', nodes: layerList(document['body'], 0, slotsOf) },
        { key: 'footer', nodes: region('footer') },
    ];
}
export function dropZone(rectTop, rectHeight, pointerY, canContain) {
    const ratio = (pointerY - rectTop) / Math.max(rectHeight, 1);
    if (canContain && ratio > 0.25 && ratio < 0.75)
        return 'inside';
    return ratio < 0.5 ? 'before' : 'after';
}
const CONTAINER_TYPES = new Set(['stack', 'row', 'grid', 'section', 'fixed', 'repeater']);
export function canContain(type) {
    return CONTAINER_TYPES.has(type);
}
function problemCount(pointers, entry) {
    return pointers.filter((pointer) => pointer === entry.pointer || pointer.startsWith(`${entry.pointer}/`)).length;
}
function LayerRow(props) {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const { node } = props;
    const entry = state.index.entries.get(node.id);
    const region = node.region;
    const draggable = useDraggable({
        id: `layer:${node.id}`,
        data: { kind: 'node', id: node.id },
        disabled: ctx.readOnly || region !== undefined,
    });
    const droppable = useDroppable({
        id: `row:${node.id}`,
        data: region === undefined
            ? { kind: 'row', id: node.id }
            : {
                kind: 'region',
                owner: region.owner,
                ...(region.kind === 'slot' ? { slot: region.name } : { list: 'empty' }),
                layerId: node.id,
            },
    });
    const selected = state.selection.includes(node.id);
    const when = entry?.node['when'];
    const hiddenByCondition = when !== undefined &&
        isExpr(when) &&
        (() => {
            const scope = scopeFor(ctx.data, state.index, node.id);
            return (scope.data !== undefined &&
                previewExpression(when, scope.data, { purpose: 'condition' }).text === 'false');
        })();
    const zone = ctx.layerDrop?.id === node.id ? ctx.layerDrop.zone : undefined;
    const count = entry === undefined ? 0 : problemCount(props.pointers, entry);
    const label = region === undefined
        ? `${typeLabel(ctx.messages, node.type)}${node.name === undefined ? '' : `: ${node.name}`} (${node.id})`
        : region.kind === 'slot'
            ? `${ctx.messages.library.slot}: ${region.name}`
            : ctx.messages.content.emptyState;
    const move = (direction) => {
        if (entry === undefined)
            return;
        const result = ctx.editor.execute({
            kind: 'move',
            id: node.id,
            container: entry.container,
            index: direction === -1 ? entry.index - 1 : entry.index + 2,
        });
        ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
    };
    const onKeyDown = (event) => {
        if (ctx.readOnly || region !== undefined)
            return;
        if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            move(event.key === 'ArrowUp' ? -1 : 1);
            return;
        }
        if (event.altKey && event.key === 'ArrowRight') {
            event.preventDefault();
            indent();
            return;
        }
        if (event.altKey && event.key === 'ArrowLeft') {
            event.preventDefault();
            outdent();
            return;
        }
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            ctx.editor.select([node.id]);
        }
    };
    const indent = () => {
        if (entry === undefined || entry.index === 0)
            return;
        const parentList = entry.listPointer;
        let previous;
        for (const candidate of state.index.entries.values()) {
            if (candidate.listPointer === parentList && candidate.index === entry.index - 1)
                previous = candidate;
        }
        if (previous === undefined || !canContain(previous.type))
            return;
        const result = ctx.editor.execute({
            kind: 'move',
            id: node.id,
            container: { kind: 'node', id: previous.id, list: 'children' },
            index: Number.MAX_SAFE_INTEGER,
        });
        ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
    };
    const outdent = () => {
        if (entry === undefined)
            return;
        const container = entry.container;
        if (container.kind !== 'node' && container.kind !== 'slot')
            return;
        const owner = state.index.entries.get(container.id);
        if (owner === undefined)
            return;
        const result = ctx.editor.execute({
            kind: 'move',
            id: node.id,
            container: owner.container,
            index: owner.index + 1,
        });
        ctx.announce(result.ok ? ctx.messages.moved : `${ctx.messages.refused}: ${result.reason}`);
    };
    const dropClass = zone === undefined ? '' : ` dsd-drop-${zone}`;
    const hidden = props.hidden.has(node.id);
    return (_jsxs("li", { role: "treeitem", "aria-selected": selected, "aria-expanded": node.children.length > 0 ? true : undefined, children: [_jsxs("div", { ref: (element) => {
                    droppable.setNodeRef(element);
                    draggable.setNodeRef(element);
                }, className: `dsd-row${dropClass}${hidden ? ' dsd-hidden' : ''}`, "aria-selected": selected, "data-layer": node.id, "data-condition": hiddenByCondition ? 'hidden' : undefined, "data-region": region?.kind, onClick: (event) => {
                    if (region !== undefined)
                        return;
                    if (event.shiftKey || event.metaKey || event.ctrlKey) {
                        const current = ctx.editor.getState().selection;
                        ctx.editor.select(current.includes(node.id)
                            ? current.filter((item) => item !== node.id)
                            : [...current, node.id]);
                    }
                    else {
                        ctx.editor.select([node.id]);
                    }
                }, onKeyDown: onKeyDown, ...draggable.attributes, ...draggable.listeners, children: [_jsx("span", { className: "dsd-grip", "aria-hidden": "true", children: _jsx(Icon, { name: "grip", size: 14 }) }), _jsx("span", { className: "dsd-row-icon", "aria-hidden": "true", children: _jsx(Icon, { name: typeIcon(node.type === 'slotRegion' ? 'slot' : node.type), size: 14 }) }), _jsx("span", { className: "dsd-row-name", title: label, children: label }), hiddenByCondition ? (_jsxs("span", { className: "dsd-cond", title: ctx.messages.content.hiddenByCondition, children: [_jsx(Icon, { name: "eyeOff", size: 12 }), _jsx("span", { className: "dsd-sr", children: `(${ctx.messages.content.hiddenByCondition})` })] })) : null, region === undefined ? (_jsx("button", { type: "button", className: "dsd-ibtn dsd-row-act", "aria-pressed": hidden, "aria-label": `Hide ${node.id}`, onPointerDown: (event) => {
                            event.stopPropagation();
                        }, onClick: (event) => {
                            event.stopPropagation();
                            props.toggleHidden(node.id);
                        }, children: _jsx(Icon, { name: hidden ? 'eyeOff' : 'eye', size: 14 }) })) : null, count > 0 ? _jsx("span", { className: "dsd-badge", children: count }) : null] }), node.children.length > 0 ? (_jsx("ul", { role: "group", className: "dsd-tree", children: node.children.map((child) => (_jsx(LayerRow, { node: child, pointers: props.pointers, hidden: props.hidden, toggleHidden: props.toggleHidden }, child.id))) })) : null] }));
}
function RegionSection(props) {
    const ctx = useDesigner();
    const id = `region:${props.region}`;
    const droppable = useDroppable({
        id: `row:${id}`,
        data: { kind: 'region', zone: props.region, layerId: id },
    });
    const [open, setOpen] = useState(props.region === 'body');
    const bodyId = useId();
    const active = ctx.targetRegion === props.region;
    const over = ctx.layerDrop?.id === id;
    return (_jsxs("div", { className: "dsd-group dsd-region-group", "data-open": open, children: [_jsxs("button", { type: "button", ref: droppable.setNodeRef, className: `dsd-group-head dsd-region-head${over ? ' dsd-drop-inside' : ''}`, "aria-expanded": open, "aria-controls": bodyId, "aria-pressed": active, title: `${ctx.messages.ui.addTo}: ${props.label}`, disabled: ctx.readOnly, onClick: () => {
                    ctx.editor.select([]);
                    if (open) {
                        setOpen(false);
                        if (active)
                            ctx.setTargetRegion(undefined);
                    }
                    else {
                        setOpen(true);
                        ctx.setTargetRegion(props.region);
                    }
                }, children: [_jsx(Icon, { name: open ? 'chevronDown' : 'chevronRight', size: 14 }), _jsx("span", { children: props.label })] }), _jsx("div", { id: bodyId, className: "dsd-group-body", hidden: !open, children: props.children })] }));
}
export function Layers(props) {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const groups = layerGroups(state.document, (ref) => declaredSlots(ctx.library, ref));
    const pointers = [...state.diagnostics, ...ctx.compileDiagnostics, ...ctx.bindingDiagnostics]
        .filter((d) => d.severity === 'error' || d.severity === 'warning')
        .map((d) => d.path);
    const labels = {
        header: ctx.messages.header,
        body: ctx.messages.body,
        footer: ctx.messages.footer,
    };
    return (_jsx("section", { className: "dsd-panel dsd-layers", "aria-label": ctx.messages.layers, children: _jsx(Group, { title: ctx.messages.layers, defaultOpen: false, children: groups.map((group) => (_jsx(RegionSection, { region: group.key, label: labels[group.key], children: _jsx("ul", { role: "tree", className: "dsd-tree", "aria-label": labels[group.key], children: group.nodes.map((node) => (_jsx(LayerRow, { node: node, pointers: pointers, hidden: props.hidden, toggleHidden: props.toggleHidden }, node.id))) }) }, group.key))) }) }));
}
