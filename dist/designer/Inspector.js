import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from 'react';
import { ENGINE_DEFAULTS } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { ConditionEditor, RepeaterTools, SegmentsEditor, StyleWhenEditor, } from './ContentEditors.js';
import { scopeFor } from './data-context.js';
import { Field } from './Field.js';
import { InstanceTools } from './InstanceTools.js';
import { BorderControl, SpacingControl, TextAlignControl } from './InspectorControls.js';
import { UNIT_FOR_KEY, labelFor, shownStyleKeys, splitTypeFields, styleGroupsFor, } from './inspector-model.js';
import { TableDesigner } from './TableDesigner.js';
import { StyleProps } from './StyleProps.js';
import { isJsonObject } from './model.js';
import { Icon, typeIcon } from './ui/icons.js';
import { IconButton } from './ui/primitives.js';
import { Header, Section, useSections, valueAt } from './InspectorParts.js';
import { MultiInspector } from './MultiInspector.js';
import { typeLabel } from './messages.js';
import { frameFields, nodeFields, sizeFields, styleFields, templateFields, } from './schema-fields.js';
export { Field, formatValue } from './Field.js';
const TABLE_OWN_KEYS = new Set([
    'columns',
    'rows',
    'headerStyle',
    'footer',
    'repeatHeader',
    'zebra',
    'rowBreak',
    'emptyState',
    'source',
]);
const NO_KEYS = new Set();
const REPEATER_ITEM_KEY = new Set(['as']);
const REGIONS = ['header', 'footer'];
const REGION_HEIGHT = { key: 'height', kind: 'number', required: true, min: 0 };
const SLOT_SPEC = { key: 'slot', kind: 'text', required: true };
const NAME_SPEC = { key: 'name', kind: 'text', required: false };
const DIRECTION_SPEC = {
    key: 'direction',
    kind: 'select',
    options: ['ltr', 'rtl'],
    required: false,
};
const SIZE_NUMBER = { key: 'size', kind: 'number', min: 0, max: 10000, required: false };
const TYPE_KEYS = [
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'fontStyle',
    'textDecoration',
    'direction',
];
const PAGE_DEFAULTS = {
    size: typeof ENGINE_DEFAULTS.page.size === 'string' ? ENGINE_DEFAULTS.page.size : 'A4',
    orientation: ENGINE_DEFAULTS.page.orientation,
    margins: String(ENGINE_DEFAULTS.page.margins),
    direction: ENGINE_DEFAULTS.page.direction,
    mode: ENGINE_DEFAULTS.page.mode,
    locale: ENGINE_DEFAULTS.locale,
    missingData: ENGINE_DEFAULTS.missingData,
};
function styleDefault(key) {
    const value = Reflect.get(ENGINE_DEFAULTS.style, key);
    return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}
