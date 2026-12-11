import {
  createPdfService,
  launchPlaywright,
  type PdfService,
  type PdfServiceOptions,
  type ServiceResult,
} from '../../../src/server/index.js';

export type { PdfService, PdfServiceOptions, ServiceResult };

export function createDefaultPdfService(options: Partial<PdfServiceOptions> = {}): PdfService {
  return createPdfService({
    launchBrowser: () => launchPlaywright(),
    ...options,
  });
}
