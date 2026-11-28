import { useState } from 'react';
import { isFunctionName, isJsonValue, type JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { pathChoices, type NodeScope } from './data-context.js';
import { FUNCTION_DESCRIPTORS } from './descriptors.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { previewEnvironment, previewExpression } from './expression-preview.js';
import { Field } from './Field.js';
import {
  insertItem,
  moveItem,
  removeItem,
  replaceItem,
  setStyleProperty,
  summarizeSegment,
} from './list-edit.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { styleFields } from './schema-fields.js';

function useNodeSetter(
  entry: NodeEntry,
): (key: string, value: JsonValue | undefined, coalesce?: string) => void {
  const ctx = useDesigner();
  return (key, value, coalesce) => {
    const result = ctx.editor.execute(
      { kind: 'set', target: { kind: 'node', id: entry.id }, path: [key], value },
      coalesce === undefined ? {} : { coalesceKey: coalesce },
    );
    if (!result.ok) ctx.announce(`${ctx.messages.refused}: ${result.reason}`);
  };
}

function describeFunction(name: string): string {
  return isFunctionName(name) ? FUNCTION_DESCRIPTORS[name].label : name;
}

export function SegmentsEditor(props: {
  readonly entry: NodeEntry;
  readonly scope: NodeScope;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const set = useNodeSetter(props.entry);
  const [open, setOpen] = useState<number | undefined>(undefined);
  const raw = props.entry.node['content'];
  const content: readonly JsonValue[] = Array.isArray(raw) ? raw : [];
  const commit = (next: readonly JsonValue[], coalesce?: string): void => {
    set('content', [...next], coalesce);
  };
  return (
    <div className="dsd-segments" role="group" aria-label={t.segments}>
      <h3>{t.segments}</h3>
      <ol className="dsd-segment-list" aria-label={t.segments}>
        {content.map((segment, index) => {
          const summary = isExpr(segment) ? summarizeSegment(segment, describeFunction) : '?';
          return (
            <li key={index} data-segment={index}>
              <button
                type="button"
                className="dsd-btn dsd-chip"
                aria-expanded={open === index}
                aria-label={`${t.segment} ${String(index + 1)}: ${summary}`}
                onClick={() => {
                  setOpen(open === index ? undefined : index);
                }}
              >
                {summary}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.moveUp} ${String(index + 1)}`}
                disabled={ctx.readOnly || index === 0}
                onClick={() => {
                  commit(moveItem(content, index, index - 1));
                }}
              >
                {t.moveUp}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.moveDown} ${String(index + 1)}`}
                disabled={ctx.readOnly || index === content.length - 1}
                onClick={() => {
                  commit(moveItem(content, index, index + 1));
                }}
              >
                {t.moveDown}
              </button>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.remove} ${String(index + 1)}`}
                disabled={ctx.readOnly}
                onClick={() => {
                  setOpen(undefined);
                  commit(removeItem(content, index));
                }}
              >
                {t.remove}
              </button>
              {open === index && isExpr(segment) ? (
                <ExpressionEditor
                  label={`${t.segment} ${String(index + 1)}`}
                  value={segment}
                  scope={props.scope}
                  purpose="text"
                  disabled={ctx.readOnly}
                  onChange={(next) => {
                    if (isJsonValue(next)) {
                      commit(
                        replaceItem(content, index, next),
                        `${props.entry.id}:content.${String(index)}`,
                      );
                    }
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly}
        onClick={() => {
          commit(insertItem(content, 'Text'));
        }}
      >
        {t.addText}
      </button>{' '}
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly}
        onClick={() => {
          commit(insertItem(content, { path: pathChoices(props.scope)[0]?.path ?? 'value' }));
        }}
      >
        {t.addBinding}
      </button>
    </div>
  );
}

export function ConditionEditor(props: {
  readonly entry: NodeEntry;
  readonly scope: NodeScope;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const set = useNodeSetter(props.entry);
  const when = props.entry.node['when'];
  return (
    <div className="dsd-condition" role="group" aria-label={t.condition}>
      <h3>{t.condition}</h3>
      {when === undefined ? (
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            set('when', true);
          }}
        >
          {t.addCondition}
        </button>
      ) : (
        <>
          <ExpressionEditor
            label={t.condition}
            value={isExpr(when) ? when : null}
            scope={props.scope}
            purpose="condition"
            disabled={ctx.readOnly}
            onChange={(next) => {
              if (isJsonValue(next)) set('when', next, `${props.entry.id}:when`);
            }}
          />
          <button
            type="button"
            className="dsd-btn"
            disabled={ctx.readOnly}
            onClick={() => {
              set('when', undefined);
            }}
          >
            {t.removeCondition}
          </button>
        </>
      )}
    </div>
  );
}

export function StyleWhenEditor(props: {
  readonly entry: NodeEntry;
  readonly scope: NodeScope;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const set = useNodeSetter(props.entry);
  const raw = props.entry.node['styleWhen'];
  const list: readonly JsonValue[] = Array.isArray(raw) ? raw : [];
  const fields = styleFields();
  const commit = (next: readonly JsonValue[], coalesce?: string): void => {
    set('styleWhen', next.length === 0 ? undefined : [...next], coalesce);
  };
  return (
    <div className="dsd-style-when" role="group" aria-label={t.conditionalStyles}>
      <h3>{t.conditionalStyles}</h3>
      {list.map((item, index) => {
        const entry = isJsonObject(item) ? item : {};
        const style = isJsonObject(entry['style']) ? entry['style'] : {};
        const used = new Set(Object.keys(style));
        const free = fields.filter((field) => !used.has(field.key));
        const write = (
          when: JsonValue | undefined,
          nextStyle: typeof style,
          coalesce?: string,
        ): void => {
          commit(replaceItem(list, index, { when: when ?? true, style: nextStyle }), coalesce);
        };
        const when = entry['when'];
        return (
          <fieldset key={index} className="dsd-rule" data-rule={index}>
            <legend>{`${t.rule} ${String(index + 1)}`}</legend>
            <ExpressionEditor
              label={`${t.rule} ${String(index + 1)} ${t.condition}`}
              value={isExpr(when) ? when : null}
              scope={props.scope}
              purpose="condition"
              disabled={ctx.readOnly}
              onChange={(next) => {
                if (isJsonValue(next))
                  write(next, style, `${props.entry.id}:styleWhen.${String(index)}.when`);
              }}
            />
            {Object.keys(style).map((key) => {
              const spec = fields.find((field) => field.key === key);
              if (spec === undefined) return null;
              return (
                <div key={key} className="dsd-style-prop">
                  <Field
                    spec={spec}
                    label={`${t.rule} ${String(index + 1)} ${key}`}
                    value={style[key]}
                    disabled={ctx.readOnly}
                    onCommit={(value) => {
                      write(
                        when,
                        setStyleProperty(style, key, value),
                        `${props.entry.id}:styleWhen.${String(index)}.${key}`,
                      );
                    }}
                  />
                  <button
                    type="button"
                    className="dsd-btn"
                    aria-label={`${t.removeProperty} ${key} ${String(index + 1)}`}
                    disabled={ctx.readOnly}
                    onClick={() => {
                      write(when, setStyleProperty(style, key, undefined));
                    }}
                  >
                    {t.removeProperty}
                  </button>
                </div>
              );
            })}
            <select
              aria-label={`${t.addProperty} ${String(index + 1)}`}
              value=""
              disabled={ctx.readOnly || free.length === 0}
              onChange={(event) => {
                const spec = fields.find((field) => field.key === event.target.value);
                if (spec === undefined) return;
                write(
                  when,
                  setStyleProperty(style, spec.key, defaultFor(spec.key, spec.kind, spec.options)),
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
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${t.moveUp} ${t.rule} ${String(index + 1)}`}
              disabled={ctx.readOnly || index === 0}
              onClick={() => {
                commit(moveItem(list, index, index - 1));
              }}
            >
              {t.moveUp}
            </button>
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${t.moveDown} ${t.rule} ${String(index + 1)}`}
              disabled={ctx.readOnly || index === list.length - 1}
              onClick={() => {
                commit(moveItem(list, index, index + 1));
              }}
            >
              {t.moveDown}
            </button>
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${t.removeRule} ${String(index + 1)}`}
              disabled={ctx.readOnly}
              onClick={() => {
                commit(removeItem(list, index));
              }}
            >
              {t.removeRule}
            </button>
          </fieldset>
        );
      })}
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly}
        onClick={() => {
          commit(insertItem(list, { when: true, style: {} }));
        }}
      >
        {t.addRule}
      </button>
    </div>
  );
}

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

export function RepeaterTools(props: {
  readonly entry: NodeEntry;
  readonly scope: NodeScope;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.content;
  const source = props.entry.node['source'];
  const environment = previewEnvironment(ctx.editor.getState().document, ctx.formatters);
  const rows = isExpr(source)
    ? previewExpression(source, props.scope.data, {
        purpose: 'collection',
        policy: environment.policy,
        formatters: environment.formatters,
        limits: ctx.editor.limits,
      })
    : undefined;
  return (
    <div
      className="dsd-repeater"
      role="group"
      aria-label={ctx.messages.nodeTypes['repeater'] ?? 'repeater'}
    >
      <p data-testid="repeater-rows">
        {t.repeaterRows}:{' '}
        {rows === undefined ? '' : rows.state === 'unavailable' ? rows.binding : rows.text}
      </p>
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly}
        onClick={() => {
          const result = ctx.editor.execute({
            kind: 'insertType',
            container: { kind: 'node', id: props.entry.id, list: 'empty' },
            type: 'text',
          });
          ctx.announce(
            result.ok ? ctx.messages.inserted : `${ctx.messages.refused}: ${result.reason}`,
          );
        }}
      >
        {t.addEmptyText}
      </button>
    </div>
  );
}
