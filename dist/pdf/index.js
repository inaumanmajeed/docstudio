import { CORE_MODULE_ID } from '../core/index.js';
export const PDF_MODULE_ID = 'ds:pdf';
export const PDF_DEPENDS_ON = CORE_MODULE_ID;
export { createPdfClient } from './client.js';
export { printHtml } from './print.js';
export { MAX_TIMEOUT_MS, MIN_TIMEOUT_MS, validatePdfRequest } from './request.js';
