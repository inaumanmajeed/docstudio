import type { JsonObject, JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import { setStyleProperty } from './list-edit.js';
import { styleFields } from './schema-fields.js';

const STYLE_DEFAULTS: Readonly<Record<string, JsonValue>> = {
  fontSize: 10,
  lineHeight: 1.2,
  letterSpacing: 0,
  opacity: 1,
  padding: 0,
  margin: 0,
  border: { width: 0.3, style: 'solid' },
  fontFamily: 'sans-serif',
};

function defaultFor(key: string, kind: string, options: readonly string[] | undefined): JsonValue {
  const known = STYLE_DEFAULTS[key];
  if (known !== undefined) return known;
  if (options !== undefined && options[0] !== undefined) return options[0];
  switch (kind) {
    case 'number':
    case 'integer':
      return 1;
    case 'boolean':
      return true;
    case 'color':
      return '#000000';
    default:
      return '';
  }
}

export function StyleProps(props: {
  readonly style: JsonObject;
  readonly label: string;
  readonly ordinal: string;
  readonly coalescePrefix: string;
  readonly onChange: (next: JsonObject, coalesce?: string) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const fields = styleFields();
  const used = new Set(Object.keys(props.style));
  const free = fields.filter((field) => !used.has(field.key));
  return (
    <>
      {Object.keys(props.style).map((key) => {
        const spec = fields.find((field) => field.key === key);
        if (spec === undefined) return null;
        return (
          <div key={key} className="dsd-style-prop">
            <Field
              spec={spec}
              label={`${props.label} ${key}`}
              value={props.style[key]}
              disabled={ctx.readOnly}
              onCommit={(value) => {
                props.onChange(
                  setStyleProperty(props.style, key, value),
                  `${props.coalescePrefix}.${key}`,
                );
              }}
            />
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${t.removeProperty} ${key} ${props.ordinal}`}
              disabled={ctx.readOnly}
              onClick={() => {
                props.onChange(setStyleProperty(props.style, key, undefined));
              }}
            >
              {t.removeProperty}
            </button>
          </div>
        );
      })}
      <select
        aria-label={`${t.addProperty} ${props.ordinal}`}
        value=""
        disabled={ctx.readOnly || free.length === 0}
        onChange={(event) => {
          const spec = fields.find((field) => field.key === event.target.value);
          if (spec === undefined) return;
          props.onChange(
            setStyleProperty(props.style, spec.key, defaultFor(spec.key, spec.kind, spec.options)),
          );
        }}
      >
        <option value="">{t.addProperty}</option>
        {free.map((field) => (
          <option key={field.key} value={field.key}>
            {field.key}
          </option>
        ))}
      </select>
    </>
  );
}
