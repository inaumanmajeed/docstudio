import { useEffect, useMemo, useState } from 'react';
import { listBindingPaths, rootScope, type JsonValue, type MissingPolicy } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { createDataContext } from './data-context.js';
import { previewExpression } from './expression-preview.js';
import { isJsonObject } from './model.js';

const MAX_FILE_BYTES = 10_000_000;
const MAX_LISTED_PATHS = 200;

const MISSING_SAMPLE: JsonValue = { present: 'text', empty: null, object: { a: 1 } };

const MISSING_CASES: readonly { readonly label: string; readonly path: string }[] = [
  { label: 'missing key', path: 'absent' },
  { label: 'null value', path: 'empty' },
  { label: 'wrong type (object)', path: 'object' },
  { label: 'present', path: 'present' },
];

function policyOf(document: JsonValue): MissingPolicy {
  if (!isJsonObject(document)) return 'placeholder';
  const config = document['config'];
  const value = isJsonObject(config) ? config['missingData'] : undefined;
  return value === 'blank' || value === 'warn' || value === 'error' ? value : 'placeholder';
}

function MissingDataPreview(): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const policy = policyOf(state.document);
  const rows = MISSING_CASES.map((entry) => ({
    ...entry,
    preview: previewExpression({ path: entry.path }, rootScope(MISSING_SAMPLE), {
      purpose: 'text',
      policy,
    }),
  }));
  return (
    <div>
      <h3>{ctx.messages.missingData}</h3>
      <p data-testid="missing-policy">{policy}</p>
      <table className="dsd-table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.path}>
              <th scope="row">{row.label}</th>
              <td data-testid={`missing-${row.path}`}>
                {row.preview.text === '' ? '(empty)' : row.preview.text}
              </td>
              <td>{row.preview.binding}</td>
              <td>{row.preview.diagnostics.map((d) => d.code).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DataPanel(): React.JSX.Element {
  const ctx = useDesigner();
  const { data, messages } = ctx;
  const formatted = useMemo(() => JSON.stringify(data.sample, null, 2), [data.sample]);
  const [draft, setDraft] = useState(formatted);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  useEffect(() => {
    setDraft(formatted);
    setProblem(undefined);
  }, [formatted]);

  const apply = (): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(draft);
    } catch {
      setProblem(messages.invalidJson);
      return;
    }
    const checked = createDataContext({ sampleData: parsed, limits: ctx.editor.limits });
    const error = checked.diagnostics.find((entry) => entry.severity === 'error');
    if (error !== undefined) {
      setProblem(`${messages.sampleInvalid}: ${error.message}`);
      return;
    }
    setProblem(undefined);
    ctx.setSampleData(parsed);
    ctx.announce(messages.applied);
  };

  const load = (file: File | undefined): void => {
    if (file === undefined) return;
    if (file.size > MAX_FILE_BYTES) {
      setProblem(
        `${messages.sampleInvalid}: the file is larger than ${String(MAX_FILE_BYTES)} bytes`,
      );
      return;
    }
    void file.text().then((text) => {
      setDraft(text);
      setProblem(undefined);
    });
  };

  const paths = useMemo(
    () =>
      data.schema === undefined
        ? []
        : listBindingPaths(data.schema, { maxPaths: MAX_LISTED_PATHS }),
    [data.schema],
  );
  const sourceLabel =
    data.schemaSource === 'supplied'
      ? messages.schemaSupplied
      : data.schemaSource === 'inferred'
        ? messages.schemaInferred
        : messages.schemaNone;

  return (
    <section className="dsd-panel" aria-label={messages.data}>
      <h2>{messages.data}</h2>
      <label>
        {messages.sampleData}
        <textarea
          className="dsd-json"
          spellCheck={false}
          dir="ltr"
          value={draft}
          readOnly={ctx.readOnly}
          aria-label={messages.sampleData}
          onChange={(event) => {
            setDraft(event.target.value);
          }}
        />
      </label>
      <div>
        <button
          type="button"
          className="dsd-btn"
          disabled={ctx.readOnly || draft === formatted}
          onClick={apply}
        >
          {messages.apply}
        </button>{' '}
        <label className="dsd-btn">
          {messages.loadFile}
          <input
            type="file"
            accept="application/json,.json"
            hidden
            disabled={ctx.readOnly}
            onChange={(event) => {
              load(event.target.files?.[0]);
            }}
          />
        </label>
      </div>
      {problem === undefined ? null : (
        <p className="dsd-error" role="alert">
          {problem}
        </p>
      )}
      {data.diagnostics.length > 0 ? (
        <p className="dsd-error" role="alert">
          {data.diagnostics.map((entry) => entry.message).join('; ')}
        </p>
      ) : null}
      <p data-testid="schema-source">{sourceLabel}</p>
      <h3>{messages.bindingPaths}</h3>
      <ul className="dsd-paths" aria-label={messages.bindingPaths}>
        {paths.map((entry) => (
          <li key={entry.path}>
            <code>{entry.path}</code> <span>{entry.type}</span>
          </li>
        ))}
      </ul>
      <MissingDataPreview />
    </section>
  );
}
