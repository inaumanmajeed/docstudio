import { useEffect, useId, useState } from 'react';
import { isJsonValue, type JsonValue } from '../core/index.js';
import { type NodeScope } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { parseFieldValue, type FieldSpec } from './schema-fields.js';

export function formatValue(value: JsonValue | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

export interface FieldProps {
  readonly spec: FieldSpec;
  readonly label: string;
  readonly value: JsonValue | undefined;
  readonly disabled: boolean;
  readonly title?: string;
  readonly scope?: NodeScope;
  readonly onCommit: (value: JsonValue | undefined) => void;
}

export function Field(props: FieldProps): React.JSX.Element {
  const { spec } = props;
  const shown = formatValue(props.value);
  const [draft, setDraft] = useState(shown);
  const [error, setError] = useState<string | undefined>(undefined);
  useEffect(() => {
    setDraft(shown);
    setError(undefined);
  }, [shown]);
  const id = useId();
  const change = (input: string): void => {
    setDraft(input);
    const parsed = parseFieldValue(spec, input);
    if (!parsed.ok) {
      setError(parsed.message);
      return;
    }
    setError(undefined);
    props.onCommit(parsed.value);
  };
  if (spec.expression === true && props.scope !== undefined) {
    return (
      <div className="dsd-field" title={props.title}>
        <span>{props.label}</span>
        <ExpressionEditor
          label={props.label}
          value={isExpr(props.value) ? props.value : null}
          scope={props.scope}
          purpose={spec.key === 'source' ? 'collection' : 'text'}
          disabled={props.disabled}
          onChange={(next) => {
            if (isJsonValue(next)) props.onCommit(next);
          }}
        />
      </div>
    );
  }
  let control: React.JSX.Element;
  if (spec.kind === 'select') {
    control = (
      <select
        id={id}
        value={draft}
        disabled={props.disabled}
        aria-invalid={error !== undefined}
        onChange={(event) => {
          change(event.target.value);
        }}
      >
        {spec.required ? null : <option value="" />}
        {spec.options?.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  } else if (spec.kind === 'boolean') {
    control = (
      <input
        id={id}
        type="checkbox"
        checked={draft === 'true'}
        disabled={props.disabled}
        onChange={(event) => {
          change(event.target.checked ? 'true' : 'false');
        }}
      />
    );
  } else if (spec.kind === 'json') {
    control = (
      <textarea
        id={id}
        rows={2}
        value={draft}
        disabled={props.disabled}
        aria-invalid={error !== undefined}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    );
  } else {
    control = (
      <input
        id={id}
        type="text"
        inputMode={spec.kind === 'number' || spec.kind === 'integer' ? 'decimal' : 'text'}
        value={draft}
        disabled={props.disabled}
        aria-invalid={error !== undefined}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    );
  }
  return (
    <div className="dsd-field" title={props.title}>
      <label htmlFor={id}>{props.label}</label>
      {control}
      {error === undefined ? null : (
        <span className="dsd-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
