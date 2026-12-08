import { request } from 'node:http';
import { describe, expect, it } from 'vitest';
import { run as quickStart } from '../../examples/docs/src/quick-start.js';
import { run as templatePage } from '../../examples/docs/src/template-page.js';
import { run as components } from '../../examples/docs/src/components.js';
import { run as layout } from '../../examples/docs/src/layout.js';
import { run as binding } from '../../examples/docs/src/binding.js';
import { run as schemaValidation } from '../../examples/docs/src/schema-validation.js';
import { run as expressions } from '../../examples/docs/src/expressions.js';
import { run as conditional } from '../../examples/docs/src/conditional.js';
import { run as repeater } from '../../examples/docs/src/repeater.js';
import { run as table } from '../../examples/docs/src/table.js';
import { run as fieldList } from '../../examples/docs/src/field-list.js';
import { run as imageBinding } from '../../examples/docs/src/image-binding.js';
import { run as iconRegistry } from '../../examples/docs/src/icon-registry.js';
import { run as registry } from '../../examples/docs/src/registry.js';
import { run as reusable } from '../../examples/docs/src/reusable.js';
import { run as diagnostics } from '../../examples/docs/src/diagnostics.js';
import { run as renderHtml } from '../../examples/docs/src/render-html.js';
import { run as rtl } from '../../examples/docs/src/rtl.js';
import { run as pageRegions } from '../../examples/docs/src/page-regions.js';
import { run as configuration } from '../../examples/docs/src/configuration.js';
import { run as formatters } from '../../examples/docs/src/formatters.js';
import { run as borders } from '../../examples/docs/src/borders.js';
import { run as tableRules } from '../../examples/docs/src/table-rules.js';
import { run as migrations } from '../../examples/docs/src/migrations.js';
import { run as headlessEditor } from '../../examples/docs/src/headless-editor.js';
import { run as library } from '../../examples/docs/src/library.js';
import { run as pdfService } from '../../examples/docs/src/pdf-service.js';
import { run as pdfClient } from '../../examples/docs/src/pdf-client.js';
import { startHost } from '../../examples/docs/src/host-storage.js';
import { createDesignerElement } from '../../examples/docs/src/designer-embed.js';
import { run as renderDocumentExample } from '../../examples/docs/src/render-document.js';
import { printReport } from '../../examples/docs/src/browser-print.js';
import {
  createCustomDesigner,
  createMinimalDesigner,
} from '../../examples/docs/src/designer-actions.js';

function textOf(node: unknown): string {
  return JSON.stringify(node);
}

