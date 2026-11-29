import type { JsonObject, JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { Field } from './Field.js';
import { setStyleProperty } from './list-edit.js';
import { humanize } from './inspector-model.js';
import { styleFields } from './schema-fields.js';
import { Select } from './ui/Select.js';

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
  readonly hide?: ReadonlySet<string>;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const hidden = props.hide ?? new Set<string>();
  const fields = styleFields().filter((field) => !hidden.has(field.key));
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
      <Select
        label={`${t.addProperty} ${props.ordinal}`}
        value=""
        placeholder={t.addProperty}
        disabled={ctx.readOnly || free.length === 0}
        options={free.map((field) => ({ value: field.key, label: humanize(field.key) }))}
        onChange={(next) => {
          const spec = fields.find((field) => field.key === next);
          if (spec === undefined) return;
          props.onChange(
            setStyleProperty(props.style, spec.key, defaultFor(spec.key, spec.kind, spec.options)),
          );
        }}
      />
    </>
  );
}
