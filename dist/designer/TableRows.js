import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { isJsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { Field } from './Field.js';
import { isJsonObject } from './model.js';
import { QuickStyle } from './QuickStyle.js';
import { Select } from './ui/Select.js';
import { addBodyRow, cellSpan, duplicateBodyRow, fitRowAt, moveItemsRow, removeBodyRowAt, setFooterCell, setRowStyle, styleOf, } from './table-edit.js';
const VISIBLE_ROWS = 40;
function cellsOf(row) {
    return isJsonObject(row) && Array.isArray(row['cells']) ? [...row['cells']] : [];
}
function columnLabel(columns, index) {
    const column = columns[index];
    return isJsonObject(column) && typeof column['header'] === 'string' ? column['header'] : '';
}
export function TableRows(props) {
    const ctx = useDesigner();
    const t = ctx.messages.table;
    const { columns, rows, onChange } = props;
    const [open, setOpen] = useState(undefined);
    const [shown, setShown] = useState(VISIBLE_ROWS);
    const toggle = (next) => {
        setOpen((previous) => {
            const same = previous?.kind === next.kind &&
                previous.row === next.row &&
                (next.kind === 'row' || (previous.kind === 'cell' && previous.cell === next.cell));
            return same ? undefined : next;
        });
    };
    return (_jsxs("div", { className: "dsd-brows", "data-testid": "table-rows", children: [rows.length === 0 ? _jsx("p", { className: "dsd-hint", children: t.noBodyRows }) : null, rows.slice(0, shown).map((row, r) => {
                if (!isJsonObject(row))
                    return null;
                const rn = String(r + 1);
                const cells = cellsOf(row);
                const rowOpen = open?.kind === 'row' && open.row === r;
                const cellOpen = open?.kind === 'cell' && open.row === r ? open.cell : undefined;
                let used = 0;
                return (_jsxs("fieldset", { className: "dsd-brow", "data-body-row": r, children: [_jsx("legend", { children: `${t.bodyRow} ${rn}` }), _jsxs("div", { className: "dsd-brow-tools", children: [_jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.moveBodyRowUp} ${rn}`, disabled: ctx.readOnly || r === 0, onClick: () => {
                                        onChange(moveItemsRow(rows, r, r - 1));
                                    }, children: t.moveUp }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.moveBodyRowDown} ${rn}`, disabled: ctx.readOnly || r === rows.length - 1, onClick: () => {
                                        onChange(moveItemsRow(rows, r, r + 1));
                                    }, children: t.moveDown }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.insertBodyRow} ${rn}`, disabled: ctx.readOnly, onClick: () => {
                                        onChange(addBodyRow(rows, columns.length, r + 1));
                                    }, children: t.insertBodyRow }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.duplicateBodyRow} ${rn}`, disabled: ctx.readOnly, onClick: () => {
                                        onChange(duplicateBodyRow(rows, r));
                                    }, children: t.duplicate }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.formatRow} ${rn}`, "aria-pressed": rowOpen, onClick: () => {
                                        toggle({ kind: 'row', row: r });
                                    }, children: t.formatRow }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.removeBodyRow} ${rn}`, disabled: ctx.readOnly, onClick: () => {
                                        onChange(removeBodyRowAt(rows, r));
                                    }, children: t.remove })] }), _jsx("div", { className: "dsd-brow-cells", style: {
                                gridTemplateColumns: `repeat(${String(Math.max(1, columns.length))}, minmax(72px, 1fr))`,
                            }, children: cells.map((cell, c) => {
                                if (!isJsonObject(cell))
                                    return null;
                                const span = cellSpan(cell);
                                const at = used;
                                used += span;
                                const cn = String(c + 1);
                                const calculation = cell['expr'] !== undefined;
                                const caption = columnLabel(columns, at) || `${t.column} ${String(at + 1)}`;
                                return (_jsxs("div", { className: "dsd-bcell", "data-body-cell": `${String(r)}.${String(c)}`, style: { gridColumn: `span ${String(span)}` }, children: [_jsx("label", { htmlFor: `${props.entryId}-r${rn}c${cn}`, children: caption }), calculation ? (_jsx("button", { type: "button", className: "dsd-btn dsd-bcell-calc", "aria-label": `${t.bodyRow} ${rn} ${t.cellContent} ${cn}`, onClick: () => {
                                                toggle({ kind: 'cell', row: r, cell: c });
                                            }, children: t.cellCalculation })) : (_jsx("input", { id: `${props.entryId}-r${rn}c${cn}`, type: "text", "aria-label": `${t.bodyRow} ${rn} ${t.cellContent} ${cn}`, value: typeof cell['text'] === 'string' ? cell['text'] : '', disabled: ctx.readOnly, onChange: (event) => {
                                                onChange(setFooterCell(rows, r, c, { text: event.target.value }), `${props.entryId}:row:${rn}.${cn}`);
                                            } })), _jsx("button", { type: "button", className: "dsd-btn dsd-bcell-format", "aria-label": `${t.formatCell} ${rn}.${cn}`, "aria-pressed": cellOpen === c, title: t.formatCell, onClick: () => {
                                                toggle({ kind: 'cell', row: r, cell: c });
                                            }, children: t.format })] }, c));
                            }) }), rowOpen ? (_jsx(QuickStyle, { style: styleOf(row), label: `${t.rowFormat} ${rn}`, prefix: `${props.entryId}:rowstyle:${rn}`, onChange: (next, coalesce) => {
                                onChange(setRowStyle(rows, r, next), coalesce);
                            } })) : null, cellOpen === undefined ? null : (_jsx(CellPanel, { entryId: props.entryId, rowIndex: r, cellIndex: cellOpen, rows: rows, columnCount: columns.length, scope: props.scope, onChange: onChange }))] }, r));
            }), rows.length > shown ? (_jsx("button", { type: "button", className: "dsd-btn", onClick: () => {
                    setShown(shown + VISIBLE_ROWS);
                }, children: `${t.showMoreRows} (${String(rows.length - shown)})` })) : null] }));
}
function CellPanel(props) {
    const ctx = useDesigner();
    const t = ctx.messages.table;
    const { rows, rowIndex: r, cellIndex: c, onChange } = props;
    const cell = cellsOf(rows[r])[c];
    if (!isJsonObject(cell))
        return null;
    const label = `${t.cellFormat} ${String(r + 1)}.${String(c + 1)}`;
    const calculation = cell['expr'] !== undefined;
    const style = styleOf(cell);
    return (_jsxs("div", { className: "dsd-cellpanel", role: "group", "aria-label": label, children: [_jsxs("div", { className: "dsd-field", children: [_jsx("span", { className: "dsd-field-label", children: t.cellContent }), _jsx(Select, { label: t.cellContent, value: calculation ? 'calculation' : 'text', disabled: ctx.readOnly, options: [
                            { value: 'text', label: t.cellText },
                            { value: 'calculation', label: t.cellCalculation },
                        ], onChange: (next) => {
                            onChange(setFooterCell(rows, r, c, next === 'calculation'
                                ? { text: undefined, expr: { path: 'value' } }
                                : { expr: undefined, text: '' }));
                        } })] }), calculation ? (_jsx(ExpressionEditor, { label: `${label} ${t.cellCalculation}`, value: isExpr(cell['expr']) ? cell['expr'] : null, scope: props.scope, purpose: "text", disabled: ctx.readOnly, onChange: (next) => {
                    if (isJsonValue(next)) {
                        onChange(setFooterCell(rows, r, c, { expr: next }), `${props.entryId}:cellexpr:${String(r)}.${String(c)}`);
                    }
                } })) : null, _jsx(Field, { spec: { key: 'span', kind: 'integer', min: 1, required: false }, label: t.span, value: cell['span'], disabled: ctx.readOnly, onCommit: (value) => {
                    onChange(fitRowAt(setFooterCell(rows, r, c, { span: value }), r, props.columnCount), `${props.entryId}:cellspan:${String(r)}.${String(c)}`);
                } }), _jsx(QuickStyle, { style: style, label: label, prefix: `${props.entryId}:cellstyle:${String(r)}.${String(c)}`, onChange: (next, coalesce) => {
                    onChange(setFooterCell(rows, r, c, {
                        style: Object.keys(next).length === 0 ? undefined : next,
                    }), coalesce);
                } })] }));
}
