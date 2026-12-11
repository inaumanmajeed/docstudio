import { printHtml, type PrintOptions } from '../../../src/pdf/index.js';
import type { RenderedDocument } from './documentEngine.js';

export class UnprintableDocumentError extends Error {
  constructor(public readonly diagnostics: RenderedDocument['diagnostics']) {
    super('the rendered document has unresolved errors and cannot be printed');
  }
}

export function printRenderedDocument(
  rendered: RenderedDocument,
  options?: PrintOptions,
): Promise<void> {
  if (!rendered.ok) {
    return Promise.reject(new UnprintableDocumentError(rendered.diagnostics));
  }
  return printHtml(rendered.html, options);
}
