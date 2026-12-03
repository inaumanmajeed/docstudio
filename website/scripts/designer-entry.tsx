import { createRoot } from 'react-dom/client';
import { Designer } from 'docstudio/designer';

const params = new URLSearchParams(window.location.search);
const source = params.get('example');

async function start(): Promise<void> {
  const root = document.getElementById('root');
  if (root === null) return;
  const template: unknown =
    source === null ? undefined : await (await fetch(`/example/${source}/template.json`)).json();
  const data: unknown =
    source === null ? undefined : await (await fetch(`/example/${source}/data.json`)).json();
  createRoot(root).render(
    <div style={{ height: '100vh' }}>
      <Designer
        defaultTemplate={template}
        sampleData={data}
        onSubmit={() => undefined}
        initialFit="page"
      />
    </div>,
  );
}

void start();