function specMap(specs) {
    return new Map(specs.map((spec) => [spec.key, spec]));
}
function PageInspector(props) {
    const ctx = useDesigner();
    const { editor, messages } = ctx;
    const m = messages.insp;
    const state = useEditorState(editor);
    const commit = (path, value) => {
        const result = editor.execute({ kind: 'set', target: { kind: 'template' }, path, value }, { coalesceKey: `template:${path.join('.')}` });
        if (!result.ok)
            ctx.announce(`${messages.refused}: ${result.reason}`);
    };
    const fields = useMemo(() => templateFields(), []);
    const lockOf = (path) => ctx.locks.isLocked(path.slice(path[0] === 'config' ? 1 : 0));
    const render = (path, base, label) => {
        const locked = lockOf(path);
        const current = valueAt(state.document, path);
        const spec = base.key === 'theme'
            ? {
                ...base,
                kind: 'select',
                required: false,
                options: [
                    ...ctx.themes,
                    ...(typeof current === 'string' && current !== '' && !ctx.themes.includes(current)
                        ? [current]
                        : []),
                ],
            }
            : base;
        return (_jsx(Field, { spec: spec, label: label ?? labelFor(messages, spec.key), value: valueAt(state.document, path), disabled: ctx.readOnly || locked, ...(locked ? { title: messages.locked } : {}), ...(UNIT_FOR_KEY[spec.key] === undefined ? {} : { unit: UNIT_FOR_KEY[spec.key] }), ...(PAGE_DEFAULTS[spec.key] === undefined ? {} : { placeholder: PAGE_DEFAULTS[spec.key] }), onCommit: (value) => {
                commit(path, value);
            } }, path.join('.')));
    };
    const pick = (...keys) => keys.flatMap((key) => {
        const found = fields.find((field) => field.path[field.path.length - 1] === key);
        if (found === undefined)
            return [];
        const label = key === 'size'
            ? m['pageSize']
            : key === 'orientation'
                ? m['orientation']
                : key === 'background'
                    ? m['pageBackground']
                    : undefined;
        return [render(found.path, found.spec, label)];
    });
    const marginsPath = ['config', 'page', 'margins'];
    const marginsLocked = lockOf(marginsPath);
    const regions = REGIONS.filter((region) => isJsonObject(valueAt(state.document, ['page', region])));
    const name = valueAt(state.document, ['name']);
    return (_jsxs("section", { className: "dsd-panel dsd-insp", "aria-label": messages.inspector, children: [_jsx(Header, { icon: _jsx(Icon, { name: "body", size: 18 }), title: messages.page, subtitle: typeof name === 'string' && name !== '' ? name : (m['documentUntitled'] ?? '') }), _jsx("p", { className: "dsd-insp-hint", children: messages.noSelection }), _jsxs(Section, { ...props, id: "page", title: m['secPage'] ?? 'Page', children: [_jsx("div", { className: "dsd-grid", "data-cols": "2", children: pick('size', 'orientation') }), _jsx(SpacingControl, { label: m['margins'] ?? 'Margins', unit: "mm", placeholder: PAGE_DEFAULTS['margins'] ?? '', value: valueAt(state.document, marginsPath), disabled: ctx.readOnly || marginsLocked, ...(marginsLocked ? { title: messages.locked } : {}), onCommit: (value) => {
                            commit(marginsPath, value);
                        } }), _jsx("div", { className: "dsd-grid", "data-cols": "2", children: pick('direction', 'mode') }), pick('background')] }), _jsxs(Section, { ...props, id: "language", title: m['secLanguage'] ?? 'Language and data', children: [_jsx("div", { className: "dsd-grid", "data-cols": "2", children: pick('locale', 'theme') }), pick('missingData')] }), _jsx(Section, { ...props, id: "document", title: m['secDocument'] ?? 'Document', children: pick('name', 'description') }), regions.length === 0 ? null : (_jsx(Section, { ...props, id: "regions", title: m['secRegions'] ?? 'Header and footer', children: _jsx("div", { className: "dsd-grid", "data-cols": "2", children: regions.map((region) => {
                        const path = ['page', region, 'height'];
                        return (_jsx(Field, { spec: REGION_HEIGHT, label: m[`${region}Height`] ?? `${region} height`, unit: "mm", value: valueAt(state.document, path), disabled: ctx.readOnly, onCommit: (value) => {
                                commit(path, value);
                            } }, path.join('.')));
                    }) }) }))] }));
}
function ElementInspector(props) {
    const { entry } = props;
    const ctx = useDesigner();
    const { editor, messages } = ctx;
    const m = messages.insp;
    const state = useEditorState(editor);
    const target = { kind: 'node', id: entry.id };
    const frameOwner = entry.container.kind === 'node' &&
        entry.container.list === 'children' &&
        state.index.entries.get(entry.container.id)?.type === 'fixed';
    const scope = scopeFor(ctx.data, state.index, entry.id);
    const type = entry.type;
    const nodeSpecs = useMemo(() => nodeFields(type), [type]);
    const styleSpecs = useMemo(() => specMap(styleFields()), []);
    const frameSpecs = useMemo(() => specMap(frameFields()), []);
    const sizeSpecs = useMemo(() => specMap(sizeFields()), []);
    const groups = styleGroupsFor(type);
    const split = splitTypeFields(nodeSpecs, type === 'table' ? TABLE_OWN_KEYS : type === 'repeater' ? REPEATER_ITEM_KEY : NO_KEYS);
    const run = (command) => {
        const result = editor.execute(command);
        if (!result.ok)
            ctx.announce(`${messages.refused}: ${result.reason}`);
    };
    const commit = (path, value) => {
        const result = editor.execute({ kind: 'set', target, path, value }, { coalesceKey: `${entry.id}:${path.join('.')}` });
        if (!result.ok)
            ctx.announce(`${messages.refused}: ${result.reason}`);
    };
    const field = (path, spec, extra = {}) => {
        if (spec === undefined)
            return null;
        const key = spec.key;
        const unit = extra.unit === undefined ? UNIT_FOR_KEY[key] : (extra.unit ?? undefined);
        const placeholder = extra.placeholder ??
            (path[0] === 'style'
                ? styleDefault(key)
                : key === 'width' || key === 'height'
                    ? 'auto'
                    : undefined);
        return (_jsx(Field, { spec: spec, label: extra.label ?? labelFor(messages, key), value: valueAt(entry.node, path), disabled: ctx.readOnly, scope: scope, ...(extra.prefix === undefined ? {} : { prefix: extra.prefix }), ...(unit === undefined ? {} : { unit }), ...(extra.hint === undefined ? {} : { hint: extra.hint }), ...(placeholder === undefined ? {} : { placeholder }), onCommit: (value) => {
                commit(path, value);
            } }, path.join('.')));
    };
    const style = (key, extra = {}) => field(['style', key], styleSpecs.get(key), extra);
    const styleObject = isJsonObject(entry.node['style']) ? entry.node['style'] : {};
    const hasContent = ['text', 'component', 'table', 'repeater'].includes(type);
    const hasPosition = frameOwner || sizeSpecs.size > 0;
    const hasLayout = split.layout.length > 0 || type === 'fixed' || type === 'section';
    const typeTitle = typeLabel(messages, type);
    const buttons = (_jsxs(_Fragment, { children: [_jsx(IconButton, { icon: "copy", label: messages.duplicate, disabled: ctx.readOnly, onClick: () => {
                    run({ kind: 'duplicate', id: entry.id });
                } }), _jsx(IconButton, { icon: "wrap", label: messages.wrap, disabled: ctx.readOnly || frameOwner, onClick: () => {
                    run({ kind: 'wrap', ids: [entry.id], type: 'stack' });
                } }), _jsx(IconButton, { icon: "unwrap", label: messages.unwrap, disabled: ctx.readOnly || frameOwner || !Array.isArray(entry.node['children']), onClick: () => {
                    run({ kind: 'unwrap', id: entry.id });
                } }), _jsx(IconButton, { icon: "trash", label: messages.delete, tone: "danger", disabled: ctx.readOnly, onClick: () => {
                    run({ kind: 'delete', ids: [entry.id] });
                } })] }));
    const nameValue = entry.node['name'];
    const shown = shownStyleKeys(type);
    const restStyle = {};
    const pickStyle = {};
    for (const [key, value] of Object.entries(styleObject)) {
        if (shown.has(key))
            pickStyle[key] = value;
        else
            restStyle[key] = value;
    }
    const typographyOf = (key) => {
        if (key === 'textAlign') {
            return (_jsx(TextAlignControl, { value: styleObject['textAlign'], disabled: ctx.readOnly, onCommit: (value) => {
                    commit(['style', 'textAlign'], value);
                } }, "textAlign"));
        }
        return style(key);
    };
    return (_jsxs("section", { className: "dsd-panel dsd-insp", "aria-label": messages.inspector, "data-type": type, children: [_jsx(Header, { icon: _jsx(Icon, { name: typeIcon(type), size: 18 }), title: typeTitle, subtitle: typeof nameValue === 'string' && nameValue !== '' ? nameValue : entry.id, chip: {
                    text: frameOwner ? messages.ui.fixedPosition : messages.ui.flowPosition,
                    position: frameOwner ? 'fixed' : 'flow',
                }, children: buttons }), type === 'slot' ? (_jsx(Section, { ...props, id: "slot", title: typeTitle, children: field(['slot'], SLOT_SPEC) })) : null, split.data.length > 0 || type === 'table' ? (_jsxs(Section, { ...props, id: "data", title: m['secData'] ?? 'Data', children: [split.data.map((spec) => field([spec.key], spec)), type === 'table'
                        ? field(['source'], nodeSpecs.find((spec) => spec.key === 'source'))
                        : null, type === 'repeater'
                        ? field(['as'], nodeSpecs.find((spec) => spec.key === 'as'))
                        : null] })) : null, hasContent ? (_jsxs(Section, { ...props, id: "content", title: messages.ui.groupContent, children: [type === 'text' ? _jsx(SegmentsEditor, { entry: entry, scope: scope }) : null, type === 'component' ? _jsx(InstanceTools, { entry: entry, scope: scope }) : null, type === 'table' ? _jsx(TableDesigner, { entry: entry }) : null, type === 'repeater' ? _jsx(RepeaterTools, { entry: entry, scope: scope }) : null] })) : null, hasPosition ? (_jsx(Section, { ...props, id: "position", title: m['secPosition'] ?? 'Position and size', children: frameOwner ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "dsd-grid", "data-cols": "2", children: [field(['frame', 'x'], frameSpecs.get('x'), { prefix: m['x'] ?? 'X', label: 'X' }), field(['frame', 'y'], frameSpecs.get('y'), { prefix: m['y'] ?? 'Y', label: 'Y' }), field(['frame', 'w'], frameSpecs.get('w'), {
                                    prefix: m['w'] ?? 'W',
                                    label: m['width'] ?? 'Width',
                                }), field(['frame', 'h'], frameSpecs.get('h'), {
                                    prefix: m['h'] ?? 'H',
                                    label: m['height'] ?? 'Height',
                                })] }), _jsxs("div", { className: "dsd-grid", "data-cols": "2", children: [field(['frame', 'rotate'], frameSpecs.get('rotate')), field(['frame', 'z'], frameSpecs.get('z'))] })] })) : (_jsxs("div", { className: "dsd-grid", "data-cols": "2", children: [field(['width'], sizeSpecs.get('width'), {
                            prefix: m['w'] ?? 'W',
                            label: m['width'] ?? 'Width',
                        }), field(['height'], sizeSpecs.get('height'), {
                            prefix: m['h'] ?? 'H',
                            label: m['height'] ?? 'Height',
                        })] })) })) : null, hasLayout ? (_jsxs(Section, { ...props, id: "layout", title: m['secLayout'] ?? 'Layout', children: [type === 'fixed' ? (_jsxs("div", { className: "dsd-grid", "data-cols": "2", children: [field(['size', 'w'], SIZE_NUMBER, { label: m['regionWidth'] ?? 'Region width' }), field(['size', 'h'], SIZE_NUMBER, { label: m['regionHeight'] ?? 'Region height' })] })) : null, type === 'section'
                        ? field(['config', 'direction'], DIRECTION_SPEC, {
                            label: m['direction'] ?? 'Direction',
                        })
                        : null, _jsx("div", { className: "dsd-grid", "data-cols": "2", children: split.layout.map((spec) => (spec.key === 'columns' ? null : field([spec.key], spec))) }), split.layout.map((spec) => spec.key === 'columns'
                        ? field([spec.key], spec, { hint: m['columnsHint'] ?? '' })
                        : null)] })) : null, split.own.length > 0 ? (_jsx(Section, { ...props, id: "type", title: typeTitle, children: _jsx("div", { className: "dsd-grid", "data-cols": "2", children: split.own.map((spec) => field([spec.key], spec)) }) })) : null, groups.includes('typography') ? (_jsxs(Section, { ...props, id: "typography", title: m['secTypography'] ?? 'Typography', children: [style('fontFamily'), _jsx("div", { className: "dsd-grid", "data-cols": "2", children: TYPE_KEYS.map((key) => style(key)) }), typographyOf('textAlign'), style('color')] })) : null, groups.includes('fill') || groups.includes('effects') ? (_jsxs(Section, { ...props, id: "appearance", title: m['secAppearance'] ?? 'Appearance', children: [groups.includes('fill') ? style('background') : null, groups.includes('effects') ? style('opacity', { hint: '0 to 1' }) : null] })) : null, groups.includes('border') ? (_jsx(Section, { ...props, id: "border", title: m['secBorder'] ?? 'Border', children: _jsx(BorderControl, { value: styleObject['border'], disabled: ctx.readOnly, onCommit: (value) => {
                        commit(['style', 'border'], value);
                    } }) })) : null, groups.includes('spacing') ? (_jsx(Section, { ...props, id: "spacing", title: m['secSpacing'] ?? 'Spacing', children: ['padding', 'margin'].map((key) => (_jsx(SpacingControl, { label: labelFor(messages, key), unit: "mm", value: styleObject[key], disabled: ctx.readOnly, onCommit: (value) => {
                        commit(['style', key], value);
                    } }, key))) })) : null, _jsxs(Section, { ...props, id: "conditions", title: m['secConditions'] ?? 'Conditions', children: [_jsx(ConditionEditor, { entry: entry, scope: scope }), _jsx(StyleWhenEditor, { entry: entry, scope: scope })] }), _jsxs(Section, { ...props, id: "advanced", title: m['secAdvanced'] ?? 'Advanced', children: [field(['name'], NAME_SPEC), type === 'section'
                        ? field(['config'], nodeFields('section').find((spec) => spec.key === 'config'), { label: m['config'] ?? 'Section settings' })
                        : null, _jsx(StyleProps, { style: restStyle, label: messages.style, ordinal: "element", coalescePrefix: `${entry.id}:style`, hide: shown, onChange: (next) => {
                            const merged = { ...pickStyle, ...next };
                            commit(['style'], Object.keys(merged).length === 0 ? undefined : merged);
                        } })] })] }));
}
export function Inspector() {
    const ctx = useDesigner();
    const state = useEditorState(ctx.editor);
    const sections = useSections();
    const id = state.selection.length === 1 ? state.selection[0] : undefined;
    const entry = id === undefined ? undefined : state.index.entries.get(id);
    if (state.selection.length > 1)
        return _jsx(MultiInspector, { ...sections });
    if (entry === undefined)
        return _jsx(PageInspector, { ...sections });
    return _jsx(ElementInspector, { ...sections, entry: entry });
}
