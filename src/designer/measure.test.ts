import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { measureDocument } from './measure.js';
import { buildIndex } from './model.js';

describe('measureDocument', () => {
  it('returns an empty measurement for a document that has no root element', () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>');
    const doc = dom.window.document;
    const root = doc.documentElement;
    doc.removeChild(root);
    expect(doc.documentElement).toBeNull();
    const measured = measureDocument(doc, buildIndex({ schemaVersion: '1.0.0', body: [] }));
    expect(measured.size).toEqual({ w: 0, h: 0 });
    expect(measured.geometry.items).toEqual([]);
    expect(measured.all.size).toBe(0);
  });

  it('measures an ordinary document', () => {
    const dom = new JSDOM('<!doctype html><html><body><p data-ds-id="a">x</p></body></html>');
    const index = buildIndex({
      schemaVersion: '1.0.0',
      body: [{ id: 'a', type: 'text', content: ['x'] }],
    });
    const measured = measureDocument(dom.window.document, index);
    expect(measured.geometry.items.map((item) => item.id)).toEqual(['a']);
  });
});
