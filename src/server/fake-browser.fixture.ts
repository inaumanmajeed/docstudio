import type { BrowserLike, ContextLike, PageLike, PdfOptionsLike, RouteLike } from './types.js';

export interface FakeBrowserOptions {
  readonly pdf?: Uint8Array;
  readonly gate?: boolean;
  readonly hang?: boolean;
  readonly crash?: boolean;
  readonly failPdf?: boolean;
  readonly failLaunch?: boolean;
  readonly regionHeightsPx?: readonly [number | null, number | null];
  readonly furnitureHeightsPx?: ReadonlyMap<string, number>;
  readonly realPdfPages?: number;
  readonly realFurniturePdfPages?: number;
  readonly fakePdfPages?: number;
  readonly fakeFurniturePdfPages?: number;
}

async function realPdf(pageCount: number): Promise<Uint8Array> {
  const { PDFDocument } = await import('@cantoo/pdf-lib');
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 0, width: 1, height: 1, opacity: 0 });
  }
  return doc.save();
}

function fakePdf(pageCount: number): Uint8Array {
  const pages = '/Type /Page\n'.repeat(pageCount);
  return new TextEncoder().encode(`%PDF-1.4\n${pages}%%EOF`);
}

export interface Simulated {
  readonly action: 'fulfill' | 'abort';
  readonly status?: number;
  readonly headers?: Record<string, string>;
  readonly body?: string;
}

export const FAKE_PDF = new TextEncoder().encode(
  '%PDF-1.4\n1 0 obj << /Type /Pages /Count 3 >> endobj\n%%EOF',
);

export class FakeBrowser implements BrowserLike {
  connected = true;
  closed = false;
  contextsOpened = 0;
  contextsClosed = 0;
  running = 0;
  maxRunning = 0;
  lastHtml = '';
  readonly htmlByUrl = new Map<string, string>();
  lastPdfOptions: PdfOptionsLike | undefined;
  readonly handlers: { pattern: string; handler: (route: RouteLike) => unknown }[] = [];
  private waiters: (() => void)[] = [];

  constructor(readonly options: FakeBrowserOptions = {}) {}

  release(): void {
    for (const waiter of this.waiters.splice(0)) waiter();
  }

  isConnected(): boolean {
    return this.connected;
  }

  close(): Promise<void> {
    this.closed = true;
    this.connected = false;
    return Promise.resolve();
  }

  newContext(): Promise<ContextLike> {
    this.contextsOpened += 1;
    const handlers: { pattern: string; handler: (route: RouteLike) => unknown }[] = [];
    const crashHandlers: (() => void)[] = [];
    const context: ContextLike & { simulate(url: string): Promise<Simulated> } = {
      route: (pattern, handler): Promise<unknown> => {
        handlers.unshift({ pattern, handler });
        this.handlers.push({ pattern, handler });
        return Promise.resolve();
      },
      newPage: (): Promise<PageLike> => {
        let currentUrl = 'https://render.docstudio.invalid/document.html';
        let pdfCalls = 0;
        const page: PageLike = {
          goto: (url: string): Promise<unknown> => {
            currentUrl = url;
            return Promise.resolve(null);
          },
          evaluate: (expression: string): Promise<unknown> =>
            Promise.resolve(
              expression.includes('entries.map')
                ? [...(this.options.furnitureHeightsPx ?? new Map())]
                : expression.includes('.ds-tpl')
                  ? (this.options.regionHeightsPx ?? [null, null])
                  : true,
            ),
          pdf: async (pdfOptions: PdfOptionsLike): Promise<Uint8Array> => {
            this.lastPdfOptions = pdfOptions;
            this.running += 1;
            this.maxRunning = Math.max(this.maxRunning, this.running);
            try {
              const simulated = await context.simulate(currentUrl);
              this.lastHtml = simulated.body ?? '';
              this.htmlByUrl.set(currentUrl, this.lastHtml);
              if (this.options.crash) {
                for (const handler of crashHandlers) handler();
                return await new Promise<Uint8Array>(() => undefined);
              }
              if (this.options.hang) return await new Promise<Uint8Array>(() => undefined);
              if (this.options.gate)
                await new Promise<void>((resolve) => this.waiters.push(resolve));
              if (this.options.failPdf) throw new Error('chromium exploded with secret content');
              pdfCalls += 1;
              if (this.options.fakePdfPages !== undefined) {
                const pages =
                  pdfCalls >= 2 && this.options.fakeFurniturePdfPages !== undefined
                    ? this.options.fakeFurniturePdfPages
                    : this.options.fakePdfPages;
                return fakePdf(pages);
              }
              if (this.options.realPdfPages !== undefined) {
                const pages =
                  pdfCalls >= 2 && this.options.realFurniturePdfPages !== undefined
                    ? this.options.realFurniturePdfPages
                    : this.options.realPdfPages;
                return await realPdf(pages);
              }
              return this.options.pdf ?? FAKE_PDF;
            } finally {
              this.running -= 1;
            }
          },
          on: (_event: 'crash', handler: () => void): unknown => {
            crashHandlers.push(handler);
            return undefined;
          },
          close: () => Promise.resolve(),
        };
        return Promise.resolve(page);
      },
      close: (): Promise<void> => {
        this.contextsClosed += 1;
        return Promise.resolve();
      },
      simulate: (url: string): Promise<Simulated> => {
        return new Promise((resolve) => {
          const match = handlers.find((entry) => entry.pattern === url || entry.pattern === '**/*');
          if (match === undefined) {
            resolve({ action: 'abort' });
            return;
          }
          const route: RouteLike = {
            request: () => ({ url: () => url }),
            fulfill: (response) => {
              resolve({
                action: 'fulfill',
                status: response.status,
                headers: response.headers,
                body: response.body,
              });
              return Promise.resolve();
            },
            abort: () => {
              resolve({ action: 'abort' });
              return Promise.resolve();
            },
          };
          void match.handler(route);
        });
      },
    };
    this.lastContext = context;
    return Promise.resolve(context);
  }

  lastContext: (ContextLike & { simulate(url: string): Promise<Simulated> }) | undefined;
}
