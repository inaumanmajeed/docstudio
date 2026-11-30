import { useState } from 'react';
import { compile, isJsonValue, type JsonValue } from 'docstudio/core';
import { Designer } from 'docstudio/designer';
import { render } from 'docstudio/render';

export function App(): React.JSX.Element {
  const [template, setTemplate] = useState<JsonValue>({});
  const [data, setData] = useState<JsonValue>({});
  const [html, setHtml] = useState<string | undefined>(undefined);

  const build = (): string | undefined => {
    const compiled = compile({ template, data });
    return compiled.tree === undefined
      ? undefined
      : render(compiled.tree, { target: 'print' }).html;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <div style={{ padding: 8, display: 'flex', gap: 8 }}>
        <button type="button" onClick={() => setHtml(html === undefined ? build() : undefined)}>
          {html === undefined ? 'View Report' : 'Back to builder'}
        </button>
        <button
          type="button"
          onClick={() => {
            const frame = document.querySelector('iframe[title="Report"]');
            if (frame instanceof HTMLIFrameElement) frame.contentWindow?.print();
          }}
        >
          Print / Save PDF
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: html === undefined ? 'block' : 'none' }}>
        <Designer
          onChange={(next) => setTemplate(next)}
          onSampleDataChange={(next) => {
            if (isJsonValue(next)) setData(next);
          }}
        />
      </div>
      {html === undefined ? null : (
        <iframe title="Report" srcDoc={html} style={{ flex: 1, border: 0 }} />
      )}
    </div>
  );
}
