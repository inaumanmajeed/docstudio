import { useState } from 'react';
import { isJsonValue, type JsonObject, type JsonValue } from '../core/index.js';
import type { Command } from './commands.js';
import { useDesigner, useEditorState } from './context.js';
import { scopeFor } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { Field } from './Field.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { QuickStyle } from './QuickStyle.js';
import { StyleProps } from './StyleProps.js';
import { TableRows } from './TableRows.js';
import { TableSetup } from './TableSetup.js';
import { Group } from './ui/primitives.js';
import { applyTemplate } from './table-templates.js';
import {
  addColumn,
  addFooterCell,
  addFooterRow,
  aggregateExpression,
  duplicateColumn,
  emptyStateValue,
  fitBodyRows,
  fitFooter,
  addBodyRow,
  resizeBodyRows,
  resizeColumns,
  MAX_BODY_ROWS,
  moveColumn,
  removeColumn,
  removeFooterCell,
  removeFooterRow,
  rowSpan,
  setColumnProperty,
  setFooterCell,
  widthValue,
  type AggregateName,
  type WidthMode,
} from './table-edit.js';

const ALIGNMENTS = ['start', 'center', 'end'] as const;
const AGGREGATES: readonly AggregateName[] = ['sum', 'avg', 'count', 'min', 'max'];
const COUNT_ROWS: JsonValue = { fn: 'count', args: [{ path: '$rows' }] };

function isWidthMode(value: string): value is WidthMode {
  return value === 'auto' || value === 'fixed' || value === 'percent';
}

function isAggregate(value: string): value is AggregateName {
  return AGGREGATES.some((name) => name === value);
}

function isEmptyMode(value: string): value is 'hide' | 'message' | 'showHeader' {
  return value === 'hide' || value === 'message' || value === 'showHeader';
}

function listOf(value: JsonValue | undefined): JsonValue[] {
  return Array.isArray(value) ? [...value] : [];
}

