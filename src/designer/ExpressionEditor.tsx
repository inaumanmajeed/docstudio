import { useEffect, useState } from 'react';
import { isFunctionName, type Expr } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { ofScope, unknownPathIn, pathChoices, type NodeScope } from './data-context.js';
import {
  FUNCTION_DESCRIPTORS,
  FUNCTION_GROUPS,
  OF_FUNCTIONS,
  arityOf,
  functionsIn,
} from './descriptors.js';
import {
  addArg,
  defaultCall,
  exprAt,
  isExpr,
  kindOf,
  removeArg,
  replaceAt,
  setFallback,
  setFunction,
  setLiteral,
  setOf,
  setPath,
  unwrapCall,
  wrapInCall,
  type EditResult,
  type ExprAt,
  type ExprKind,
} from './expression-edit.js';
import {
  previewEnvironment,
  previewExpression,
  summarize,
  type PreviewPurpose,
} from './expression-preview.js';
import type { ExpressionMessages } from './messages.js';
import { FormatPanel } from './FormatPanel.js';
import { PathPicker } from './PathPicker.js';

type LiteralType = 'text' | 'number' | 'boolean' | 'empty';

function literalTypeOf(value: Expr | undefined): LiteralType {
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (value === null) return 'empty';
  return 'text';
}

function convertLiteral(
  value: Expr | undefined,
  to: LiteralType,
): null | boolean | number | string {
  switch (to) {
    case 'text':
      if (typeof value === 'string') return value;
      return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
    case 'number': {
      if (typeof value === 'number') return value;
      const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
      return Number.isFinite(parsed) ? parsed : 0;
    }
    case 'boolean':
      return typeof value === 'boolean' ? value : true;
    case 'empty':
      return null;
  }
}

interface NodeProps {
  readonly root: Expr;
  readonly at: ExprAt;
  readonly label: string;
  readonly scope: NodeScope;
  readonly purpose: PreviewPurpose;
  readonly disabled: boolean;
  readonly t: ExpressionMessages;
  readonly apply: (result: EditResult) => void;
}

