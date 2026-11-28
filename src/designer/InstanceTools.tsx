import { useState } from 'react';
import { isJsonValue, parseComponentRef, type JsonObject, type JsonValue } from '../core/index.js';
import { propNames } from './component-info.js';
import { useDesigner } from './context.js';
import type { NodeScope } from './data-context.js';
import { ExpressionEditor } from './ExpressionEditor.js';
import { isExpr } from './expression-edit.js';
import { isJsonObject, type NodeEntry } from './model.js';

const PROP_NAME = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);

export function validPropName(name: string): boolean {
  return PROP_NAME.test(name) && !BLOCKED.has(name);
}

export function InstanceTools(props: {
  readonly entry: NodeEntry;
  readonly scope: NodeScope;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.library;
  const [custom, setCustom] = useState('');
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const ref = typeof props.entry.node['ref'] === 'string' ? props.entry.node['ref'] : '';
  const parsed = parseComponentRef(ref);
  const record =
    ctx.library === undefined || parsed.version === undefined
      ? undefined
      : ctx.library.get(parsed.name, parsed.version);
  const current: JsonObject = isJsonObject(props.entry.node['props'])
    ? props.entry.node['props']
    : {};
  const used = record === undefined ? [] : propNames(record.template);
  const suggestions = used.filter((name) => !Object.hasOwn(current, name));

  const commit = (next: JsonObject, coalesce?: string): void => {
    const result = ctx.editor.execute(
      { kind: 'set', target: { kind: 'node', id: props.entry.id }, path: ['props'], value: next },
      coalesce === undefined ? {} : { coalesceKey: coalesce },
    );
    if (!result.ok) ctx.announce(`${ctx.messages.refused}: ${result.reason}`);
  };
  const add = (name: string): void => {
    if (!validPropName(name)) {
      setProblem(`${ctx.messages.refused}: ${t.propName}`);
      return;
    }
    if (Object.hasOwn(current, name)) {
      setProblem(`${ctx.messages.refused}: ${name}`);
      return;
    }
    setProblem(undefined);
    setCustom('');
    commit({ ...current, [name]: '' });
  };

  return (
    <div className="dsd-instance" role="group" aria-label={t.instance} data-testid="instance-tools">
      <h3>{t.instance}</h3>
      <p data-testid="instance-ref">{`${t.pinned} ${ref}`}</p>
      {record === undefined ? null : <p className="dsd-muted">{record.notes}</p>}
      <h3>{t.props}</h3>
      {Object.keys(current).length === 0 && used.length === 0 ? <p>{t.noProps}</p> : null}
      {Object.keys(current).map((key) => {
        const value: JsonValue | undefined = current[key];
        return (
          <div key={key} className="dsd-prop" data-prop={key}>
            <span>{key}</span>
            <ExpressionEditor
              label={`${t.props} ${key}`}
              value={isExpr(value) ? value : null}
              scope={props.scope}
              purpose="text"
              disabled={ctx.readOnly}
              onChange={(next) => {
                if (isJsonValue(next))
                  commit({ ...current, [key]: next }, `${props.entry.id}:prop:${key}`);
              }}
            />
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${t.removeProp} ${key}`}
              disabled={ctx.readOnly}
              onClick={() => {
                const next: JsonObject = {};
                for (const [name, entry] of Object.entries(current))
                  if (name !== key) next[name] = entry;
                commit(next);
              }}
            >
              {t.removeProp}
            </button>
          </div>
        );
      })}
      {suggestions.length > 0 ? (
        <select
          aria-label={`${t.addProp}: ${t.used}`}
          value=""
          disabled={ctx.readOnly}
          onChange={(event) => {
            if (event.target.value !== '') add(event.target.value);
          }}
        >
          <option value="">{t.used}</option>
          {suggestions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      ) : null}
      <label>
        {t.propName}
        <input
          type="text"
          aria-label={t.propName}
          dir="ltr"
          value={custom}
          disabled={ctx.readOnly}
          onChange={(event) => {
            setCustom(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly || custom === ''}
        onClick={() => {
          add(custom);
        }}
      >
        {t.addProp}
      </button>
      {problem === undefined ? null : (
        <p className="dsd-error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
