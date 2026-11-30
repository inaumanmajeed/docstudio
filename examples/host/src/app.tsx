import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createDefaultRegistry, type JsonValue } from '../../../src/core/index.js';
import {
  Designer,
  createEditor,
  createMemoryLibrary,
  type PublishedComponent,
  type DocumentPayload,
} from '../../../src/designer/index.js';
import { createHostClient } from './client.js';

const TEMPLATE_ID = 'main';
const EMPTY: JsonValue = { schemaVersion: '1.0.0', body: [] };
const SAMPLE: JsonValue = { name: 'Ada' };

declare global {
  var __host: { revision: number; status: string; sampleData: unknown } | undefined;
}

async function start(root: HTMLElement): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') ?? undefined;
  const componentMode = params.get('mode') === 'component';
  const client = createHostClient('', token);
  const loaded = await client.loadTemplate(TEMPLATE_ID);
  const registry = createDefaultRegistry();
  const editor = createEditor({
    template: componentMode ? EMPTY : (loaded?.template ?? EMPTY),
    registry,
    component: componentMode,
  });
  const library = createMemoryLibrary(await client.loadLibrary());
  const state: { revision: number; status: string; sampleData: unknown } = {
    revision: loaded?.revision ?? 0,
    status: 'ready',
    sampleData: SAMPLE,
  };
  globalThis.__host = state;
  const toolbar = document.createElement('div');
  root.before(toolbar);
  createRoot(toolbar).render(<Toolbar />);

  function Toolbar(): React.JSX.Element {
    const [status, setStatus] = useState('ready');
    const report = (value: string): void => {
      state.status = value;
      setStatus(value);
    };
    const save = async (): Promise<void> => {
      const outcome = await client.saveTemplate(
        TEMPLATE_ID,
        editor.getState().document,
        state.revision,
      );
      if (outcome.ok) {
        state.revision = outcome.revision;
        editor.markSaved();
        report(`saved revision ${String(outcome.revision)}`);
      } else {
        report(`save failed: ${outcome.code}`);
      }
    };
    const download = async (): Promise<void> => {
      const pdf = await client.renderPdf(TEMPLATE_ID, state.sampleData);
      if (pdf === undefined) {
        report('pdf failed');
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(pdf);
      link.download = `${TEMPLATE_ID}.pdf`;
      link.click();
      URL.revokeObjectURL(link.href);
      report(`pdf ready, ${String(pdf.size)} bytes`);
    };
    return (
      <div role="toolbar" aria-label="Host actions" className="host-bar">
        <button type="button" onClick={() => void save()}>
          Save to server
        </button>
        <button type="button" onClick={() => void download()}>
          Download PDF
        </button>
        <a href={componentMode ? '/' : '/?mode=component'}>
          {componentMode ? 'Template mode' : 'Component authoring mode'}
        </a>
        <a href="/docs">Documentation</a>
        <span role="status" aria-live="polite">
          {status}
        </span>
      </div>
    );
  }

  const publish = (published: PublishedComponent): void => {
    void client.publishComponent(published).then((outcome) => {
      state.status = outcome.ok
        ? `published ${published.name}@${published.version}`
        : `publish failed: ${outcome.code}`;
    });
  };

  createRoot(root).render(
    <Designer
      initialFit="page"
      mode={componentMode ? 'component' : 'template'}
      editor={editor}
      registry={registry}
      library={library}
      sampleData={SAMPLE}
      onSampleDataChange={(value) => {
        state.sampleData = value;
      }}
      onPublish={publish}
      actions={{}}
      {...(componentMode
        ? {}
        : {
            onSubmit: async ({ template }: DocumentPayload): Promise<void> => {
              const outcome = await client.saveTemplate(TEMPLATE_ID, template, state.revision);
              if (!outcome.ok) {
                state.status = `save failed: ${outcome.code}`;
                throw new Error(outcome.code);
              }
              state.revision = outcome.revision;
              state.status = `saved revision ${String(outcome.revision)}`;
            },
          })}
    />,
  );
}

const mount = document.getElementById('root');
if (mount !== null) void start(mount);
