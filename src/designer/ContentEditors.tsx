import { useState } from 'react';
import { isFunctionName, isJsonValue, type JsonValue } from '../core/index.js';
import { useDesigner } from './context.js';
import { pathChoices, type NodeScope } from './data-context.js';
import { FUNCTION_DESCRIPTORS } from './descriptors.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { previewEnvironment, previewExpression } from './expression-preview.js';
import { insertItem, moveItem, removeItem, replaceItem, summarizeSegment } from './list-edit.js';
import { isJsonObject, type NodeEntry } from './model.js';
import { StyleProps } from './StyleProps.js';
import { IconButton } from './ui/primitives.js';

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
              <div className="dsd-segment-row">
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
                <IconButton
                  icon="arrowUp"
                  label={`${t.moveUp} ${String(index + 1)}`}
                  disabled={ctx.readOnly || index === 0}
                  onClick={() => {
                    commit(moveItem(content, index, index - 1));
                  }}
                />
                <IconButton
                  icon="arrowDown"
                  label={`${t.moveDown} ${String(index + 1)}`}
                  disabled={ctx.readOnly || index === content.length - 1}
                  onClick={() => {
                    commit(moveItem(content, index, index + 1));
                  }}
                />
                <IconButton
                  icon="x"
                  label={`${t.remove} ${String(index + 1)}`}
                  tone="danger"
                  disabled={ctx.readOnly}
                  onClick={() => {
                    setOpen(undefined);
                    commit(removeItem(content, index));
                  }}
                />
              </div>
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
      <div className="dsd-add-row">
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            commit(insertItem(content, 'Text'));
          }}
        >
          {t.addText}
        </button>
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
  const commit = (next: readonly JsonValue[], coalesce?: string): void => {
    set('styleWhen', next.length === 0 ? undefined : [...next], coalesce);
  };
  return (
    <div className="dsd-style-when" role="group" aria-label={t.conditionalStyles}>
      <h3>{t.conditionalStyles}</h3>
      {list.map((item, index) => {
        const entry = isJsonObject(item) ? item : {};
        const style = isJsonObject(entry['style']) ? entry['style'] : {};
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
            <StyleProps
              style={style}
              label={`${t.rule} ${String(index + 1)}`}
              ordinal={String(index + 1)}
              coalescePrefix={`${props.entry.id}.styleWhen.${String(index)}`}
              onChange={(nextStyle, coalesce) => {
                write(when, nextStyle, coalesce);
              }}
            />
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
