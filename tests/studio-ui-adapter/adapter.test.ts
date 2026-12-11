import { describe, expect, it } from 'vitest';
import { compile } from '../../src/core/index.js';
import {
  createHostIconRegistry,
  renderPreview,
  validateTemplate,
} from '../../examples/studio-ui-adapter/src/documentEngine.js';
import {
  printRenderedDocument,
  UnprintableDocumentError,
} from '../../examples/studio-ui-adapter/src/printing.js';
import { createDefaultPdfService } from '../../examples/studio-ui-adapter/src/pdfService.js';
import { summarizeDiagnostics } from '../../examples/studio-ui-adapter/src/diagnosticsPresenter.js';
import {
  createSampleAssetResolver,
  sampleData,
  sampleIcons,
  sampleTemplate,
} from '../../examples/studio-ui-adapter/src/fixtures.js';
import type { PrintDocument, PrintFrame, PrintWindow } from '../../src/pdf/index.js';

function fakePrintDocument(onPrint: () => void): PrintDocument {
  let afterprint: (() => void) | undefined;
  const window: PrintWindow = {
    focus: () => undefined,
    print: () => {
      onPrint();
      afterprint?.();
    },
    addEventListener: (name, listener) => {
      if (name === 'afterprint') afterprint = listener;
    },
  };
  const frame: PrintFrame = {
    style: { cssText: '' },
    srcdoc: '',
    contentWindow: window,
    setAttribute: () => undefined,
    addEventListener: (name, listener) => {
      if (name === 'load') queueMicrotask(listener);
    },
    remove: () => undefined,
  };
  return {
    createElement: () => frame,
    body: { append: () => undefined },
  };
}

const { registry: icons } = createHostIconRegistry(sampleIcons);
const assets = createSampleAssetResolver();

describe('studio UI adapter: documentEngine', () => {
  it('validates a correct template with no diagnostics', () => {
    const result = validateTemplate(sampleTemplate, sampleData);
    expect(result.ok).toBe(true);
    expect(result.errorCount).toBe(0);
  });

  it('reports diagnostics for an invalid template instead of throwing', () => {
    const result = validateTemplate({ schemaVersion: '1.1.0', body: [{ id: 'x' }] }, {});
    expect(result.ok).toBe(false);
    expect(result.errorCount).toBeGreaterThan(0);
    const summary = summarizeDiagnostics(result.diagnostics);
    expect(summary.errorCount).toBe(result.errorCount);
  });

  it('renders the body with bound table data, a styled run and an icon', () => {
    const rendered = renderPreview(sampleTemplate, sampleData, { target: 'screen', icons, assets });
    expect(rendered.ok).toBe(true);
    expect(rendered.html).toContain('Alpha');
    expect(rendered.html).toContain('Sample document');
    expect(rendered.html).toContain('ds-run');
    expect(rendered.html).toContain('<svg');
  });

  it('resolves a bound image to embedded bytes through a host asset resolver', () => {
    const rendered = renderPreview(sampleTemplate, sampleData, { target: 'screen', icons, assets });
    expect(rendered.html).toContain('data:image/png;base64,');
  });

  it('omits an unresolved image and reports it, rather than failing the whole render', () => {
    const rendered = renderPreview(sampleTemplate, sampleData, { target: 'screen', icons });
    expect(rendered.ok).toBe(true);
    expect(rendered.diagnostics.some((entry) => entry.code === 'ASSET_NOT_FOUND')).toBe(true);
  });

  it('compiles table rules and borders into the resolved document tree', () => {
    const result = compile({ template: sampleTemplate, data: sampleData });
    expect(result.tree).toBeDefined();
    const table = result.tree?.body.find((node) => node.kind === 'table');
    expect(table).toMatchObject({
      rules: { outer: { width: 0.5, color: '#CBD5E1' } },
    });
  });

  it('compiles the header and footer page regions with a non-decimal page number counter style', () => {
    const result = compile({ template: sampleTemplate, data: sampleData });
    const regions = result.tree?.regions ?? [];
    expect(regions.find((region) => region.slot === 'header')).toBeDefined();
    const footer = regions.find((region) => region.slot === 'footer');
    expect(footer).toBeDefined();
    const pageNumber = footer?.children.find((node) => node.kind === 'pageNumber');
    expect(pageNumber).toMatchObject({ counterStyle: 'lowerRoman' });
  });
});

describe('studio UI adapter: printing (browser)', () => {
  it('triggers the print dialog for a successfully rendered document', async () => {
    let printed = false;
    const document = fakePrintDocument(() => {
      printed = true;
    });
    const rendered = renderPreview(sampleTemplate, sampleData, { target: 'print' });
    await printRenderedDocument(rendered, { document });
    expect(printed).toBe(true);
  });

  it('refuses to print a document that failed to render, without touching the DOM', async () => {
    const rendered = { ok: false, html: '', diagnostics: [] } as const;
    await expect(printRenderedDocument(rendered)).rejects.toBeInstanceOf(UnprintableDocumentError);
  });
});

describe('studio UI adapter: PDF service (server)', () => {
  it('produces a real PDF from the sample template through the public server API', async () => {
    const compiled = compile({ template: sampleTemplate, data: sampleData });
    expect(compiled.tree).toBeDefined();
    const service = createDefaultPdfService({ icons, assets });
    try {
      const result = await service.render({ rdt: compiled.tree });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.pages).toBeGreaterThanOrEqual(1);
        expect(result.pdf.byteLength).toBeGreaterThan(0);
      }
    } finally {
      await service.close();
    }
  });

  it('reports a failure result instead of throwing for an invalid request', async () => {
    const service = createDefaultPdfService();
    try {
      const result = await service.render({ not: 'a resolved document tree' });
      expect(result.ok).toBe(false);
    } finally {
      await service.close();
    }
  });
});
