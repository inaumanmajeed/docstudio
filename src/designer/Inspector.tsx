import { useEffect, useId, useState } from 'react';
import { isJsonValue, type JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { scopeFor, type NodeScope } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { isJsonObject } from './model.js';
import { typeLabel } from './messages.js';
import {
  frameFields,
  nodeFields,
  parseFieldValue,
  sizeFields,
  styleFields,
  templateFields,
  type FieldSpec,
} from './schema-fields.js';

export function formatValue(value: JsonValue | undefined): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

interface FieldProps {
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
          purpose="text"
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

function valueAt(root: JsonValue | undefined, path: readonly string[]): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of path) {
    if (!isJsonObject(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

const REGIONS = ['header', 'footer'] as const;
const REGION_HEIGHT: FieldSpec = { key: 'height', kind: 'number', required: true, min: 0 };

export function Inspector(): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const state = useEditorState(editor);
  const id = state.selection.length === 1 ? state.selection[0] : undefined;
  const entry = id === undefined ? undefined : state.index.entries.get(id);

  if (entry === undefined) {
    return (
      <section className="dsd-panel" aria-label={messages.inspector}>
        <h2>{messages.inspector}</h2>
        <p>{messages.noSelection}</p>
        <h3>{messages.page}</h3>
        {templateFields().map(({ path, spec }) => {
          const locked = ctx.locks.isLocked(path.slice(path[0] === 'config' ? 1 : 0));
          return (
            <Field
              key={path.join('.')}
              spec={spec}
              label={path.slice(-1).join('')}
              value={valueAt(state.document, path)}
              disabled={ctx.readOnly || locked}
              {...(locked ? { title: messages.locked } : {})}
              onCommit={(value) => {
                const result = editor.execute(
                  { kind: 'set', target: { kind: 'template' }, path, value },
                  { coalesceKey: `template:${path.join('.')}` },
                );
                if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
              }}
            />
          );
        })}
        {REGIONS.some((region) => isJsonObject(valueAt(state.document, ['page', region]))) ? (
          <h3>{messages.regions}</h3>
        ) : null}
        {REGIONS.filter((region) => isJsonObject(valueAt(state.document, ['page', region]))).map(
          (region) => {
            const path = ['page', region, 'height'];
            return (
              <Field
                key={path.join('.')}
                spec={REGION_HEIGHT}
                label={`${region} height`}
                value={valueAt(state.document, path)}
                disabled={ctx.readOnly}
                onCommit={(value) => {
                  const result = editor.execute(
                    { kind: 'set', target: { kind: 'template' }, path, value },
                    { coalesceKey: `template:${path.join('.')}` },
                  );
                  if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
                }}
              />
            );
          },
        )}
      </section>
    );
  }

  const target = { kind: 'node', id: entry.id } as const;
  const frameOwner =
    entry.container.kind === 'node' &&
    entry.container.list === 'children' &&
    state.index.entries.get(entry.container.id)?.type === 'fixed';
  const nodeScope = scopeFor(ctx.data, state.index, entry.id);
  const section = (
    title: string,
    path: readonly string[],
    specs: readonly FieldSpec[],
  ): React.JSX.Element => (
    <div>
      <h3>{title}</h3>
      {specs.map((spec) => {
        const full = [...path, spec.key];
        return (
          <Field
            key={full.join('.')}
            spec={spec}
            label={spec.key}
            value={valueAt(entry.node, full)}
            disabled={ctx.readOnly}
            scope={nodeScope}
            onCommit={(value) => {
              const result = editor.execute(
                { kind: 'set', target, path: full, value },
                { coalesceKey: `${entry.id}:${full.join('.')}` },
              );
              if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
            }}
          />
        );
      })}
    </div>
  );
  const run = (command: Parameters<typeof editor.execute>[0]): void => {
    const result = editor.execute(command);
    if (!result.ok) ctx.announce(`${messages.refused}: ${result.reason}`);
  };
  const nameSpec: FieldSpec = { key: 'name', kind: 'text', required: false };
  return (
    <section className="dsd-panel" aria-label={messages.inspector}>
      <h2>{messages.inspector}</h2>
      <p>
        <strong>{typeLabel(messages, entry.type)}</strong> <code>{entry.id}</code>
      </p>
      <div>
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            run({ kind: 'duplicate', id: entry.id });
          }}
        >
          {messages.duplicate}
        </button>{' '}
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            run({ kind: 'delete', ids: [entry.id] });
          }}
        >
          {messages.delete}
        </button>{' '}
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly || frameOwner}
          onClick={() => {
            run({ kind: 'wrap', ids: [entry.id], type: 'stack' });
          }}
        >
          {messages.wrap}
        </button>{' '}
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly || frameOwner || !Array.isArray(entry.node['children'])}
          onClick={() => {
            run({ kind: 'unwrap', id: entry.id });
          }}
        >
          {messages.unwrap}
        </button>
      </div>
      {section(messages.name, [], [nameSpec])}
      {section(messages.properties, [], nodeFields(entry.type))}
      {section(messages.size, [], sizeFields())}
      {frameOwner ? section(messages.frame, ['frame'], frameFields()) : null}
      {section(messages.style, ['style'], styleFields())}
    </section>
  );
}
