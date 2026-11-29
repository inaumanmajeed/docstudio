import { useState } from 'react';
import type { JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import {
  ConditionEditor,
  RepeaterTools,
  SegmentsEditor,
  StyleWhenEditor,
} from './ContentEditors.js';
import { scopeFor } from './data-context.js';
import { Field } from './Field.js';
import { InstanceTools } from './InstanceTools.js';
import { TableDesigner } from './TableDesigner.js';
import { isJsonObject } from './model.js';
import { Icon, typeIcon } from './ui/icons.js';
import { Group } from './ui/primitives.js';
import { typeLabel } from './messages.js';
import {
  frameFields,
  nodeFields,
  sizeFields,
  styleFields,
  templateFields,
  type FieldSpec,
} from './schema-fields.js';

function valueAt(root: JsonValue | undefined, path: readonly string[]): JsonValue | undefined {
  let current: JsonValue | undefined = root;
  for (const key of path) {
    if (!isJsonObject(current) || !Object.hasOwn(current, key)) return undefined;
    current = current[key];
  }
  return current;
}

const TABLE_OWN_KEYS: ReadonlySet<string> = new Set([
  'columns',
  'rows',
  'headerStyle',
  'footer',
  'repeatHeader',
  'zebra',
  'rowBreak',
  'emptyState',
]);
const REGIONS = ['header', 'footer'] as const;
const REGION_HEIGHT: FieldSpec = { key: 'height', kind: 'number', required: true, min: 0 };

export { Field, formatValue } from './Field.js';

export function Inspector(): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const state = useEditorState(editor);
  const id = state.selection.length === 1 ? state.selection[0] : undefined;
  const entry = id === undefined ? undefined : state.index.entries.get(id);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const acc = (key: string, title: string, body: React.ReactNode): React.JSX.Element => (
    <Group
      title={title}
      open={!closed.has(key)}
      onToggle={() => {
        setClosed((previous) => {
          const next = new Set(previous);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        });
      }}
    >
      {body}
    </Group>
  );

  if (entry === undefined) {
    return (
      <section className="dsd-panel" aria-label={messages.inspector}>
        <h2>{messages.inspector}</h2>
        <p>{messages.noSelection}</p>
        {acc(
          'page',
          messages.page,
          <>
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
          </>,
        )}
        {REGIONS.some((region) => isJsonObject(valueAt(state.document, ['page', region])))
          ? acc(
              'regions',
              messages.regions,
              <>
                {REGIONS.filter((region) =>
                  isJsonObject(valueAt(state.document, ['page', region])),
                ).map((region) => {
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
                })}
              </>,
            )
          : null}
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
    <div aria-label={title}>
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
  const hasContent = ['text', 'component', 'table', 'repeater'].includes(entry.type);
  const nameSpec: FieldSpec = { key: 'name', kind: 'text', required: false };
  const contentGroup = hasContent
    ? acc(
        'content',
        messages.ui.groupContent,
        <>
          {entry.type === 'text' ? <SegmentsEditor entry={entry} scope={nodeScope} /> : null}
          {entry.type === 'component' ? <InstanceTools entry={entry} scope={nodeScope} /> : null}
          {entry.type === 'table' ? <TableDesigner entry={entry} /> : null}
          {entry.type === 'repeater' ? <RepeaterTools entry={entry} scope={nodeScope} /> : null}
        </>,
      )
    : null;
  const propertiesGroup = acc(
    'properties',
    messages.properties,
    <>
      {section(messages.name, [], [nameSpec])}
      {section(
        messages.properties,
        [],
        nodeFields(entry.type).filter(
          (field) =>
            !(entry.type === 'text' && field.key === 'content') &&
            !(entry.type === 'table' && TABLE_OWN_KEYS.has(field.key)),
        ),
      )}
      {entry.type === 'slot'
        ? section(messages.properties, [], [{ key: 'slot', kind: 'text', required: true }])
        : null}
    </>,
  );
  return (
    <section className="dsd-panel" aria-label={messages.inspector}>
      <h2>{messages.inspector}</h2>
      <div className="dsd-identity">
        <Icon name={typeIcon(entry.type)} size={18} />
        <strong>{typeLabel(messages, entry.type)}</strong>
        <code>{entry.id}</code>
        <span className="dsd-chip-tag" data-position={frameOwner ? 'fixed' : 'flow'}>
          {frameOwner ? messages.ui.fixedPosition : messages.ui.flowPosition}
        </span>
      </div>
      <div className="dsd-actions">
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            run({ kind: 'duplicate', id: entry.id });
          }}
        >
          {messages.duplicate}
        </button>
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly}
          onClick={() => {
            run({ kind: 'delete', ids: [entry.id] });
          }}
        >
          {messages.delete}
        </button>
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly || frameOwner}
          onClick={() => {
            run({ kind: 'wrap', ids: [entry.id], type: 'stack' });
          }}
        >
          {messages.wrap}
        </button>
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
      {entry.type === 'text' ? (
        <>
          {contentGroup}
          {propertiesGroup}
        </>
      ) : (
        <>
          {propertiesGroup}
          {contentGroup}
        </>
      )}
      {acc(
        'layout',
        messages.ui.groupLayout,
        <>
          {section(messages.size, [], sizeFields())}
          {frameOwner ? section(messages.frame, ['frame'], frameFields()) : null}
        </>,
      )}
      {acc('style', messages.style, section(messages.style, ['style'], styleFields()))}
      {acc(
        'logic',
        messages.ui.groupLogic,
        <>
          <ConditionEditor entry={entry} scope={nodeScope} />
          <StyleWhenEditor entry={entry} scope={nodeScope} />
        </>,
      )}
    </section>
  );
}
