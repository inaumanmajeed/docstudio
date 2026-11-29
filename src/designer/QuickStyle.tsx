import type { JsonObject, JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import { setStyleProperty } from './list-edit.js';
import { styleFields, type FieldSpec } from './schema-fields.js';
import { StyleProps } from './StyleProps.js';

const ALIGN_SPEC: FieldSpec = {
  key: 'textAlign',
  kind: 'select',
  required: false,
  options: ['start', 'center', 'end'],
};

export function QuickStyle(props: {
  readonly style: JsonObject;
  readonly label: string;
  readonly prefix: string;
  readonly onChange: (next: JsonObject, coalesce?: string) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.table;
  const fields = styleFields();
  const spec = (key: string, fallback: FieldSpec): FieldSpec =>
    fields.find((field) => field.key === key) ?? fallback;
  const set = (key: string, value: JsonValue | undefined, coalesce?: string): void => {
    props.onChange(setStyleProperty(props.style, key, value), coalesce);
  };
  const field = (key: string, label: string, fallback: FieldSpec): React.JSX.Element => (
    <Field
      spec={spec(key, fallback)}
      label={label}
      value={props.style[key]}
      disabled={ctx.readOnly}
      onCommit={(value) => {
        set(key, value, `${props.prefix}:${key}`);
      }}
    />
  );
  return (
    <div className="dsd-quick" role="group" aria-label={props.label}>
      <div className="dsd-quick-toggles">
        <label className="dsd-check">
          <input
            type="checkbox"
            checked={props.style['fontWeight'] === 'bold'}
            disabled={ctx.readOnly}
            onChange={(event) => {
              set('fontWeight', event.target.checked ? 'bold' : undefined);
            }}
          />
          {t.bold}
        </label>
        <label className="dsd-check">
          <input
            type="checkbox"
            checked={props.style['fontStyle'] === 'italic'}
            disabled={ctx.readOnly}
            onChange={(event) => {
              set('fontStyle', event.target.checked ? 'italic' : undefined);
            }}
          />
          {t.italic}
        </label>
      </div>
      <div className="dsd-quick-grid">
        {field('color', t.textColor, { key: 'color', kind: 'color', required: false })}
        {field('background', t.background, { key: 'background', kind: 'color', required: false })}
        {field('fontSize', t.fontSize, { key: 'fontSize', kind: 'number', required: false })}
        {field('textAlign', t.align, ALIGN_SPEC)}
      </div>
      <details className="dsd-more">
        <summary>{t.allStyleProperties}</summary>
        <StyleProps
          style={props.style}
          label={props.label}
          ordinal=""
          coalescePrefix={`${props.prefix}:all`}
          onChange={props.onChange}
        />
      </details>
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly || Object.keys(props.style).length === 0}
        onClick={() => {
          props.onChange({});
        }}
      >
        {t.clearFormat}
      </button>
    </div>
  );
}
