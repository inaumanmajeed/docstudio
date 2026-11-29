import { useState } from 'react';
import { isJsonValue, type JsonObject, type JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import type { NodeScope } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { Field } from './Field.js';
import { isJsonObject } from './model.js';
import { QuickStyle } from './QuickStyle.js';
import { Select } from './ui/Select.js';
import {
  addBodyRow,
  cellSpan,
  duplicateBodyRow,
  fitRowAt,
  moveItemsRow,
  removeBodyRowAt,
  setFooterCell,
  setRowStyle,
  styleOf,
} from './table-edit.js';

const VISIBLE_ROWS = 40;

type Open =
  | { readonly kind: 'row'; readonly row: number }
  | { readonly kind: 'cell'; readonly row: number; readonly cell: number };

function cellsOf(row: JsonValue | undefined): JsonValue[] {
  return isJsonObject(row) && Array.isArray(row['cells']) ? [...row['cells']] : [];
}

function columnLabel(columns: readonly JsonValue[], index: number): string {
  const column = columns[index];
  return isJsonObject(column) && typeof column['header'] === 'string' ? column['header'] : '';
}

export function TableRows(props: {
  readonly entryId: string;
  readonly columns: readonly JsonValue[];
  readonly rows: readonly JsonValue[];
  readonly scope: NodeScope;
  readonly onChange: (next: readonly JsonValue[], coalesce?: string) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.table;
  const { columns, rows, onChange } = props;
  const [open, setOpen] = useState<Open | undefined>(undefined);
  const [shown, setShown] = useState(VISIBLE_ROWS);
  const toggle = (next: Open): void => {
    setOpen((previous) => {
      const same =
        previous?.kind === next.kind &&
        previous.row === next.row &&
        (next.kind === 'row' || (previous.kind === 'cell' && previous.cell === next.cell));
      return same ? undefined : next;
    });
  };
  return (
    <div className="dsd-brows" data-testid="table-rows">
      {rows.length === 0 ? <p className="dsd-hint">{t.noBodyRows}</p> : null}
      {rows.slice(0, shown).map((row, r) => {
        if (!isJsonObject(row)) return null;
        const rn = String(r + 1);
        const cells = cellsOf(row);
        const rowOpen = open?.kind === 'row' && open.row === r;
        const cellOpen = open?.kind === 'cell' && open.row === r ? open.cell : undefined;
        let used = 0;
        return (
          <fieldset key={r} className="dsd-brow" data-body-row={r}>
            <legend>{`${t.bodyRow} ${rn}`}</legend>
            <div className="dsd-brow-tools">
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.moveBodyRowUp} ${rn}`}
                disabled={ctx.readOnly || r === 0}
                onClick={() => {
                  onChange(moveItemsRow(rows, r, r - 1));
                }}
              >
                {t.moveUp}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.moveBodyRowDown} ${rn}`}
                disabled={ctx.readOnly || r === rows.length - 1}
                onClick={() => {
                  onChange(moveItemsRow(rows, r, r + 1));
                }}
              >
                {t.moveDown}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.insertBodyRow} ${rn}`}
                disabled={ctx.readOnly}
                onClick={() => {
                  onChange(addBodyRow(rows, columns.length, r + 1));
                }}
              >
                {t.insertBodyRow}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.duplicateBodyRow} ${rn}`}
                disabled={ctx.readOnly}
                onClick={() => {
                  onChange(duplicateBodyRow(rows, r));
                }}
              >
                {t.duplicate}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.formatRow} ${rn}`}
                aria-pressed={rowOpen}
                onClick={() => {
                  toggle({ kind: 'row', row: r });
                }}
              >
                {t.formatRow}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.removeBodyRow} ${rn}`}
                disabled={ctx.readOnly}
                onClick={() => {
                  onChange(removeBodyRowAt(rows, r));
                }}
              >
                {t.remove}
              </button>
            </div>
            <div
              className="dsd-brow-cells"
              style={{
                gridTemplateColumns: `repeat(${String(Math.max(1, columns.length))}, minmax(72px, 1fr))`,
              }}
            >
              {cells.map((cell, c) => {
                if (!isJsonObject(cell)) return null;
                const span = cellSpan(cell);
                const at = used;
                used += span;
                const cn = String(c + 1);
                const calculation = cell['expr'] !== undefined;
                const caption = columnLabel(columns, at) || `${t.column} ${String(at + 1)}`;
                return (
                  <div
                    key={c}
                    className="dsd-bcell"
                    data-body-cell={`${String(r)}.${String(c)}`}
                    style={{ gridColumn: `span ${String(span)}` }}
                  >
                    <label htmlFor={`${props.entryId}-r${rn}c${cn}`}>{caption}</label>
                    {calculation ? (
                      <button
                        type="button"
                        className="dsd-btn dsd-bcell-calc"
                        aria-label={`${t.bodyRow} ${rn} ${t.cellContent} ${cn}`}
                        onClick={() => {
                          toggle({ kind: 'cell', row: r, cell: c });
                        }}
                      >
                        {t.cellCalculation}
                      </button>
                    ) : (
                      <input
                        id={`${props.entryId}-r${rn}c${cn}`}
                        type="text"
                        aria-label={`${t.bodyRow} ${rn} ${t.cellContent} ${cn}`}
                        value={typeof cell['text'] === 'string' ? cell['text'] : ''}
                        disabled={ctx.readOnly}
                        onChange={(event) => {
                          onChange(
                            setFooterCell(rows, r, c, { text: event.target.value }),
                            `${props.entryId}:row:${rn}.${cn}`,
                          );
                        }}
                      />
                    )}
                    <button
                      type="button"
                      className="dsd-btn dsd-bcell-format"
                      aria-label={`${t.formatCell} ${rn}.${cn}`}
                      aria-pressed={cellOpen === c}
                      title={t.formatCell}
                      onClick={() => {
                        toggle({ kind: 'cell', row: r, cell: c });
                      }}
                    >
                      {t.format}
                    </button>
                  </div>
                );
              })}
            </div>
            {rowOpen ? (
              <QuickStyle
                style={styleOf(row)}
                label={`${t.rowFormat} ${rn}`}
                prefix={`${props.entryId}:rowstyle:${rn}`}
                onChange={(next, coalesce) => {
                  onChange(setRowStyle(rows, r, next), coalesce);
                }}
              />
            ) : null}
            {cellOpen === undefined ? null : (
              <CellPanel
                entryId={props.entryId}
                rowIndex={r}
                cellIndex={cellOpen}
                rows={rows}
                columnCount={columns.length}
                scope={props.scope}
                onChange={onChange}
              />
            )}
          </fieldset>
        );
      })}
      {rows.length > shown ? (
        <button
          type="button"
          className="dsd-btn"
          onClick={() => {
            setShown(shown + VISIBLE_ROWS);
          }}
        >
          {`${t.showMoreRows} (${String(rows.length - shown)})`}
        </button>
      ) : null}
    </div>
  );
}