function FunctionSelect(props: {
  readonly label: string;
  readonly value: string;
  readonly t: ExpressionMessages;
  readonly disabled: boolean;
  readonly placeholder?: string;
  readonly onPick: (name: string) => void;
}): React.JSX.Element {
  return (
    <select
      aria-label={props.label}
      value={props.value}
      disabled={props.disabled}
      onChange={(event) => {
        if (event.target.value !== '') props.onPick(event.target.value);
      }}
    >
      {props.placeholder === undefined ? null : <option value="">{props.placeholder}</option>}
      {FUNCTION_GROUPS.map((group) => (
        <optgroup key={group} label={props.t.groups[group] ?? group}>
          {functionsIn(group).map((name) => (
            <option key={name} value={name}>
              {FUNCTION_DESCRIPTORS[name].label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function NumberInput(props: {
  readonly label: string;
  readonly value: number;
  readonly disabled: boolean;
  readonly invalid: string;
  readonly onCommit: (value: number) => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState(String(props.value));
  const [error, setError] = useState(false);
  useEffect(() => {
    setDraft(String(props.value));
    setError(false);
  }, [props.value]);
  return (
    <>
      <input
        type="text"
        inputMode="decimal"
        aria-label={props.label}
        aria-invalid={error}
        value={draft}
        disabled={props.disabled}
        dir="ltr"
        onChange={(event) => {
          setDraft(event.target.value);
          const parsed = event.target.value.trim() === '' ? Number.NaN : Number(event.target.value);
          if (Number.isFinite(parsed)) {
            setError(false);
            props.onCommit(parsed);
          } else {
            setError(true);
          }
        }}
      />
      {error ? (
        <span className="dsd-error" role="alert">
          {props.invalid}
        </span>
      ) : null}
    </>
  );
}

function ExprNode(props: NodeProps): React.JSX.Element {
  const { root, at, label, scope, purpose, disabled, t, apply } = props;
  const expr = exprAt(root, at);
  const kind = kindOf(expr);

  const changeKind = (next: ExprKind): void => {
    if (next === kind) return;
    if (next === 'literal') apply(replaceAt(root, at, ''));
    else if (next === 'path') {
      apply(replaceAt(root, at, { path: pathChoices(scope)[0]?.path ?? 'value' }));
    } else {
      apply(
        replaceAt(
          root,
          at,
          defaultCall(purpose === 'condition' && at.length === 0 ? 'eq' : 'concat'),
        ),
      );
    }
  };

  return (
    <div className="dsd-expr-node">
      <select
        aria-label={`${label}: ${t.kind}`}
        value={kind}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'literal' || next === 'path' || next === 'call') changeKind(next);
        }}
      >
        <option value="literal">{t.literal}</option>
        <option value="path">{t.path}</option>
        <option value="call">{t.call}</option>
      </select>
      {kind === 'literal' ? (
        <>
          <select
            aria-label={`${label}: ${t.literalType}`}
            value={literalTypeOf(expr)}
            disabled={disabled}
            onChange={(event) => {
              const next = event.target.value;
              if (next === 'text' || next === 'number' || next === 'boolean' || next === 'empty') {
                apply(setLiteral(root, at, convertLiteral(expr, next)));
              }
            }}
          >
            <option value="text">{t.literalText}</option>
            <option value="number">{t.literalNumber}</option>
            <option value="boolean">{t.literalBoolean}</option>
            <option value="empty">{t.literalEmpty}</option>
          </select>
          {typeof expr === 'string' ? (
            <input
              type="text"
              aria-label={`${label}: ${t.literalText}`}
              value={expr}
              disabled={disabled}
              onChange={(event) => {
                apply(setLiteral(root, at, event.target.value));
              }}
            />
          ) : null}
          {typeof expr === 'number' ? (
            <NumberInput
              label={`${label}: ${t.literalNumber}`}
              value={expr}
              disabled={disabled}
              invalid={t.invalidNumber}
              onCommit={(value) => {
                apply(setLiteral(root, at, value));
              }}
            />
          ) : null}
          {typeof expr === 'boolean' ? (
            <select
              aria-label={`${label}: ${t.literalBoolean}`}
              value={expr ? 'yes' : 'no'}
              disabled={disabled}
              onChange={(event) => {
                apply(setLiteral(root, at, event.target.value === 'yes'));
              }}
            >
              <option value="yes">{t.yes}</option>
              <option value="no">{t.no}</option>
            </select>
          ) : null}
        </>
      ) : null}
      {kind === 'path' && typeof expr === 'object' && expr !== null && 'path' in expr ? (
        <>
          <PathPicker
            label={`${label}: ${t.path}`}
            value={expr.path}
            scope={scope}
            disabled={disabled}
            onCommit={(path) => {
              apply(setPath(root, at, path));
            }}
          />
          {unknownPathIn(expr, scope) ? (
            <span className="dsd-warn" role="status">
              {t.unknownPath}
            </span>
          ) : null}
          <label>
            <input
              type="checkbox"
              aria-label={`${label}: ${t.fallback}`}
              checked={expr.fallback !== undefined}
              disabled={disabled}
              onChange={(event) => {
                apply(setFallback(root, at, event.target.checked ? '' : undefined));
              }}
            />
            {t.fallback}
          </label>
          {expr.fallback !== undefined ? (
            <div className="dsd-expr-children">
              <ExprNode {...props} at={[...at, 'fallback']} label={`${label} ${t.fallbackValue}`} />
            </div>
          ) : null}
        </>
      ) : null}
      {kind === 'call' && typeof expr === 'object' && expr !== null && 'fn' in expr ? (
        <>
          <FunctionSelect
            label={`${label}: ${t.function}`}
            value={expr.fn}
            t={t}
            disabled={disabled}
            onPick={(name) => {
              apply(setFunction(root, at, name));
            }}
          />
          <small>{isFunctionName(expr.fn) ? FUNCTION_DESCRIPTORS[expr.fn].help : ''}</small>
          <div className="dsd-expr-children">
            {expr.args.map((_, index) => (
              <div key={index} className="dsd-expr-arg">
                <span>{`${t.argument} ${String(index + 1)}`}</span>
                <ExprNode
                  {...props}
                  at={[...at, index]}
                  label={`${label} ${t.argument} ${String(index + 1)}`}
                />
                <button
                  type="button"
                  className="dsd-btn"
                  aria-label={`${label}: ${t.removeArgument} ${String(index + 1)}`}
                  disabled={disabled || expr.args.length <= arityOf(expr.fn).min}
                  onClick={() => {
                    apply(removeArg(root, at, index));
                  }}
                >
                  {t.removeArgument}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="dsd-btn"
              aria-label={`${label}: ${t.addArgument}`}
              disabled={disabled || expr.args.length >= arityOf(expr.fn).max}
              onClick={() => {
                apply(addArg(root, at));
              }}
            >
              {t.addArgument}
            </button>
            {OF_FUNCTIONS.has(expr.fn) ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    aria-label={`${label}: ${t.perItem}`}
                    checked={expr.of !== undefined}
                    disabled={disabled}
                    onChange={(event) => {
                      apply(setOf(root, at, event.target.checked ? { path: 'value' } : undefined));
                    }}
                  />
                  {t.perItem}
                </label>
                {expr.of !== undefined ? (
                  <ExprNode
                    {...props}
                    at={[...at, 'of']}
                    label={`${label} ${t.perItem}`}
                    scope={ofScope(scope, expr.args[0] ?? null)}
                  />
                ) : null}
              </>
            ) : null}
          </div>
          <button
            type="button"
            className="dsd-btn"
            aria-label={`${label}: ${t.unwrap}`}
            disabled={disabled}
            onClick={() => {
              apply(unwrapCall(root, at));
            }}
          >
            {t.unwrap}
          </button>
        </>
      ) : null}
      <FunctionSelect
        label={`${label}: ${t.wrap}`}
        value=""
        t={t}
        disabled={disabled}
        placeholder={t.wrap}
        onPick={(name) => {
          apply(wrapInCall(root, at, name));
        }}
      />
    </div>
  );
}

function ExpressionPreview(props: {
  readonly expr: Expr;
  readonly scope: NodeScope;
  readonly purpose: PreviewPurpose;
  readonly t: ExpressionMessages;
}): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const environment = previewEnvironment(state.document, ctx.formatters);
  const result = previewExpression(props.expr, props.scope.data, {
    purpose: props.purpose,
    policy: environment.policy,
    formatters: environment.formatters,
    limits: ctx.editor.limits,
  });
  return (
    <div className="dsd-preview" role="group" aria-label={props.t.preview}>
      <div>
        {props.t.preview}:{' '}
        <output data-testid="expr-preview-text" dir="auto">
          {result.state === 'unavailable' ? result.binding : result.text}
        </output>
      </div>
      <div>
        {props.t.previewValue}:{' '}
        <code data-testid="expr-preview-value">{summarize(result.value)}</code>
      </div>
      <div>
        {props.t.previewType}: <span data-testid="expr-preview-type">{result.valueType}</span>
      </div>
      <div>
        {props.t.previewBinding}: <span data-testid="expr-preview-binding">{result.binding}</span>
      </div>
      {result.diagnostics.length > 0 ? (
        <div data-testid="expr-preview-diagnostics">
          {result.diagnostics.map((d) => d.code).join(', ')}
        </div>
      ) : null}
    </div>
  );
}

export interface ExpressionEditorProps {
  readonly label: string;
  readonly value: Expr;
  readonly scope: NodeScope;
  readonly purpose: PreviewPurpose;
  readonly disabled: boolean;
  readonly onChange: (next: Expr) => void;
}

export function ExpressionEditor(props: ExpressionEditorProps): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.expression;
  const [error, setError] = useState<string | undefined>(undefined);
  const [json, setJson] = useState<string | undefined>(undefined);
  const text = JSON.stringify(props.value);
  useEffect(() => {
    setJson((open) => (open === undefined ? undefined : JSON.stringify(props.value, null, 2)));
    setError(undefined);
  }, [text, props.value]);

  const apply = (result: EditResult): void => {
    if (result.ok) {
      setError(undefined);
      props.onChange(result.value);
    } else {
      setError(`${ctx.messages.refused}: ${result.reason}`);
    }
  };

  const applyJson = (): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json ?? '');
    } catch {
      setError(`${ctx.messages.refused}: ${t.invalidJson}`);
      return;
    }
    if (!isExpr(parsed)) {
      setError(`${ctx.messages.refused}: ${t.invalidJson}`);
      return;
    }
    apply(replaceAt(props.value, [], parsed));
  };

  return (
    <div className="dsd-expr" role="group" aria-label={props.label}>
      <ExprNode
        root={props.value}
        at={[]}
        label={props.label}
        scope={props.scope}
        purpose={props.purpose}
        disabled={props.disabled}
        t={t}
        apply={apply}
      />
      {error === undefined ? null : (
        <p className="dsd-error" role="alert">
          {error}
        </p>
      )}
      <FormatPanel
        label={props.label}
        value={props.value}
        disabled={props.disabled}
        onResult={(result) => {
          apply(result.ok ? replaceAt(props.value, [], result.value) : result);
        }}
      />
      <ExpressionPreview expr={props.value} scope={props.scope} purpose={props.purpose} t={t} />
      <button
        type="button"
        className="dsd-btn"
        aria-expanded={json !== undefined}
        onClick={() => {
          setJson(json === undefined ? JSON.stringify(props.value, null, 2) : undefined);
        }}
      >
        {json === undefined ? t.editJson : t.hideJson}
      </button>
      {json === undefined ? null : (
        <div>
          <textarea
            className="dsd-json"
            spellCheck={false}
            dir="ltr"
            aria-label={`${props.label}: JSON`}
            value={json}
            disabled={props.disabled}
            onChange={(event) => {
              setJson(event.target.value);
            }}
          />
          <button type="button" className="dsd-btn" disabled={props.disabled} onClick={applyJson}>
            {t.applyJson}
          </button>
        </div>
      )}
    </div>
  );
}
