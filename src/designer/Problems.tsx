import { EmptyState } from './ui/primitives.js';
import type { Diagnostic } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { entryForPointer, type NodeIndex } from './model.js';

export function DiagnosticList(props: {
  readonly diagnostics: readonly Diagnostic[];
  readonly index: NodeIndex;
  readonly onSelect: (id: string) => void;
  readonly empty: string;
}): React.JSX.Element {
  if (props.diagnostics.length === 0)
    return props.empty === '' ? <p /> : <EmptyState icon="check" title={props.empty} />;
  return (
    <ul className="dsd-diag">
      {props.diagnostics.map((diagnostic, i) => {
        const entry = entryForPointer(props.index, diagnostic.path);
        return (
          <li
            key={`${diagnostic.code}${diagnostic.path}${String(i)}`}
            className={`dsd-sev-${diagnostic.severity}`}
          >
            <button
              type="button"
              className="dsd-btn"
              disabled={entry === undefined}
              onClick={() => {
                if (entry !== undefined) props.onSelect(entry.id);
              }}
            >
              {diagnostic.severity}
            </button>
            <code>{diagnostic.code}</code>
            <span>{diagnostic.message}</span>
            <code className="dsd-diag-path">{diagnostic.path}</code>
          </li>
        );
      })}
    </ul>
  );
}

export function Problems(): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  return (
    <section className="dsd-panel" aria-label={ctx.messages.problems}>
      <h2>{ctx.messages.problems}</h2>
      <DiagnosticList
        diagnostics={[...state.diagnostics, ...ctx.compileDiagnostics, ...ctx.bindingDiagnostics]}
        index={state.index}
        empty={ctx.messages.noProblems}
        onSelect={(id) => {
          ctx.editor.select([id]);
        }}
      />
    </section>
  );
}
