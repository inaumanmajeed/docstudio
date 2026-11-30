import { CORE_MODULE_ID } from '../core/index.js';

export const PDF_MODULE_ID = 'ds:pdf' as const;
export const PDF_DEPENDS_ON = CORE_MODULE_ID;
export { createPdfClient } from './client.js';
export { printHtml } from './print.js';
export type { PrintDocument, PrintFrame, PrintOptions, PrintWindow } from './print.js';
export { MAX_TIMEOUT_MS, MIN_TIMEOUT_MS, validatePdfRequest } from './request.js';
export type {
  FetchInit,
  FetchLike,
  PdfClient,
  PdfClientOptions,
  PdfJobOptions,
  PdfRequest,
  PdfResult,
  RequestValidation,
  ResponseLike,
} from './types.js';
