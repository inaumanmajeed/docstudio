import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { isJsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { scopeFor } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { Field } from './Field.js';
import { isJsonObject } from './model.js';
import { QuickStyle } from './QuickStyle.js';
import { StyleProps } from './StyleProps.js';
import { TableRows } from './TableRows.js';
import { TableSetup } from './TableSetup.js';
import { Group, SwitchRow } from './ui/primitives.js';
import { Select } from './ui/Select.js';
import { applyTemplate } from './table-templates.js';
import { addColumn, addFooterCell, addFooterRow, aggregateExpression, duplicateColumn, emptyStateValue, fitBodyRows, fitFooter, addBodyRow, resizeBodyRows, resizeColumns, MAX_BODY_ROWS, moveColumn, removeColumn, removeFooterCell, removeFooterRow, rowSpan, setColumnProperty, setFooterCell, widthValue, } from './table-edit.js';
const ALIGNMENTS = ['start', 'center', 'end'];
const ALIGN_OPTIONS = ALIGNMENTS.map((value) => ({ value, label: value }));
const WIDTH_OPTIONS = [
    { value: 'auto', label: 'auto' },
    { value: 'fixed', label: 'fixed' },
    { value: 'percent', label: 'percent' },
];
const AGGREGATES = ['sum', 'avg', 'count', 'min', 'max'];
const COUNT_ROWS = { fn: 'count', args: [{ path: '$rows' }] };
function isWidthMode(value) {
    return value === 'auto' || value === 'fixed' || value === 'percent';
}
function isAggregate(value) {
    return AGGREGATES.some((name) => name === value);
}
function isEmptyMode(value) {
    return value === 'hide' || value === 'message' || value === 'showHeader';
}
function listOf(value) {
    return Array.isArray(value) ? [...value] : [];
}
export function TableDesigner(props) {
    const ctx = useDesigner();
    const t = ctx.messages.table;
    const state = useEditorState(ctx.editor);
    const { entry } = props;
    const columns = listOf(entry.node['columns']);
    const footer = listOf(entry.node['footer']);
    const bodyRows = listOf(entry.node['rows']);
    const headerStyle = isJsonObject(entry.node['headerStyle'])
        ? entry.node['headerStyle']
        : {};
    const rowScope = scopeFor(ctx.data, state.index, entry.id, 'row');
    const rowsScope = scopeFor(ctx.data, state.index, entry.id, 'rows');
    const selected = ctx.columnSelection?.tableId === entry.id ? ctx.columnSelection.columnId : undefined;
    const [aggregates, setAggregates] = useState({});
    const run = (command, coalesce) => {
        const result = ctx.editor.execute(command, coalesce === undefined ? {} : { coalesceKey: coalesce });
        if (!result.ok)
            ctx.announce(`${ctx.messages.refused}: ${result.reason}`);
    };
    const target = { kind: 'node', id: entry.id };
    const set = (key, value, coalesce) => {
        run({ kind: 'set', target, path: [key], value }, coalesce);
    };
    const setColumns = (next, coalesce) => {
        set('columns', [...next], coalesce);
    };
    const setBodyRows = (next, coalesce) => {
        set('rows', next.length === 0 ? undefined : [...next], coalesce);
    };
    const setFooter = (next, coalesce) => {
        set('footer', next.length === 0 ? undefined : [...next], coalesce);
    };
    const setColumn = (index, key, value, coalesce) => {
        setColumns(setColumnProperty(columns, index, key, value), coalesce);
    };
    const resize = (rowCount, columnCount) => {
        const nextColumns = resizeColumns(columns, columnCount);
        run({
            kind: 'batch',
            label: 'table size',
            commands: [
                { kind: 'set', target, path: ['columns'], value: nextColumns },
                {
                    kind: 'set',
                    target,
                    path: ['rows'],
                    value: rowCount === 0 && bodyRows.length === 0
                        ? undefined
                        : resizeBodyRows(bodyRows, rowCount, nextColumns.length),
                },
                {
                    kind: 'set',
                    target,
                    path: ['footer'],
                    value: footer.length === 0 ? undefined : fitFooter(footer, nextColumns.length),
                },
            ],
        });
    };
    return (_jsxs("div", { className: "dsd-table-designer", "data-testid": "table-designer", children: [_jsx(Group, { title: t.quickSetup, children: _jsx(TableSetup, { columnCount: columns.length, rowCount: bodyRows.length, onResize: resize, onTemplate: (template, rowCount, columnCount) => {
                        const patch = applyTemplate(template, { columns, rows: bodyRows }, columnCount, rowCount);
                        run({
                            kind: 'batch',
                            label: 'table template',
                            commands: Object.entries(patch).map(([key, value]) => ({
                                kind: 'set',
                                target,
                                path: [key],
                                value,
                            })),
                        });
                    } }) }), _jsx(Group, { title: t.headerRow, children: _jsx(QuickStyle, { style: headerStyle, label: t.headerRow, prefix: `${entry.id}:headerStyle`, onChange: (next, coalesce) => {
                        set('headerStyle', Object.keys(next).length === 0 ? undefined : next, coalesce);
                    } }) }), _jsxs(Group, { title: t.bodyRows, children: [_jsx(TableRows, { entryId: entry.id, columns: columns, rows: bodyRows, scope: rowsScope, onChange: setBodyRows }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly || bodyRows.length >= MAX_BODY_ROWS, onClick: () => {
                            setBodyRows(addBodyRow(bodyRows, columns.length));
                        }, children: t.addBodyRow })] }), _jsxs(Group, { title: t.columns, children: [columns.map((column, index) => {
                        if (!isJsonObject(column))
                            return null;
                        const id = typeof column['id'] === 'string' ? column['id'] : String(index);
                        const n = String(index + 1);
                        const width = column['width'];
                        const mode = isJsonObject(width) && typeof width['mode'] === 'string' ? width['mode'] : 'auto';
                        const cell = column['cell'];
                        const visible = column['visible'];
                        const style = isJsonObject(column['style']) ? column['style'] : {};
                        const prefix = `${entry.id}:col:${id}`;
                        return (_jsxs("fieldset", { className: "dsd-column", "data-column": id, "data-selected": selected === id ? 'true' : undefined, children: [_jsx("legend", { children: `${t.column} ${n}` }), _jsx("button", { type: "button", className: "dsd-btn", "aria-pressed": selected === id, "aria-label": `${t.selectColumn} ${n}`, onClick: () => {
                                        ctx.selectColumn(selected === id ? undefined : { tableId: entry.id, columnId: id });
                                    }, children: t.selectColumn }), _jsx(Field, { spec: { key: 'header', kind: 'text', required: true }, label: `${t.column} ${n} ${t.header}`, value: column['header'], disabled: ctx.readOnly, onCommit: (value) => {
                                        setColumn(index, 'header', value ?? '', `${prefix}:header`);
                                    } }), cell === undefined ? (_jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly, "aria-label": `${t.addCellContent} ${n}`, onClick: () => {
                                        setColumn(index, 'cell', { path: 'value' });
                                    }, children: t.addCellContent })) : (_jsx(ExpressionEditor, { label: `${t.column} ${n} ${t.cell}`, value: isExpr(cell) ? cell : null, scope: rowScope, purpose: "text", disabled: ctx.readOnly, onChange: (next) => {
                                        if (isJsonValue(next))
                                            setColumn(index, 'cell', next, `${prefix}:cell`);
                                    } })), _jsxs("div", { className: "dsd-trio", children: [_jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.widthMode }), _jsx(Select, { label: `${t.column} ${n} ${t.widthMode}`, value: mode, disabled: ctx.readOnly, options: WIDTH_OPTIONS, onChange: (next) => {
                                                        if (isWidthMode(next))
                                                            setColumn(index, 'width', widthValue(next, width));
                                                    } })] }), mode === 'auto' ? null : (_jsx(Field, { spec: { key: 'value', kind: 'number', min: 0.1, required: true }, label: `${t.column} ${n} ${t.widthValue}`, value: isJsonObject(width) ? width['value'] : undefined, disabled: ctx.readOnly, onCommit: (value) => {
                                                if (isWidthMode(mode) && mode !== 'auto' && typeof value === 'number') {
                                                    setColumn(index, 'width', { mode, value }, `${prefix}:width`);
                                                }
                                            } })), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.align }), _jsx(Select, { label: `${t.column} ${n} ${t.align}`, value: typeof column['align'] === 'string' ? column['align'] : '', disabled: ctx.readOnly, allowEmpty: true, emptyLabel: t.alignNone, options: ALIGN_OPTIONS, onChange: (next) => {
                                                        setColumn(index, 'align', next === '' ? undefined : next);
                                                    } })] })] }), _jsxs("details", { className: "dsd-more", "data-more-column": n, children: [_jsx("summary", { children: `${t.moreOptions} ${n}` }), visible === undefined ? (_jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly, "aria-label": `${t.addVisible} ${n}`, onClick: () => {
                                                setColumn(index, 'visible', true);
                                            }, children: t.addVisible })) : (_jsxs(_Fragment, { children: [_jsx(ExpressionEditor, { label: `${t.column} ${n} ${t.visible}`, value: isExpr(visible) ? visible : null, scope: rowsScope, purpose: "condition", disabled: ctx.readOnly, onChange: (next) => {
                                                        if (isJsonValue(next))
                                                            setColumn(index, 'visible', next, `${prefix}:visible`);
                                                    } }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly, "aria-label": `${t.removeVisible} ${n}`, onClick: () => {
                                                        setColumn(index, 'visible', undefined);
                                                    }, children: t.removeVisible })] })), _jsx(StyleProps, { style: style, label: `${t.column} ${n} ${t.style}`, ordinal: n, coalescePrefix: `${prefix}:style`, onChange: (next, coalesce) => {
                                                setColumn(index, 'style', Object.keys(next).length === 0 ? undefined : next, coalesce);
                                            } }), _jsx(QuickStyle, { style: isJsonObject(column['headerStyle']) ? column['headerStyle'] : {}, label: `${t.column} ${n} ${t.headerRow}`, prefix: `${prefix}:headerStyle`, onChange: (next, coalesce) => {
                                                setColumn(index, 'headerStyle', Object.keys(next).length === 0 ? undefined : next, coalesce);
                                            } })] }), _jsxs("div", { className: "dsd-column-actions", children: [_jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.moveUp} ${n}`, disabled: ctx.readOnly || index === 0, onClick: () => {
                                                setColumns(moveColumn(columns, index, index - 1));
                                            }, children: t.moveUp }), ' ', _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.moveDown} ${n}`, disabled: ctx.readOnly || index === columns.length - 1, onClick: () => {
                                                setColumns(moveColumn(columns, index, index + 1));
                                            }, children: t.moveDown }), ' ', _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.duplicate} ${n}`, disabled: ctx.readOnly, onClick: () => {
                                                setColumns(duplicateColumn(columns, index));
                                            }, children: t.duplicate }), ' ', _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.remove} ${n}`, disabled: ctx.readOnly || columns.length <= 1, onClick: () => {
                                                const next = removeColumn(columns, index);
                                                run({
                                                    kind: 'batch',
                                                    label: 'column',
                                                    commands: [
                                                        { kind: 'set', target, path: ['columns'], value: next },
                                                        {
                                                            kind: 'set',
                                                            target,
                                                            path: ['rows'],
                                                            value: bodyRows.length === 0 ? undefined : fitBodyRows(bodyRows, next.length),
                                                        },
                                                        {
                                                            kind: 'set',
                                                            target,
                                                            path: ['footer'],
                                                            value: footer.length === 0 ? undefined : fitFooter(footer, next.length),
                                                        },
                                                    ],
                                                });
                                            }, children: t.remove })] })] }, id));
                    }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly, onClick: () => {
                            const next = addColumn(columns);
                            run({
                                kind: 'batch',
                                label: 'column',
                                commands: [
                                    { kind: 'set', target, path: ['columns'], value: next },
                                    {
                                        kind: 'set',
                                        target,
                                        path: ['rows'],
                                        value: bodyRows.length === 0 ? undefined : fitBodyRows(bodyRows, next.length),
                                    },
                                ],
                            });
                        }, children: t.addColumn })] }), _jsxs(Group, { title: t.footer, children: [footer.map((row, r) => {
                        if (!isJsonObject(row))
                            return null;
                        const cells = listOf(row['cells']);
                        const rn = String(r + 1);
                        return (_jsxs("fieldset", { className: "dsd-footer-row", "data-footer-row": r, children: [_jsx("legend", { children: `${t.footerRow} ${rn}` }), cells.map((cellValue, c) => {
                                    if (!isJsonObject(cellValue))
                                        return null;
                                    const cn = String(c + 1);
                                    const label = `${t.footerRow} ${rn} ${t.footerCell} ${cn}`;
                                    const calculation = cellValue['expr'] !== undefined;
                                    const key = `${rn}.${cn}`;
                                    return (_jsxs("div", { className: "dsd-footer-cell", "data-footer-cell": `${String(r)}.${String(c)}`, children: [_jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: label }), _jsx(Select, { label: `${label} mode`, value: calculation ? 'calculation' : 'text', disabled: ctx.readOnly, options: [
                                                            { value: 'text', label: t.cellText },
                                                            { value: 'calculation', label: t.cellCalculation },
                                                        ], onChange: (next) => {
                                                            setFooter(setFooterCell(footer, r, c, next === 'calculation'
                                                                ? { text: undefined, expr: COUNT_ROWS }
                                                                : { expr: undefined, text: '' }));
                                                        } })] }), calculation ? (_jsxs(_Fragment, { children: [_jsx(ExpressionEditor, { label: label, value: isExpr(cellValue['expr']) ? cellValue['expr'] : null, scope: rowsScope, purpose: "text", disabled: ctx.readOnly, onChange: (next) => {
                                                            if (isJsonValue(next)) {
                                                                setFooter(setFooterCell(footer, r, c, { expr: next }), `${entry.id}:footer:${key}`);
                                                            }
                                                        } }), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.aggregate }), _jsx(Select, { label: `${label} ${t.aggregate}`, value: aggregates[key] ?? 'sum', options: AGGREGATES.map((name) => ({ value: name, label: name })), onChange: (next) => {
                                                                    setAggregates({ ...aggregates, [key]: next });
                                                                } })] }), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.ofColumn }), _jsx(Select, { label: `${label} ${t.ofColumn}`, value: "", placeholder: t.applyAggregate, disabled: ctx.readOnly, options: columns.flatMap((col, position) => isJsonObject(col) && typeof col['id'] === 'string'
                                                                    ? [
                                                                        {
                                                                            value: col['id'],
                                                                            label: `${t.column} ${String(position + 1)}`,
                                                                        },
                                                                    ]
                                                                    : []), onChange: (next) => {
                                                                    const chosen = columns.find((col) => isJsonObject(col) && col['id'] === next);
                                                                    const name = aggregates[key] ?? 'sum';
                                                                    if (chosen === undefined || !isAggregate(name))
                                                                        return;
                                                                    const expression = aggregateExpression(name, chosen);
                                                                    if (isJsonValue(expression)) {
                                                                        setFooter(setFooterCell(footer, r, c, { expr: expression }));
                                                                    }
                                                                } })] })] })) : (_jsx(Field, { spec: { key: 'text', kind: 'text', required: false }, label: `${label} ${t.cellText}`, value: cellValue['text'], disabled: ctx.readOnly, onCommit: (value) => {
                                                    setFooter(setFooterCell(footer, r, c, { text: value ?? '' }), `${entry.id}:footer:${key}`);
                                                } })), _jsx(Field, { spec: { key: 'span', kind: 'integer', min: 1, required: false }, label: `${label} ${t.span}`, value: cellValue['span'], disabled: ctx.readOnly, onCommit: (value) => {
                                                    setFooter(setFooterCell(footer, r, c, { span: value }), `${entry.id}:footer:${key}:span`);
                                                } }), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.align }), _jsx(Select, { label: `${label} ${t.align}`, value: typeof cellValue['align'] === 'string' ? cellValue['align'] : '', disabled: ctx.readOnly, allowEmpty: true, emptyLabel: t.alignNone, options: ALIGN_OPTIONS, onChange: (next) => {
                                                            setFooter(setFooterCell(footer, r, c, { align: next === '' ? undefined : next }));
                                                        } })] }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.removeFooterCell} ${rn}.${cn}`, disabled: ctx.readOnly || cells.length <= 1, onClick: () => {
                                                    setFooter(removeFooterCell(footer, r, c));
                                                }, children: t.removeFooterCell })] }, c));
                                }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.addFooterCell} ${rn}`, disabled: ctx.readOnly || rowSpan(row) >= columns.length, onClick: () => {
                                        setFooter(addFooterCell(footer, r, columns.length));
                                    }, children: t.addFooterCell }), ' ', _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.removeFooterRow} ${rn}`, disabled: ctx.readOnly, onClick: () => {
                                        setFooter(removeFooterRow(footer, r));
                                    }, children: t.removeFooterRow })] }, r));
                    }), _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly, onClick: () => {
                            setFooter(addFooterRow(footer));
                        }, children: t.addFooterRow })] }), _jsxs(Group, { title: t.options, children: [_jsx(SwitchRow, { label: t.repeatHeader, checked: entry.node['repeatHeader'] !== false, disabled: ctx.readOnly, onChange: (checked) => {
                            set('repeatHeader', checked);
                        } }), _jsx(SwitchRow, { label: t.zebra, checked: entry.node['zebra'] === true, disabled: ctx.readOnly, onChange: (checked) => {
                            set('zebra', checked);
                        } }), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.rowBreak }), _jsx(Select, { label: t.rowBreak, value: entry.node['rowBreak'] === 'auto' ? 'auto' : 'avoid', disabled: ctx.readOnly, options: [
                                    { value: 'avoid', label: 'avoid' },
                                    { value: 'auto', label: 'auto' },
                                ], onChange: (next) => {
                                    set('rowBreak', next);
                                } })] }), _jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.emptyStateMode }), _jsx(Select, { label: t.emptyStateMode, value: isJsonObject(entry.node['emptyState']) &&
                                    typeof entry.node['emptyState']['mode'] === 'string'
                                    ? entry.node['emptyState']['mode']
                                    : 'showHeader', disabled: ctx.readOnly, options: [
                                    { value: 'showHeader', label: 'showHeader' },
                                    { value: 'hide', label: 'hide' },
                                    { value: 'message', label: 'message' },
                                ], onChange: (next) => {
                                    if (isEmptyMode(next)) {
                                        const previous = entry.node['emptyState'];
                                        const text = isJsonObject(previous) && typeof previous['text'] === 'string'
                                            ? previous['text']
                                            : undefined;
                                        set('emptyState', emptyStateValue(next, text));
                                    }
                                } })] }), isJsonObject(entry.node['emptyState']) &&
                        entry.node['emptyState']['mode'] === 'message' ? (_jsx(Field, { spec: { key: 'text', kind: 'text', required: false }, label: t.emptyStateText, value: entry.node['emptyState']['text'], disabled: ctx.readOnly, onCommit: (value) => {
                            set('emptyState', { mode: 'message', text: typeof value === 'string' ? value : '' }, `${entry.id}:empty`);
                        } })) : null] })] }));
}
