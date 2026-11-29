import { useState } from 'react';
import { useDesigner } from './context.js';
import { MAX_BODY_ROWS, MAX_COLUMNS } from './table-edit.js';
import { TABLE_TEMPLATES, type TablePreview, type TableTemplate } from './table-templates.js';

function clampCount(text: string, min: number, max: number, fallback: number): number {
  const parsed = Number.parseInt(text, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

function Thumbnail(props: { readonly preview: TablePreview }): React.JSX.Element {
  const { preview } = props;
  const line = preview.lines ? '#98a2b3' : 'transparent';
  const rows = [0, 1, 2];
  return (
    <svg viewBox="0 0 60 40" width="60" height="40" aria-hidden="true" focusable="false">
      <rect
        x="1"
        y="1"
        width="58"
        height="9"
        fill={preview.header}
        stroke={line}
        strokeWidth="0.8"
      />
      <rect x="6" y="4.5" width="14" height="2" rx="1" fill={preview.headerText} />
      <rect x="26" y="4.5" width="14" height="2" rx="1" fill={preview.headerText} />
      <rect x="44" y="4.5" width="10" height="2" rx="1" fill={preview.headerText} />
      {rows.map((row) => (
        <g key={row}>
          <rect
            x="1"
            y={10 + row * 8}
            width="58"
            height="8"
            fill={preview.stripe && row % 2 === 1 ? '#eaecf0' : '#ffffff'}
            stroke={line}
            strokeWidth="0.8"
          />
          <rect x="6" y={13.5 + row * 8} width="12" height="1.6" rx="0.8" fill="#98a2b3" />
          <rect x="26" y={13.5 + row * 8} width="10" height="1.6" rx="0.8" fill="#98a2b3" />
          <rect x="44" y={13.5 + row * 8} width="8" height="1.6" rx="0.8" fill="#98a2b3" />
        </g>
      ))}
      {preview.footer ? (
        <rect
          x="1"
          y="34"
          width="58"
          height="5"
          fill="#f2f4f7"
          stroke="#98a2b3"
          strokeWidth="0.8"
        />
      ) : null}
    </svg>
  );
}

export function TableSetup(props: {
  readonly columnCount: number;
  readonly rowCount: number;
  readonly onResize: (rows: number, columns: number) => void;
  readonly onTemplate: (template: TableTemplate, rows: number, columns: number) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.table;
  const [rowText, setRowText] = useState<string | undefined>(undefined);
  const [columnText, setColumnText] = useState<string | undefined>(undefined);
  const rows = clampCount(rowText ?? String(props.rowCount), 0, MAX_BODY_ROWS, props.rowCount);
  const columns = clampCount(
    columnText ?? String(props.columnCount),
    1,
    MAX_COLUMNS,
    props.columnCount,
  );
  const edited = rowText !== undefined || columnText !== undefined;
  const reset = (): void => {
    setRowText(undefined);
    setColumnText(undefined);
  };
  return (
    <div className="dsd-setup" data-testid="table-setup">
      <div className="dsd-setup-size">
        <div className="dsd-field">
          <label htmlFor="dsd-table-rows">{t.rowCount}</label>
          <input
            id="dsd-table-rows"
            type="number"
            min={0}
            max={MAX_BODY_ROWS}
            value={rowText ?? String(props.rowCount)}
            disabled={ctx.readOnly}
            onChange={(event) => {
              setRowText(event.target.value);
            }}
          />
        </div>
        <div className="dsd-field">
          <label htmlFor="dsd-table-columns">{t.columnCount}</label>
          <input
            id="dsd-table-columns"
            type="number"
            min={1}
            max={MAX_COLUMNS}
            value={columnText ?? String(props.columnCount)}
            disabled={ctx.readOnly}
            onChange={(event) => {
              setColumnText(event.target.value);
            }}
          />
        </div>
        <button
          type="button"
          className="dsd-btn dsd-primary"
          disabled={ctx.readOnly || !edited}
          onClick={() => {
            props.onResize(rows, columns);
            reset();
          }}
        >
          {t.applySize}
        </button>
      </div>
      <div className="dsd-templates" role="group" aria-label={t.templates}>
        {TABLE_TEMPLATES.map((template) => {
          const name = t.templateNames[template.id] ?? template.id;
          return (
            <button
              key={template.id}
              type="button"
              className="dsd-template"
              disabled={ctx.readOnly}
              aria-label={`${t.templateApply} ${name}`}
              title={t.templateHints[template.id] ?? ''}
              data-template={template.id}
              onClick={() => {
                props.onTemplate(
                  template,
                  edited ? rows : template.data ? 0 : Math.max(props.rowCount, template.rows),
                  edited ? columns : Math.max(props.columnCount, template.columns),
                );
                reset();
              }}
            >
              <Thumbnail preview={template.preview} />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
