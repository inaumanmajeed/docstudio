import { useCallback, useMemo, useState } from 'react';
import {
  createDefaultRegistry,
  isJsonValue,
  validateTemplate,
  type JsonValue,
} from 'docstudio/core';
import { Designer, createEditor, createMemoryLibrary } from 'docstudio/designer';
import { JsonPanel } from './JsonPanel.js';
import { Preview } from './Preview.js';
import { downloadBytes, exportPdf } from './pdf.js';
import { REPORT_TEMPLATE } from './report-template.js';
import { SAMPLES, type SampleKey } from './sample-data.js';
import { useEditorState } from './use-editor.js';

const STORAGE_KEY = 'medical-report-studio.template';

type ExportState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'working' }
  | { readonly kind: 'done'; readonly pages: number | undefined; readonly bytes: number }
  | { readonly kind: 'failed'; readonly message: string };

function restore(): JsonValue {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const parsed: unknown = JSON.parse(stored);
      if (isJsonValue(parsed) && validateTemplate(parsed).valid) return parsed;
    }
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return REPORT_TEMPLATE;
}

export function App(): React.JSX.Element {
  const registry = useMemo(() => createDefaultRegistry(), []);
  const library = useMemo(() => createMemoryLibrary(), []);
  const [editor] = useState(() => createEditor({ template: restore(), registry }));
  const state = useEditorState(editor);
  const [sampleKey, setSampleKey] = useState<SampleKey>('standard');
  const sample = SAMPLES.find((item) => item.key === sampleKey) ?? SAMPLES[0];
  const [data, setData] = useState<JsonValue>(sample?.data ?? {});
  const [saved, setSaved] = useState<{ template: JsonValue; at: Date } | undefined>(undefined);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [exporting, setExporting] = useState<ExportState>({ kind: 'idle' });

  const document = state.document;
  const name =
    typeof document === 'object' &&
    document !== null &&
    !Array.isArray(document) &&
    typeof document['name'] === 'string'
      ? document['name']
      : '';

  const rename = useCallback(
    (value: string) => {
      editor.execute(
        { kind: 'set', target: { kind: 'template' }, path: ['name'], value },
        { coalesceKey: 'template-name' },
      );
    },
    [editor],
  );

  const save = (): void => {
    const template = editor.getState().document;
    console.log('DocStudio Medical Report Template:', template);
    console.log(JSON.stringify(template, null, 2));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(template));
    editor.markSaved();
    setSaved({ template, at: new Date() });
    setJsonOpen(true);
    setNotice('Template logged to the browser console and saved to this browser.');
  };

  const download = async (): Promise<void> => {
    setExporting({ kind: 'working' });
    const outcome = await exportPdf(
      editor.getState().document,
      data,
      name === '' ? 'Medical report' : name,
    );
    if (!outcome.ok) {
      setExporting({ kind: 'failed', message: outcome.message });
      return;
    }
    downloadBytes(outcome.pdf.bytes, 'medical-report.pdf');
    setExporting({ kind: 'done', pages: outcome.pdf.pages, bytes: outcome.pdf.bytes.length });
  };

  const reset = (): void => {
    editor.execute({ kind: 'replaceDocument', document: REPORT_TEMPLATE }, { label: 'reset' });
    window.localStorage.removeItem(STORAGE_KEY);
    editor.markSaved();
    setSaved(undefined);
    setNotice('Template reset to the initial medical report.');
  };

  const closePreview = useCallback(() => {
    setPreviewing(false);
  }, []);

  const chooseSample = (key: SampleKey): void => {
    const next = SAMPLES.find((item) => item.key === key);
    if (next === undefined) return;
    setSampleKey(key);
    setData(next.data);
  };

  return (
    <div className="studio">
      <header className="brandbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            +
          </span>
          <div>
            <h1>Medical Report Studio</h1>
            <p>Create and customize medical report templates with DocStudio</p>
          </div>
        </div>
      </header>
      <div className="toolbar" role="toolbar" aria-label="Report actions">
        <label className="field">
          <span>Template name</span>
          <input
            type="text"
            value={name}
            aria-label="Template name"
            onChange={(event) => {
              rename(event.target.value);
            }}
          />
        </label>
        <label className="field">
          <span>Sample data</span>
          <select
            aria-label="Sample data"
            value={sampleKey}
            onChange={(event) => {
              chooseSample(
                event.target.value === 'long'
                  ? 'long'
                  : event.target.value === 'missing'
                    ? 'missing'
                    : 'standard',
              );
            }}
          >
            {SAMPLES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <span className="spacer" />
        <button type="button" className="btn primary" onClick={save}>
          Save Template
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setPreviewing(true);
          }}
        >
          Preview
        </button>
        <button
          type="button"
          className="btn"
          disabled={exporting.kind === 'working'}
          onClick={() => void download()}
        >
          Download PDF
        </button>
        <button type="button" className="btn ghost" onClick={reset}>
          Reset to initial sample
        </button>
      </div>
      <div className="statusbar" aria-label="Status">
        <span className="chip" data-testid="status-template">
          Template: {name === '' ? 'Untitled' : name}
        </span>
        <span
          className="chip"
          data-state={state.dirty ? 'dirty' : 'clean'}
          data-testid="status-saved"
        >
          {state.dirty
            ? 'Unsaved changes'
            : saved === undefined
              ? 'No changes'
              : 'All changes saved'}
        </span>
        <span className="chip" data-testid="status-sample">
          Sample: {sample?.label ?? ''}
        </span>
        <span className="chip" data-testid="status-validity">
          {state.valid
            ? 'Template valid'
            : `${String(state.diagnostics.filter((item) => item.severity === 'error').length)} problems`}
        </span>
        <span
          className="chip"
          data-state={exporting.kind}
          data-testid="status-export"
          role="status"
        >
          {exporting.kind === 'idle'
            ? 'Export: ready'
            : exporting.kind === 'working'
              ? 'Export: rendering PDF'
              : exporting.kind === 'done'
                ? `Export: ${String(exporting.pages ?? '?')} pages, ${String(exporting.bytes)} bytes`
                : `Export failed: ${exporting.message}`}
        </span>
        <span className="chip" data-testid="status-preview">
          Preview: {previewing ? 'open' : 'closed'}
        </span>
        {notice === '' ? null : (
          <span className="notice" role="status" data-testid="notice">
            {notice}
          </span>
        )}
      </div>
      <main className="workspace">
        <Designer
          editor={editor}
          registry={registry}
          library={library}
          sampleData={data}
          initialFit="width"
          onSampleDataChange={(value) => {
            if (isJsonValue(value)) setData(value);
          }}
        />
      </main>
      <JsonPanel
        saved={saved}
        open={jsonOpen}
        onToggle={() => {
          setJsonOpen(!jsonOpen);
        }}
      />
      {previewing ? <Preview template={document} data={data} onClose={closePreview} /> : null}
    </div>
  );
}
