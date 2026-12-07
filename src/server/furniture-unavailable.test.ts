import { describe, expect, it, vi } from 'vitest';

vi.mock('@cantoo/pdf-lib', () => {
  throw new Error('module not found');
});

import { FakeBrowser } from './fake-browser.fixture.js';
import { createPdfService } from './service.js';

function rdt(body: unknown[], extra: Record<string, unknown> = {}): unknown {
  return JSON.parse(
    JSON.stringify({
      rdtVersion: '1',
      page: {
        width: 210,
        height: 297,
        orientation: 'portrait',
        margins: [15, 15, 15, 15],
        direction: 'ltr',
        mode: 'flow',
        locale: 'en',
      },
      body,
      ...extra,
    }),
  );
}

const text = { kind: 'text', id: 't', style: {}, runs: [{ text: 'Hello', bound: true }] };

describe('PDF_FURNITURE_UNAVAILABLE', () => {
  it('fails cleanly when a document needs the overlay and the optional peer cannot be loaded', async () => {
    const service = createPdfService({
      launchBrowser: () => Promise.resolve(new FakeBrowser()),
    });
    const regionDoc = rdt([text], {
      regions: [{ id: 'r', slot: 'header', show: 'first', height: 10, gap: 0, children: [text] }],
    });
    const result = await service.render({ rdt: regionDoc });
    expect(result).toMatchObject({
      ok: false,
      status: 500,
      diagnostics: [{ code: 'PDF_FURNITURE_UNAVAILABLE' }],
    });
  });

  it('leaves a document without the overlay unaffected (no attempt to load the peer)', async () => {
    const service = createPdfService({
      launchBrowser: () => Promise.resolve(new FakeBrowser()),
    });
    const result = await service.render({ rdt: rdt([text]) });
    expect(result.ok).toBe(true);
  });
});
