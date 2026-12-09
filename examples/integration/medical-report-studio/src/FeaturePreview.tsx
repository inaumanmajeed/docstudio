import { useMemo, useState } from 'react';
import { compile } from 'docstudio/core';
import { renderDocument } from 'docstudio';
import { printHtml } from 'docstudio/pdf';
import { createDemoAssetResolver } from './demo-assets.js';
import { createDemoIconRegistry } from './icons.js';
import { sampleDataA, sampleDataB, type SampleData } from './sample-data.js';
import { sampleTemplate } from './sample-template.js';

const icons = createDemoIconRegistry();
const assets = createDemoAssetResolver();

function countNodes(nodes: readonly unknown[]): number {
  let total = 0;
  for (const node of nodes) {
    total += 1;
    if (typeof node === 'object' && node !== null && 'children' in node) {
      const children = Reflect.get(node, 'children');
      if (Array.isArray(children)) total += countNodes(children);
    }
  }
  return total;
}

export function FeaturePreview(): React.JSX.Element {
  const [which, setWhich] = useState<'A' | 'B'>('A');
  const [printState, setPrintState] = useState<'idle' | 'printing' | 'error'>('idle');
  const [printError, setPrintError] = useState<string>('');
  const data: SampleData = which === 'A' ? sampleDataA : sampleDataB;

  const compiled = useMemo(() => compile({ template: sampleTemplate, data }), [data]);
  const screen = useMemo(
    () => renderDocument(sampleTemplate, data, { target: 'screen', icons, assets }),
    [data],
  );

  const tree = compiled.tree;
  const errorCount = screen.diagnostics.filter((entry) => entry.severity === 'error').length;
  const warningCount = screen.diagnostics.filter((entry) => entry.severity === 'warning').length;

  const handlePrint = (): void => {
    setPrintState('printing');
    setPrintError('');
    const printed = renderDocument(sampleTemplate, data, { target: 'print', icons, assets });
    if (printed.diagnostics.some((entry) => entry.severity === 'error')) {
      setPrintState('error');
      setPrintError('The document has validation errors; see Diagnostics below.');
      return;
    }
    printHtml(printed.html).then(
      () => {
        setPrintState('idle');
      },
      (error: unknown) => {
        setPrintState('error');
        setPrintError(error instanceof Error ? error.message : String(error));
      },
    );
  };

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ width: 280, borderRight: '1px solid #d8dbdc', padding: 16, overflowY: 'auto' }}>
        <h2 style={{ fontSize: 16, margin: '0 0 12px' }}>Feature preview</h2>
        <p style={{ fontSize: 13, color: '#5b6168', margin: '0 0 16px' }}>
          Renders a single generic field-service template through the published{' '}
          <code>docstudio</code> package: fieldList, bound image, checkbox, watermark, icons,
          table rules, borders, styled text runs and page number counter styles.
        </p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button onClick={() => setWhich('A')} disabled={which === 'A'}>
            Sample A
          </button>
          <button onClick={() => setWhich('B')} disabled={which === 'B'}>
            Sample B
          </button>
        </div>
        <button onClick={handlePrint} disabled={printState === 'printing'} style={{ marginBottom: 16 }}>
          {printState === 'printing' ? 'Opening print dialog...' : 'Print / Save as PDF'}
        </button>
        {printState === 'error' && (
          <div style={{ color: '#9a5b13', fontSize: 13, marginBottom: 16 }}>{printError}</div>
        )}
        <h3 style={{ fontSize: 13, margin: '0 0 6px' }}>Template</h3>
        <ul style={{ fontSize: 13, color: '#1b1f23', paddingLeft: 18, margin: '0 0 16px' }}>
          <li>schema {String(Reflect.get(sampleTemplate as object, 'schemaVersion'))}</li>
          <li>{tree === undefined ? 0 : countNodes(tree.body)} body nodes</li>
          <li>
            {tree === undefined ? '' : `${String(tree.page.width)} x ${String(tree.page.height)} mm`}
          </li>
          <li>direction {tree === undefined ? '' : tree.page.direction}</li>
        </ul>
        <h3 style={{ fontSize: 13, margin: '0 0 6px' }}>Diagnostics</h3>
        <p style={{ fontSize: 13, margin: '0 0 8px' }}>
          {errorCount} errors, {warningCount} warnings
        </p>
        <ul style={{ fontSize: 12, color: '#5b6168', paddingLeft: 18, margin: 0 }}>
          {screen.diagnostics.map((entry, index) => (
            <li key={index}>
              {entry.severity}: {entry.message}
            </li>
          ))}
        </ul>
      </div>
      <iframe
        title="Document preview"
        srcDoc={screen.html}
        style={{ flex: 1, border: 0, background: '#fff' }}
      />
    </div>
  );
}