export function TableDesigner(props: { readonly entry: NodeEntry }): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.table;
  const state = useEditorState(ctx.editor);
  const { entry } = props;
  const columns = listOf(entry.node['columns']);
  const footer = listOf(entry.node['footer']);
  const bodyRows = listOf(entry.node['rows']);
  const headerStyle: JsonObject = isJsonObject(entry.node['headerStyle'])
    ? entry.node['headerStyle']
    : {};
  const rowScope = scopeFor(ctx.data, state.index, entry.id, 'row');
  const rowsScope = scopeFor(ctx.data, state.index, entry.id, 'rows');
  const selected =
    ctx.columnSelection?.tableId === entry.id ? ctx.columnSelection.columnId : undefined;
  const [aggregates, setAggregates] = useState<Readonly<Record<string, string>>>({});

  const run = (command: Command, coalesce?: string): void => {
    const result = ctx.editor.execute(
      command,
      coalesce === undefined ? {} : { coalesceKey: coalesce },
    );
    if (!result.ok) ctx.announce(`${ctx.messages.refused}: ${result.reason}`);
  };
  const target = { kind: 'node', id: entry.id } as const;
  const set = (key: string, value: JsonValue | undefined, coalesce?: string): void => {
    run({ kind: 'set', target, path: [key], value }, coalesce);
  };
  const setColumns = (next: readonly JsonValue[], coalesce?: string): void => {
    set('columns', [...next], coalesce);
  };
  const setBodyRows = (next: readonly JsonValue[], coalesce?: string): void => {
    set('rows', next.length === 0 ? undefined : [...next], coalesce);
  };
  const setFooter = (next: readonly JsonValue[], coalesce?: string): void => {
    set('footer', next.length === 0 ? undefined : [...next], coalesce);
  };
  const setColumn = (
    index: number,
    key: string,
    value: JsonValue | undefined,
    coalesce?: string,
  ): void => {
    setColumns(setColumnProperty(columns, index, key, value), coalesce);
  };

  const resize = (rowCount: number, columnCount: number): void => {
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
          value:
            rowCount === 0 && bodyRows.length === 0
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

  return (
    <div className="dsd-table-designer" data-testid="table-designer">
      <Group title={t.quickSetup}>
        <TableSetup
          columnCount={columns.length}
          rowCount={bodyRows.length}
          onResize={resize}
          onTemplate={(template, rowCount, columnCount) => {
            const patch = applyTemplate(
              template,
              { columns, rows: bodyRows },
              columnCount,
              rowCount,
            );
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
          }}
        />
      </Group>

      <Group title={t.headerRow}>
        <QuickStyle
          style={headerStyle}
          label={t.headerRow}
          prefix={`${entry.id}:headerStyle`}
          onChange={(next, coalesce) => {
            set('headerStyle', Object.keys(next).length === 0 ? undefined : next, coalesce);
          }}
        />
      </Group>

      <Group title={t.bodyRows}>
        <TableRows
          entryId={entry.id}
          columns={columns}
          rows={bodyRows}
          scope={rowsScope}
          onChange={setBodyRows}
        />
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly || bodyRows.length >= MAX_BODY_ROWS}
          onClick={() => {
            setBodyRows(addBodyRow(bodyRows, columns.length));
          }}
        >
          {t.addBodyRow}
        </button>
      </Group>

      <Group title={t.columns}>
        {columns.map((column, index) => {
          if (!isJsonObject(column)) return null;
          const id = typeof column['id'] === 'string' ? column['id'] : String(index);
          const n = String(index + 1);
          const width = column['width'];
          const mode =
            isJsonObject(width) && typeof width['mode'] === 'string' ? width['mode'] : 'auto';
          const cell = column['cell'];
          const visible = column['visible'];
          const style: JsonObject = isJsonObject(column['style']) ? column['style'] : {};
          const prefix = `${entry.id}:col:${id}`;
          return (
            <fieldset
              key={id}
              className="dsd-column"
              data-column={id}
              data-selected={selected === id ? 'true' : undefined}
            >
              <legend>{`${t.column} ${n}`}</legend>
              <button
                type="button"
                className="dsd-btn"
                aria-pressed={selected === id}
                aria-label={`${t.selectColumn} ${n}`}
                onClick={() => {
                  ctx.selectColumn(
                    selected === id ? undefined : { tableId: entry.id, columnId: id },
                  );
                }}
              >
                {t.selectColumn}
              </button>
              <Field
                spec={{ key: 'header', kind: 'text', required: true }}
                label={`${t.column} ${n} ${t.header}`}
                value={column['header']}
                disabled={ctx.readOnly}
                onCommit={(value) => {
                  setColumn(index, 'header', value ?? '', `${prefix}:header`);
                }}
              />
              {cell === undefined ? (
                <button
                  type="button"
                  className="dsd-btn"
                  disabled={ctx.readOnly}
                  aria-label={`${t.addCellContent} ${n}`}
                  onClick={() => {
                    setColumn(index, 'cell', { path: 'value' });
                  }}
                >
                  {t.addCellContent}
                </button>
              ) : (
                <ExpressionEditor
                  label={`${t.column} ${n} ${t.cell}`}
                  value={isExpr(cell) ? cell : null}
                  scope={rowScope}
                  purpose="text"
                  disabled={ctx.readOnly}
                  onChange={(next) => {
                    if (isJsonValue(next)) setColumn(index, 'cell', next, `${prefix}:cell`);
                  }}
                />
              )}
              <div className="dsd-trio">
                <label>
                  {t.widthMode}
                  <select
                    aria-label={`${t.column} ${n} ${t.widthMode}`}
                    value={mode}
                    disabled={ctx.readOnly}
                    onChange={(event) => {
                      if (isWidthMode(event.target.value)) {
                        setColumn(index, 'width', widthValue(event.target.value, width));
                      }
                    }}
                  >
                    <option value="auto">auto</option>
                    <option value="fixed">fixed</option>
                    <option value="percent">percent</option>
                  </select>
                </label>
                {mode === 'auto' ? null : (
                  <Field
                    spec={{ key: 'value', kind: 'number', min: 0.1, required: true }}
                    label={`${t.column} ${n} ${t.widthValue}`}
                    value={isJsonObject(width) ? width['value'] : undefined}
                    disabled={ctx.readOnly}
                    onCommit={(value) => {
                      if (isWidthMode(mode) && mode !== 'auto' && typeof value === 'number') {
                        setColumn(index, 'width', { mode, value }, `${prefix}:width`);
                      }
                    }}
                  />
                )}
                <label>
                  {t.align}
                  <select
                    aria-label={`${t.column} ${n} ${t.align}`}
                    value={typeof column['align'] === 'string' ? column['align'] : ''}
                    disabled={ctx.readOnly}
                    onChange={(event) => {
                      setColumn(
                        index,
                        'align',
                        event.target.value === '' ? undefined : event.target.value,
                      );
                    }}
                  >
                    <option value="">{t.alignNone}</option>
                    {ALIGNMENTS.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <details className="dsd-more" data-more-column={n}>
                <summary>{`${t.moreOptions} ${n}`}</summary>
                {visible === undefined ? (
                  <button
                    type="button"
                    className="dsd-btn"
                    disabled={ctx.readOnly}
                    aria-label={`${t.addVisible} ${n}`}
                    onClick={() => {
                      setColumn(index, 'visible', true);
                    }}
                  >
                    {t.addVisible}
                  </button>
                ) : (
                  <>
                    <ExpressionEditor
                      label={`${t.column} ${n} ${t.visible}`}
                      value={isExpr(visible) ? visible : null}
                      scope={rowsScope}
                      purpose="condition"
                      disabled={ctx.readOnly}
                      onChange={(next) => {
                        if (isJsonValue(next))
                          setColumn(index, 'visible', next, `${prefix}:visible`);
                      }}
                    />
                    <button
                      type="button"
                      className="dsd-btn"
                      disabled={ctx.readOnly}
                      aria-label={`${t.removeVisible} ${n}`}
                      onClick={() => {
                        setColumn(index, 'visible', undefined);
                      }}
                    >
                      {t.removeVisible}
                    </button>
                  </>
                )}
                <StyleProps
                  style={style}
                  label={`${t.column} ${n} ${t.style}`}
                  ordinal={n}
                  coalescePrefix={`${prefix}:style`}
                  onChange={(next, coalesce) => {
                    setColumn(
                      index,
                      'style',
                      Object.keys(next).length === 0 ? undefined : next,
                      coalesce,
                    );
                  }}
                />
                <QuickStyle
                  style={isJsonObject(column['headerStyle']) ? column['headerStyle'] : {}}
                  label={`${t.column} ${n} ${t.headerRow}`}
                  prefix={`${prefix}:headerStyle`}
                  onChange={(next, coalesce) => {
                    setColumn(
                      index,
                      'headerStyle',
                      Object.keys(next).length === 0 ? undefined : next,
                      coalesce,
                    );
                  }}
                />
              </details>
              <div className="dsd-column-actions">
                <button
                  type="button"
                  className="dsd-btn"
                  aria-label={`${t.moveUp} ${n}`}
                  disabled={ctx.readOnly || index === 0}
                  onClick={() => {
                    setColumns(moveColumn(columns, index, index - 1));
                  }}
                >
                  {t.moveUp}
                </button>{' '}
                <button
                  type="button"
                  className="dsd-btn"
                  aria-label={`${t.moveDown} ${n}`}
                  disabled={ctx.readOnly || index === columns.length - 1}
                  onClick={() => {
                    setColumns(moveColumn(columns, index, index + 1));
                  }}
                >
                  {t.moveDown}
                </button>{' '}
                <button
                  type="button"
                  className="dsd-btn"
                  aria-label={`${t.duplicate} ${n}`}
                  disabled={ctx.readOnly}
                  onClick={() => {
                    setColumns(duplicateColumn(columns, index));
                  }}
                >
                  {t.duplicate}
                </button>{' '}
                <button
                  type="button"
                  className="dsd-btn"
                  aria-label={`${t.remove} ${n}`}
                  disabled={ctx.readOnly || columns.length <= 1}
                  onClick={() => {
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
                          value:
                            bodyRows.length === 0 ? undefined : fitBodyRows(bodyRows, next.length),
                        },
                        {
                          kind: 'set',
                          target,
                          path: ['footer'],
                          value: footer.length === 0 ? undefined : fitFooter(footer, next.length),
                        },
                      ],
                    });
                  }}
                >
                  {t.remove}
                </button>
              </div>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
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
          }}
        >
          {t.addColumn}
        </button>
      </Group>

      <Group title={t.footer}>
        {footer.map((row, r) => {
          if (!isJsonObject(row)) return null;
          const cells = listOf(row['cells']);
          const rn = String(r + 1);
          return (
            <fieldset key={r} className="dsd-footer-row" data-footer-row={r}>
              <legend>{`${t.footerRow} ${rn}`}</legend>
              {cells.map((cellValue, c) => {
                if (!isJsonObject(cellValue)) return null;
                const cn = String(c + 1);
                const label = `${t.footerRow} ${rn} ${t.footerCell} ${cn}`;
                const calculation = cellValue['expr'] !== undefined;
                const key = `${rn}.${cn}`;
                return (
                  <div
                    key={c}
                    className="dsd-footer-cell"
                    data-footer-cell={`${String(r)}.${String(c)}`}
                  >
                    <label>
                      {label}
                      <select
                        aria-label={`${label} mode`}
                        value={calculation ? 'calculation' : 'text'}
                        disabled={ctx.readOnly}
                        onChange={(event) => {
                          setFooter(
                            setFooterCell(
                              footer,
                              r,
                              c,
                              event.target.value === 'calculation'
                                ? { text: undefined, expr: COUNT_ROWS }
                                : { expr: undefined, text: '' },
                            ),
                          );
                        }}
                      >
                        <option value="text">{t.cellText}</option>
                        <option value="calculation">{t.cellCalculation}</option>
                      </select>
                    </label>
                    {calculation ? (
                      <>
                        <ExpressionEditor
                          label={label}
                          value={isExpr(cellValue['expr']) ? cellValue['expr'] : null}
                          scope={rowsScope}
                          purpose="text"
                          disabled={ctx.readOnly}
                          onChange={(next) => {
                            if (isJsonValue(next)) {
                              setFooter(
                                setFooterCell(footer, r, c, { expr: next }),
                                `${entry.id}:footer:${key}`,
                              );
                            }
                          }}
                        />
                        <label>
                          {t.aggregate}
                          <select
                            aria-label={`${label} ${t.aggregate}`}
                            value={aggregates[key] ?? 'sum'}
                            onChange={(event) => {
                              setAggregates({ ...aggregates, [key]: event.target.value });
                            }}
                          >
                            {AGGREGATES.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {t.ofColumn}
                          <select
                            aria-label={`${label} ${t.ofColumn}`}
                            value=""
                            disabled={ctx.readOnly}
                            onChange={(event) => {
                              const chosen = columns.find(
                                (col) => isJsonObject(col) && col['id'] === event.target.value,
                              );
                              const name = aggregates[key] ?? 'sum';
                              if (chosen === undefined || !isAggregate(name)) return;
                              const expression = aggregateExpression(name, chosen);
                              if (isJsonValue(expression)) {
                                setFooter(setFooterCell(footer, r, c, { expr: expression }));
                              }
                            }}
                          >
                            <option value="">{t.applyAggregate}</option>
                            {columns.map((col, position) =>
                              isJsonObject(col) && typeof col['id'] === 'string' ? (
                                <option key={col['id']} value={col['id']}>
                                  {`${t.column} ${String(position + 1)}`}
                                </option>
                              ) : null,
                            )}
                          </select>
                        </label>
                      </>
                    ) : (
                      <Field
                        spec={{ key: 'text', kind: 'text', required: false }}
                        label={`${label} ${t.cellText}`}
                        value={cellValue['text']}
                        disabled={ctx.readOnly}
                        onCommit={(value) => {
                          setFooter(
                            setFooterCell(footer, r, c, { text: value ?? '' }),
                            `${entry.id}:footer:${key}`,
                          );
                        }}
                      />
                    )}
                    <Field
                      spec={{ key: 'span', kind: 'integer', min: 1, required: false }}
                      label={`${label} ${t.span}`}
                      value={cellValue['span']}
                      disabled={ctx.readOnly}
                      onCommit={(value) => {
                        setFooter(
                          setFooterCell(footer, r, c, { span: value }),
                          `${entry.id}:footer:${key}:span`,
                        );
                      }}
                    />
                    <label>
                      {t.align}
                      <select
                        aria-label={`${label} ${t.align}`}
                        value={typeof cellValue['align'] === 'string' ? cellValue['align'] : ''}
                        disabled={ctx.readOnly}
                        onChange={(event) => {
                          setFooter(
                            setFooterCell(footer, r, c, {
                              align: event.target.value === '' ? undefined : event.target.value,
                            }),
                          );
                        }}
                      >
                        <option value="">{t.alignNone}</option>
                        {ALIGNMENTS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="dsd-btn"
                      aria-label={`${t.removeFooterCell} ${rn}.${cn}`}
                      disabled={ctx.readOnly || cells.length <= 1}
                      onClick={() => {
                        setFooter(removeFooterCell(footer, r, c));
                      }}
                    >
                      {t.removeFooterCell}
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.addFooterCell} ${rn}`}
                disabled={ctx.readOnly || rowSpan(row) >= columns.length}
                onClick={() => {
                  setFooter(addFooterCell(footer, r, columns.length));
                }}
              >
                {t.addFooterCell}
              </button>{' '}
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.removeFooterRow} ${rn}`}
                disabled={ctx.readOnly}
                onClick={() => {
                  setFooter(removeFooterRow(footer, r));
                }}
              >
                {t.removeFooterRow}
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            setFooter(addFooterRow(footer));
          }}
        >
          {t.addFooterRow}
        </button>
      </Group>

      <Group title={t.options}>
        <label>
          <input
            type="checkbox"
            aria-label={t.repeatHeader}
            checked={entry.node['repeatHeader'] !== false}
            disabled={ctx.readOnly}
            onChange={(event) => {
              set('repeatHeader', event.target.checked);
            }}
          />
          {t.repeatHeader}
        </label>
        <label>
          <input
            type="checkbox"
            aria-label={t.zebra}
            checked={entry.node['zebra'] === true}
            disabled={ctx.readOnly}
            onChange={(event) => {
              set('zebra', event.target.checked);
            }}
          />
          {t.zebra}
        </label>
        <label>
          {t.rowBreak}
          <select
            aria-label={t.rowBreak}
            value={entry.node['rowBreak'] === 'auto' ? 'auto' : 'avoid'}
            disabled={ctx.readOnly}
            onChange={(event) => {
              set('rowBreak', event.target.value);
            }}
          >
            <option value="avoid">avoid</option>
            <option value="auto">auto</option>
          </select>
        </label>
        <label>
          {t.emptyStateMode}
          <select
            aria-label={t.emptyStateMode}
            value={
              isJsonObject(entry.node['emptyState']) &&
              typeof entry.node['emptyState']['mode'] === 'string'
                ? entry.node['emptyState']['mode']
                : 'showHeader'
            }
            disabled={ctx.readOnly}
            onChange={(event) => {
              if (isEmptyMode(event.target.value)) {
                const previous = entry.node['emptyState'];
                const text =
                  isJsonObject(previous) && typeof previous['text'] === 'string'
                    ? previous['text']
                    : undefined;
                set('emptyState', emptyStateValue(event.target.value, text));
              }
            }}
          >
            <option value="showHeader">showHeader</option>
            <option value="hide">hide</option>
            <option value="message">message</option>
          </select>
        </label>
        {isJsonObject(entry.node['emptyState']) &&
        entry.node['emptyState']['mode'] === 'message' ? (
          <Field
            spec={{ key: 'text', kind: 'text', required: false }}
            label={t.emptyStateText}
            value={entry.node['emptyState']['text']}
            disabled={ctx.readOnly}
            onCommit={(value) => {
              set(
                'emptyState',
                { mode: 'message', text: typeof value === 'string' ? value : '' },
                `${entry.id}:empty`,
              );
            }}
          />
        ) : null}
      </Group>
    </div>
  );
}
