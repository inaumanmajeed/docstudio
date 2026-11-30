import { useEffect, useState } from 'react';
import { isJsonValue, validateTemplate, type Diagnostic, type JsonValue } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { DiagnosticList } from './Problems.js';

export type ApplyOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string; readonly diagnostics: readonly Diagnostic[] };

export function parseJsonText(
  text: string,
): { readonly ok: true; readonly value: JsonValue } | { readonly ok: false } {
  try {
    const value: unknown = JSON.parse(text);
    return isJsonValue(value) ? { ok: true, value } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export function JsonView(): React.JSX.Element {
  const ctx = useDesigner();
  const { editor, messages } = ctx;
  const state = useEditorState(editor);
  const formatted = JSON.stringify(state.document, null, 2);
  const [draft, setDraft] = useState(formatted);
  const [outcome, setOutcome] = useState<ApplyOutcome | undefined>(undefined);
  useEffect(() => {
    setDraft(formatted);
    setOutcome(undefined);
  }, [formatted]);
  const apply = (): void => {
    const parsed = parseJsonText(draft);
    if (!parsed.ok) {
      setOutcome({ ok: false, message: messages.invalidJson, diagnostics: [] });
      return;
    }
    const checked = validateTemplate(parsed.value, {
      registry: ctx.registry,
      limits: editor.limits,
      ...(ctx.mode === 'component' ? { allowProps: true, allowSlots: true } : {}),
      ...(ctx.formatters === undefined ? {} : { formatters: ctx.formatters }),
    });
    if (!checked.valid) {
      setOutcome({ ok: false, message: messages.refused, diagnostics: checked.diagnostics });
      return;
    }
    const result = editor.execute(
      { kind: 'replaceDocument', document: parsed.value },
      { label: 'json' },
    );
    setOutcome(
      result.ok
        ? { ok: true }
        : { ok: false, message: result.reason, diagnostics: result.diagnostics },
    );
    if (result.ok) ctx.announce(messages.applied);
  };
  return (
    <section className="dsd-panel dsd-fill" aria-label={messages.json}>
      <textarea
        className="dsd-json"
        spellCheck={false}
        dir="ltr"
        value={draft}
        readOnly={ctx.readOnly}
        aria-label={messages.json}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
      />
      <div className="dsd-btnrow">
        <button
          type="button"
          className="dsd-btn dsd-primary"
          disabled={ctx.readOnly || draft === formatted}
          onClick={apply}
        >
          {messages.apply}
        </button>
        <button
          type="button"
          className="dsd-btn"
          disabled={draft === formatted}
          onClick={() => {
            setDraft(formatted);
            setOutcome(undefined);
          }}
        >
          {messages.revert}
        </button>
      </div>
      {outcome === undefined || outcome.ok ? null : (
        <div role="alert" className="dsd-alert">
          <p>{outcome.message}</p>
          <DiagnosticList
            diagnostics={outcome.diagnostics}
            index={state.index}
            empty=""
            onSelect={(id) => {
              editor.select([id]);
            }}
          />
        </div>
      )}
    </section>
  );
}
