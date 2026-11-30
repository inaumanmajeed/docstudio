import { describe, expect, it, vi } from 'vitest';
import { printHtml, type PrintDocument } from './print.js';

interface FakeWindow {
  focus: () => void;
  print: () => void;
  addEventListener: (name: string, listener: () => void) => void;
  fire: (name: string) => void;
}

function fakeWindow(print: () => void): FakeWindow {
  const listeners = new Map<string, () => void>();
  return {
    focus: () => undefined,
    print,
    addEventListener: (name, listener) => {
      listeners.set(name, listener);
    },
    fire: (name) => {
      listeners.get(name)?.();
    },
  };
}

function fakeDocument(print: () => void): {
  document: PrintDocument;
  frames: { removed: boolean; srcdoc: string; attrs: Map<string, string>; win: FakeWindow }[];
  load: () => void;
} {
  const frames: {
    removed: boolean;
    srcdoc: string;
    attrs: Map<string, string>;
    win: FakeWindow;
  }[] = [];
  let loader: (() => void) | undefined;
  const document = {
    createElement: () => {
      const win = fakeWindow(print);
      const state = { removed: false, srcdoc: '', attrs: new Map<string, string>(), win };
      frames.push(state);
      return {
        style: { cssText: '' },
        contentWindow: win,
        setAttribute: (name: string, value: string) => {
          state.attrs.set(name, value);
        },
        addEventListener: (name: string, listener: () => void) => {
          if (name === 'load') loader = listener;
        },
        remove: () => {
          state.removed = true;
        },
        set srcdoc(value: string) {
          state.srcdoc = value;
        },
      };
    },
    body: { append: () => undefined },
  };
  return {
    document,
    frames,
    load: () => {
      loader?.();
    },
  };
}

describe('printHtml', () => {
  it('prints the html in a hidden sandboxed frame and removes it after printing', async () => {
    const print = vi.fn();
    const env = fakeDocument(print);
    const done = printHtml('<p>report</p>', { document: env.document });
    env.load();
    expect(print).toHaveBeenCalledTimes(1);
    expect(env.frames[0]?.srcdoc).toBe('<p>report</p>');
    expect(env.frames[0]?.attrs.get('sandbox')).toBe('allow-same-origin allow-modals');
    expect(env.frames[0]?.removed).toBe(false);
    env.frames[0]?.win.fire('afterprint');
    await done;
    expect(env.frames[0]?.removed).toBe(true);
  });

  it('removes the frame and rejects when printing throws', async () => {
    const env = fakeDocument(() => {
      throw new Error('blocked');
    });
    const done = printHtml('<p>x</p>', { document: env.document });
    env.load();
    await expect(done).rejects.toThrow('blocked');
    expect(env.frames[0]?.removed).toBe(true);
  });

  it('cleans up after the timeout when no afterprint event arrives', async () => {
    vi.useFakeTimers();
    try {
      const env = fakeDocument(() => undefined);
      const done = printHtml('<p>x</p>', { document: env.document, timeoutMs: 50 });
      env.load();
      await vi.advanceTimersByTimeAsync(60);
      await done;
      expect(env.frames[0]?.removed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects without a browser document', async () => {
    await expect(printHtml('<p>x</p>')).rejects.toThrow('browser document');
  });
});
