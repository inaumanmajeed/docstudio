import { printHtml, type PrintOptions } from '../../../src/pdf/index.js';
import { renderDocument } from '../../../src/index.js';

export async function printReport(
  template: unknown,
  data: unknown,
  options?: PrintOptions,
): Promise<void> {
  const result = renderDocument(template, data, { target: 'print' });
  if (!result.ok) {
    throw new Error(result.diagnostics.map((item) => item.message).join('; '));
  }
  await printHtml(result.html, options);
}
