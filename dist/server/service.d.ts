import { type Diagnostic } from '../core/index.js';
import type { PdfService, PdfServiceOptions, ServiceLimits } from './types.js';
export declare const DEFAULT_SERVICE_LIMITS: ServiceLimits;
export declare const DOCUMENT_CSP = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; form-action 'none'";
export declare function createPdfService(options: PdfServiceOptions): PdfService;
export type { Diagnostic };
