export interface PrintWindow {
  focus(): void;
  print(): void;
  addEventListener(name: string, listener: () => void): void;
}

export interface PrintFrame {
  readonly style: { cssText: string };
  readonly contentWindow: PrintWindow | null;
  srcdoc: string;
  setAttribute(name: string, value: string): void;
  addEventListener(name: string, listener: () => void): void;
  remove(): void;
}

export interface PrintDocument {
  createElement(tag: 'iframe'): PrintFrame;
  readonly body: { append(node: PrintFrame): void };
}

export interface PrintOptions {
  readonly document?: PrintDocument;
  readonly timeoutMs?: number;
}

function isPrintDocument(value: unknown): value is PrintDocument {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'createElement') === 'function'
  );
}

const DEFAULT_TIMEOUT_MS = 120_000;

export function printHtml(html: string, options: PrintOptions = {}): Promise<void> {
  const fallback: unknown = Reflect.get(globalThis, 'document');
  const host = options.document ?? (isPrintDocument(fallback) ? fallback : undefined);
  if (host === undefined) {
    return Promise.reject(new Error('printHtml needs a browser document'));
  }
  return new Promise<void>((resolve, reject) => {
    const frame = host.createElement('iframe');
    frame.setAttribute('title', 'Print document');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
    let timer: ReturnType<typeof setTimeout> | undefined;
    let finished = false;
    const finish = (failure?: Error): void => {
      if (finished) return;
      finished = true;
      if (timer !== undefined) clearTimeout(timer);
      frame.remove();
      if (failure === undefined) resolve();
      else reject(failure);
    };
    frame.addEventListener('load', () => {
      const target = frame.contentWindow;
      if (target === null) {
        finish(new Error('the print frame has no window'));
        return;
      }
      target.addEventListener('afterprint', () => {
        finish();
      });
      timer = setTimeout(() => {
        finish();
      }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
      try {
        target.focus();
        target.print();
      } catch (error) {
        finish(error instanceof Error ? error : new Error('printing failed'));
      }
    });
    frame.srcdoc = html;
    host.body.append(frame);
  });
}
