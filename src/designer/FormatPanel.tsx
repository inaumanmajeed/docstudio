import { useEffect, useState } from 'react';
import type { Expr } from '../core/index.js';
import { useDesigner } from './context.js';
import {
  BUILTIN_FORMATTER_DESCRIPTORS,
  describeFormatter,
  type FormatOption,
  type FormatterDescriptor,
} from './descriptors.js';
import {
  applyFormat,
  changeFormatter,
  parseFormatCall,
  removeFormat,
  setFormatOption,
  type FormatResult,
} from './formatting.js';

function OptionInput(props: {
  readonly label: string;
  readonly option: FormatOption;
  readonly value: Expr | undefined;
  readonly disabled: boolean;
  readonly onCommit: (value: Expr | undefined) => void;
  readonly problem: string | undefined;
}): React.JSX.Element {
  const shown =
    typeof props.value === 'string' || typeof props.value === 'number' ? String(props.value) : '';
  const [draft, setDraft] = useState(shown);
  useEffect(() => {
    setDraft(shown);
  }, [shown]);
  if (props.option.kind === 'select') {
    return (
      <select
        aria-label={props.label}
        value={
          shown === ''
            ? props.option.fallback === undefined
              ? ''
              : String(props.option.fallback)
            : shown
        }
        disabled={props.disabled}
        onChange={(event) => {
          props.onCommit(event.target.value);
        }}
      >
        {(props.option.options ?? []).map((entry) => (
          <option key={entry} value={entry}>
            {entry}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      type="text"
      aria-label={props.label}
      aria-invalid={props.problem !== undefined}
      inputMode={props.option.kind === 'integer' ? 'numeric' : 'text'}
      dir="ltr"
      value={draft}
      disabled={props.disabled}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        if (text === '') {
          props.onCommit(undefined);
        } else if (props.option.kind === 'integer') {
          props.onCommit(Number(text));
        } else {
          props.onCommit(text);
        }
      }}
    />
  );
}

export function FormatPanel(props: {
  readonly label: string;
  readonly value: Expr;
  readonly disabled: boolean;
  readonly onResult: (result: FormatResult) => void;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.expression;
  const descriptors: readonly FormatterDescriptor[] = [
    ...BUILTIN_FORMATTER_DESCRIPTORS,
    ...ctx.formatterDescriptors,
  ];
  const call = parseFormatCall(props.value);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const report = (result: FormatResult): void => {
    setProblem(result.ok ? undefined : result.reason);
    props.onResult(result);
  };
  if (call === undefined) {
    return (
      <div className="dsd-format">
        <select
          aria-label={`${props.label}: ${t.formatAs}`}
          value=""
          disabled={props.disabled}
          onChange={(event) => {
            const chosen = descriptors.find((entry) => entry.name === event.target.value);
            if (chosen !== undefined) report(applyFormat(props.value, chosen));
          }}
        >
          <option value="">{t.formatAs}</option>
          {descriptors.map((entry) => (
            <option key={entry.name} value={entry.name}>
              {entry.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  const descriptor = describeFormatter(call.name, ctx.formatterDescriptors);
  return (
    <div className="dsd-format" role="group" aria-label={`${props.label}: ${t.formatter}`}>
      <select
        aria-label={`${props.label}: ${t.formatter}`}
        value={call.name}
        disabled={props.disabled}
        onChange={(event) => {
          const chosen = descriptors.find((entry) => entry.name === event.target.value);
          if (chosen !== undefined) report(changeFormatter(call, chosen));
        }}
      >
        {descriptor === undefined ? <option value={call.name}>{call.name}</option> : null}
        {descriptors.map((entry) => (
          <option key={entry.name} value={entry.name}>
            {entry.label}
          </option>
        ))}
      </select>
      {descriptor === undefined ? (
        <small>{t.noDescriptor}</small>
      ) : (
        descriptor.options.map((option, position) => (
          <label key={option.key}>
            {option.label}
            <OptionInput
              label={`${props.label}: ${option.label}`}
              option={option}
              value={call.options[position]}
              disabled={props.disabled}
              problem={problem}
              onCommit={(value) => {
                report(setFormatOption(call, descriptor, option.key, value));
              }}
            />
          </label>
        ))
      )}
      <button
        type="button"
        className="dsd-btn"
        disabled={props.disabled}
        aria-label={`${props.label}: ${t.removeFormat}`}
        onClick={() => {
          props.onResult({ ok: true, value: removeFormat(call) });
        }}
      >
        {t.removeFormat}
      </button>
    </div>
  );
}
