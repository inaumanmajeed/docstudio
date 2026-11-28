import {
  createBinder,
  createFormatterRegistry,
  DEFAULT_PLACEHOLDER,
  parseExpression,
  type Diagnostic,
  type Expr,
  type FormatterRegistry,
  type JsonValue,
  type Limits,
  type MissingPolicy,
  type Scope,
  type Value,
} from '../core/index.js';

import { isJsonObject } from './model.js';

export interface PreviewEnvironment {
  readonly policy: MissingPolicy;
  readonly formatters: FormatterRegistry;
}

export function previewEnvironment(
  document: JsonValue,
  formatters: FormatterRegistry | undefined,
): PreviewEnvironment {
  const config = isJsonObject(document) ? document['config'] : undefined;
  const settings = isJsonObject(config) ? config : {};
  const missing = settings['missingData'];
  const policy: MissingPolicy =
    missing === 'blank' || missing === 'warn' || missing === 'error' ? missing : 'placeholder';
  const locale = typeof settings['locale'] === 'string' ? settings['locale'] : 'en';
  return { policy, formatters: formatters ?? createFormatterRegistry({ locale }) };
}

export type PreviewPurpose = 'text' | 'condition' | 'value' | 'collection';

export interface PreviewOptions {
  readonly purpose: PreviewPurpose;
  readonly policy?: MissingPolicy;
  readonly placeholder?: string;
  readonly formatters?: FormatterRegistry;
  readonly limits?: Limits;
}

export type PreviewState = 'unavailable' | 'invalid' | 'ok' | 'failed';

export interface Preview {
  readonly state: PreviewState;
  readonly text: string;
  readonly valueType: string;
  readonly value: Value;
  readonly binding: string;
  readonly diagnostics: readonly Diagnostic[];
}

const NOTHING: Value = undefined;

function typeName(value: Value): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

export function summarize(value: Value, limit = 80): string {
  if (value === undefined) return 'undefined';
  const text = JSON.stringify(value);
  return text.length > limit ? `${text.slice(0, limit - 1)}...` : text;
}

export function previewExpression(
  expr: Expr,
  scope: Scope | undefined,
  options: PreviewOptions,
): Preview {
  const parsed = parseExpression(
    expr,
    options.limits === undefined ? {} : { limits: options.limits },
  );
  if (parsed.expression === undefined) {
    return {
      state: 'invalid',
      text: '',
      valueType: 'undefined',
      value: NOTHING,
      binding: 'invalid',
      diagnostics: parsed.diagnostics,
    };
  }
  if (scope === undefined) {
    return {
      state: 'unavailable',
      text: '',
      valueType: 'undefined',
      value: NOTHING,
      binding: 'no rows in the sample data',
      diagnostics: parsed.diagnostics,
    };
  }
  const binder = createBinder({
    policy: options.policy ?? 'placeholder',
    placeholder: options.placeholder ?? DEFAULT_PLACEHOLDER,
    ...(options.limits === undefined ? {} : { limits: options.limits }),
    ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
  });
  const value = binder.value(parsed.expression, scope);
  if (options.purpose === 'condition') {
    const truthy = binder.condition(parsed.expression, scope);
    const report = binder.report();
    return {
      state: report.diagnostics.some((d) => d.severity === 'error') ? 'failed' : 'ok',
      text: truthy ? 'true' : 'false',
      valueType: typeName(value),
      value,
      binding: truthy ? 'shown' : 'hidden',
      diagnostics: [...parsed.diagnostics, ...report.diagnostics],
    };
  }
  if (options.purpose === 'collection') {
    const collection = binder.bindCollection(parsed.expression, scope);
    const report = binder.report();
    const count = collection.items.length;
    return {
      state: collection.failed ? 'failed' : 'ok',
      text: `${String(count)} ${count === 1 ? 'row' : 'rows'}`,
      valueType:
        collection.state === 'present' || collection.state === 'empty' ? 'array' : typeName(value),
      value,
      binding: collection.state,
      diagnostics: [...parsed.diagnostics, ...report.diagnostics],
    };
  }
  const result = binder.bindText(parsed.expression, scope);
  const report = binder.report();
  return {
    state: result.failed ? 'failed' : 'ok',
    text: result.text,
    valueType: typeName(value),
    value,
    binding: result.state,
    diagnostics: [...parsed.diagnostics, ...report.diagnostics],
  };
}
