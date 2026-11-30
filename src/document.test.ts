import { describe, expect, it } from 'vitest';
import { renderDocument } from './document.js';

const TEMPLATE = {
  schemaVersion: '1.0.0',
  body: [{ id: 'hello', type: 'text', content: ['Hello ', { path: 'name' }] }],
};

describe('renderDocument', () => {
  it('compiles and renders a template with data in one call', () => {
    const result = renderDocument(TEMPLATE, { name: 'Ada' });
    expect(result.ok).toBe(true);
    expect(result.html).toContain('<bdi>Ada</bdi>');
    expect(result.diagnostics.filter((entry) => entry.severity === 'error')).toEqual([]);
  });

  it('defaults to the print target and accepts another target', () => {
    expect(renderDocument(TEMPLATE, {}).html).toContain('@page');
    expect(renderDocument(TEMPLATE, {}, { target: 'screen' }).html).not.toContain('@page');
  });

  it('escapes hostile data', () => {
    const result = renderDocument(TEMPLATE, { name: '<img src=x onerror=alert(1)>' });
    expect(result.html).not.toContain('<img src=x');
  });

  it('reports a template that does not compile without throwing', () => {
    const result = renderDocument({ nonsense: true }, {});
    expect(result.ok).toBe(false);
    expect(result.html).toBe('');
    expect(result.diagnostics.length).toBeGreaterThan(0);
  });

  it('passes the title and compile options through', () => {
    const result = renderDocument(TEMPLATE, {}, { title: 'My report', compile: { trace: false } });
    expect(result.html).toContain('<title>My report</title>');
  });

  it('is not ok when a diagnostic is an error', () => {
    const result = renderDocument(
      { schemaVersion: '1.0.0', body: [{ id: 'a', type: 'nope' }] },
      {},
    );
    expect(result.ok).toBe(false);
  });
});