function CellPanel(props: {
  readonly entryId: string;
  readonly rowIndex: number;
  readonly cellIndex: number;
  readonly rows: readonly JsonValue[];
  readonly columnCount: number;
  readonly scope: NodeScope;
  readonly onChange: (next: readonly JsonValue[], coalesce?: string) => void;
}): React.JSX.Element | null {
  const ctx = useDesigner();
  const t = ctx.messages.table;
  const { rows, rowIndex: r, cellIndex: c, onChange } = props;
  const cell = cellsOf(rows[r])[c];
  if (!isJsonObject(cell)) return null;
  const label = `${t.cellFormat} ${String(r + 1)}.${String(c + 1)}`;
  const calculation = cell['expr'] !== undefined;
  const style: JsonObject = styleOf(cell);
  return (
    <div className="dsd-cellpanel" role="group" aria-label={label}>
      <div className="dsd-field">
        <span className="dsd-field-label">{t.cellContent}</span>
        <Select
          label={t.cellContent}
          value={calculation ? 'calculation' : 'text'}
          disabled={ctx.readOnly}
          options={[
            { value: 'text', label: t.cellText },
            { value: 'calculation', label: t.cellCalculation },
          ]}
          onChange={(next) => {
            onChange(
              setFooterCell(
                rows,
                r,
                c,
                next === 'calculation'
                  ? { text: undefined, expr: { path: 'value' } }
                  : { expr: undefined, text: '' },
              ),
            );
          }}
        />
      </div>
      {calculation ? (
        <ExpressionEditor
          label={`${label} ${t.cellCalculation}`}
          value={isExpr(cell['expr']) ? cell['expr'] : null}
          scope={props.scope}
          purpose="text"
          disabled={ctx.readOnly}
          onChange={(next) => {
            if (isJsonValue(next)) {
              onChange(
                setFooterCell(rows, r, c, { expr: next }),
                `${props.entryId}:cellexpr:${String(r)}.${String(c)}`,
              );
            }
          }}
        />
      ) : null}
      <Field
        spec={{ key: 'span', kind: 'integer', min: 1, required: false }}
        label={t.span}
        value={cell['span']}
        disabled={ctx.readOnly}
        onCommit={(value) => {
          onChange(
            fitRowAt(setFooterCell(rows, r, c, { span: value }), r, props.columnCount),
            `${props.entryId}:cellspan:${String(r)}.${String(c)}`,
          );
        }}
      />
      <QuickStyle
        style={style}
        label={label}
        prefix={`${props.entryId}:cellstyle:${String(r)}.${String(c)}`}
        onChange={(next, coalesce) => {
          onChange(
            setFooterCell(rows, r, c, {
              style: Object.keys(next).length === 0 ? undefined : next,
            }),
            coalesce,
          );
        }}
      />
    </div>
  );
}