describe('documentation examples run against the real implementation', () => {
  it('quick start renders the greeting', () => {
    const html = quickStart();
    expect(html).toContain('Hello <bdi>Ada</bdi>');
    expect(html).toContain('<!doctype html>');
  });

  it('template page resolves page settings, header and footer', () => {
    const tree = templatePage();
    expect(tree.page.orientation).toBe('landscape');
    expect(tree.page.width).toBeCloseTo(297, 0);
    expect(tree.header).toBeDefined();
    expect(tree.footer).toBeDefined();
  });

  it('components compile without errors', () => {
    expect(components().filter((item) => item.severity === 'error')).toEqual([]);
  });

  it('layout resolves nested containers', () => {
    const tree = layout();
    expect(textOf(tree.body)).toContain('"kind":"stack"');
    expect(textOf(tree.body)).toContain('"kind":"fixed"');
    expect(textOf(tree.body)).toContain('"kind":"grid"');
  });

  it('binding falls back to another path', () => {
    expect(binding()).toEqual({ text: 'Ada', state: 'present' });
  });

  it('schema validation reports the unknown binding', () => {
    const found = schemaValidation();
    expect(found.some((item) => item.code === 'UNKNOWN_BINDING')).toBe(true);
  });

  it('expressions evaluate aggregates and formatters', () => {
    expect(expressions()).toEqual({ subtotal: 25.5, label: '$25.50' });
  });

  it('conditions hide and style nodes', () => {
    expect(textOf(conditional(0).body)).not.toContain('Payment overdue');
    const late = textOf(conditional(45).body);
    expect(late).toContain('Payment overdue');
    expect(late).toContain('#b42318');
  });

  it('repeater repeats and shows the empty region', () => {
    expect(textOf(repeater([{ name: 'Pollen' }, { name: 'Latex' }]).body)).toContain('Latex');
    expect(textOf(repeater([]).body)).toContain('No allergies recorded');
  });

  it('table builds rows and a footer aggregate', () => {
    const tree = table([
      { name: 'A', qty: 2, price: 10 },
      { name: 'B', qty: 1, price: 5.5 },
    ]);
    expect(textOf(tree.body)).toContain('25.5');
    expect(textOf(table([]).body)).toContain('No lines');
  });

  it('field list binds values and formats a spanning total field', () => {
    const tree = fieldList({
      number: 'PO-1042',
      date: '2026-01-15',
      customer: 'Example Co',
      total: 1234.5,
    });
    expect(textOf(tree.body)).toContain('PO-1042');
    expect(textOf(tree.body)).toContain('$1,234.50');
  });

  it('image src binds a per-tenant logo from data', () => {
    expect(imageBinding({ logoAssetId: 'acme-logo' })).toContain(
      'src="https://cdn.example.com/logos/acme-logo.png"',
    );
    expect(imageBinding({ logoAssetId: 'northwind-logo' })).toContain(
      'src="https://cdn.example.com/logos/northwind-logo.png"',
    );
  });

  it('icon registry draws a different registered icon in two unrelated documents', () => {
    const result = iconRegistry();
    expect(result.invoice).toContain('<path d="M20 6 9 17l-5-5"/>');
    expect(result.invoice).toContain('stroke="#15803d"');
    expect(result.labReport).toContain('<path d="M12 9v4"/>');
    expect(result.labReport).toContain('stroke="#b91c1c"');
  });

  it('registry accepts a custom component', () => {
    const result = registry();
    expect(result.registered).toBe(true);
    expect(result.registry.has('callout')).toBe(true);
  });

  it('reusable component expands with props and slots', () => {
    const text = textOf(reusable().body);
    expect(text).toContain('Northwind Clinic');
    expect(text).toContain('Open weekdays');
  });

  it('diagnostics separate warnings from errors', () => {
    const result = diagnostics();
    expect(result.warnings.some((item) => item.code === 'MISSING_DATA')).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('render targets differ', () => {
    const screen = renderHtml('screen');
    const print = renderHtml('print');
    const pdf = renderHtml('pdf');
    expect(screen).toContain('ds-sheet');
    expect(print).not.toContain('ds-sheet');
    expect(print).toContain('@page');
    expect(pdf).not.toContain('Page 1');
  });

  it('rtl output sets the direction', () => {
    const html = rtl();
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('شركة النور');
  });

  it('page regions resolve each show condition into its own furniture region', () => {
    const result = pageRegions();
    expect(result.regionIds).toEqual(['all-header', 'first-header', 'odd-footer', 'even-footer']);
    expect(result.show).toEqual(['all', 'first', 'odd', 'even']);
  });

  it('configuration applies the application config and limits', () => {
    const tree = configuration();
    expect(tree.page.width).toBeCloseTo(215.9, 0);
  });

  it('custom formatters run', () => {
    const text = textOf(formatters().body);
    expect(text).toContain('MRN-00000042');
    expect(text).toContain('$1,234.50');
  });

  it('borders draw the chosen sides and the divider line style', () => {
    const html = borders();
    expect(html).toContain('border-block-end:0.5mm solid #1f2933');
    expect(html).toContain('border-top:0.3mm dashed #9aa5b1');
    expect(html).toContain('border:0.3mm solid #d9e2ec;border-block-start:none');
    expect(html).toContain('border-inline-start:1.2mm solid #d64545');
  });

  it('table rules replace the built-in lines with the listed ones', () => {
    const html = tableRules();
    expect(html).toContain('border-block-end:0.4mm solid #1f2933');
    expect(html).toContain('border-inline-end:0.2mm dotted #d9e2ec');
    expect(html).toContain('border-block-end:0.5mm solid #1f2933 !important');
  });

  it('migrations upgrade the schema version', () => {
    expect(migrations()).toEqual({ applied: 2, schemaVersion: '1.1.0' });
  });

  it('headless editor inserts and undoes', () => {
    const result = headlessEditor();
    expect(result.after).toBe(result.before + 1);
    expect(result.undone).toBe(result.before);
  });

  it('library publishes the first version', () => {
    expect(library()).toEqual({ version: '1.0.0', versions: ['1.0.0'] });
  });

  it('designer embed builds a React element', () => {
    const element = createDesignerElement({ schemaVersion: '1.0.0', body: [] }, {});
    expect(typeof element.type).toBe('function');
  });

  it('pdf client posts the tree and reads the page count', async () => {
    let seenAuth: string | undefined;
    let seenBody = '';
    const outcome = await pdfClient((url, init) => {
      seenAuth = init.headers['authorization'];
      seenBody = init.body;
      expect(url).toBe('https://docs.example.com/api/pdf');
      const bytes = new TextEncoder().encode('%PDF-1.7 fake');
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: (name: string) => (name === 'x-docstudio-pages' ? '1' : null) },
        arrayBuffer: () => Promise.resolve(bytes.buffer.slice(0)),
        text: () => Promise.resolve(''),
      });
    });
    expect(outcome).toEqual({ ok: true, pages: 1 });
    expect(seenAuth).toBe('Bearer token');
    expect(JSON.parse(seenBody)).toHaveProperty('rdt');
  });

  it('pdf service renders a real PDF in Chromium', async () => {
    const result = await pdfService();
    expect(result.pages).toBe(1);
    expect(result.bytes).toBeGreaterThan(500);
  }, 60000);

  it('host storage example serves the API behind the authorizer', async () => {
    const running = startHost(0, 'secret');
    try {
      await new Promise<void>((resolve) => {
        if (running.server.listening) resolve();
        else running.server.once('listening', resolve);
      });
      const address = running.server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      const status = (headers: Record<string, string>): Promise<number> =>
        new Promise((resolve, reject) => {
          const call = request(
            { host: '127.0.0.1', port, path: '/api/templates', headers },
            (response) => {
              response.resume();
              resolve(response.statusCode ?? 0);
            },
          );
          call.on('error', reject);
          call.end();
        });
      expect(await status({})).toBe(401);
      expect(await status({ authorization: 'Bearer secret' })).toBe(200);
    } finally {
      await new Promise<void>((resolve) => {
        running.server.close(() => {
          resolve();
        });
      });
      await running.pdf.close();
    }
  });

  it('render-document renders data in one call', () => {
    expect(renderDocumentExample()).toContain('<bdi>Ada</bdi>');
  });

  it('browser-print prints the rendered document through the print helper', async () => {
    const calls: string[] = [];
    const listeners = new Map<string, () => void>();
    const frame = {
      style: { cssText: '' },
      srcdoc: '',
      contentWindow: {
        focus: () => undefined,
        print: () => {
          calls.push('print');
          listeners.get('afterprint')?.();
        },
        addEventListener: (name: string, listener: () => void) => {
          listeners.set(name, listener);
        },
      },
      setAttribute: () => undefined,
      addEventListener: (_name: string, listener: () => void) => {
        queueMicrotask(listener);
      },
      remove: () => {
        calls.push('removed');
      },
    };
    await printReport(
      { schemaVersion: '1.0.0', body: [{ id: 'a', type: 'text', content: ['Hi'] }] },
      {},
      { document: { createElement: () => frame, body: { append: () => undefined } } },
    );
    expect(calls).toEqual(['print', 'removed']);
    expect(frame.srcdoc).toContain('Hi');
    await expect(printReport({ nonsense: true }, {})).rejects.toThrow();
  });

  it('designer actions examples pass the documented props', () => {
    const propOf = (element: object, key: string): unknown => {
      const props: unknown = Reflect.get(element, 'props');
      return typeof props === 'object' && props !== null ? Reflect.get(props, key) : undefined;
    };
    const minimal = createMinimalDesigner(() => Promise.resolve());
    expect(typeof propOf(minimal, 'onSubmit')).toBe('function');
    const custom = createCustomDesigner(
      () => undefined,
      () => undefined,
    );
    expect(propOf(custom, 'actions')).toEqual({ print: false, submit: { label: 'Save report' } });
    expect(typeof propOf(custom, 'onView')).toBe('function');
  });
});
