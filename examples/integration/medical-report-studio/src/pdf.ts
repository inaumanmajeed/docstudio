import { compile, type JsonValue } from 'docstudio/core';
import { createPdfClient } from 'docstudio/pdf';

export interface PdfExport {
  readonly bytes: Uint8Array;
  readonly pages: number | undefined;
}

export type ExportOutcome =
  { readonly ok: true; readonly pdf: PdfExport } | { readonly ok: false; readonly message: string };

const client = createPdfClient({ endpoint: '/api/pdf', timeoutMs: 60_000 });

export async function exportPdf(
  template: JsonValue,
  data: JsonValue,
  title: string,
): Promise<ExportOutcome> {
  const compiled = compile({ template, data });
  if (compiled.tree === undefined) {
    const first = compiled.diagnostics.find((item) => item.severity === 'error');
    return {
      ok: false,
      message: first === undefined ? 'The template did not compile.' : first.message,
    };
  }
  const result = await client.render({ rdt: compiled.tree, options: { title, lang: 'en' } });
  if (!result.ok) {
    const first = result.diagnostics[0];
    return {
      ok: false,
      message: first === undefined ? 'The PDF service refused the request.' : first.message,
    };
  }
  return { ok: true, pdf: { bytes: result.pdf, pages: result.pages } };
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
