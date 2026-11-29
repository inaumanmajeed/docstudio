import { describe, expect, it } from 'vitest';
import { compile, createDefaultRegistry } from '../core/index.js';
import { render } from '../render/index.js';
import { buildCanvasHtml } from './canvas-html.js';
import { createEditor } from './editor.js';
import { loadData, loadTemplate } from './golden.fixture.js';

const CHROME = /<style data-designer-canvas>[^<]*<\/style>/;

describe('canvas preview chrome', () => {
  it('only adds a canvas stylesheet and leaves the rendered document identical', () => {
    for (const name of ['invoice', 'certificate', 'flow-report'] as const) {
      for (const target of ['screen', 'print', 'pdf'] as const) {
        const data = loadData(name);
        const template = createEditor({ template: loadTemplate(name) }).getState().template;
        const canvas = buildCanvasHtml({ template, data, target });
        const compiled = compile({
          template: loadTemplate(name),
          data,
          registry: createDefaultRegistry(),
        });
        if (compiled.tree === undefined) throw new Error('compile failed');
        const output = render(compiled.tree, { target });
        expect(canvas.html).toMatch(CHROME);
        expect(canvas.html.replace(CHROME, '')).toBe(output.html);
      }
    }
  });

  it('removes the screen preview bands and shadow from the canvas only', () => {
    const canvas = buildCanvasHtml({
      template: createEditor({ template: loadTemplate('invoice') }).getState().template,
      data: loadData('invoice'),
      target: 'screen',
    });
    const css = CHROME.exec(canvas.html)?.[0] ?? '';
    expect(css).toContain('html{background:none!important;overflow:hidden!important}');
    expect(css).toContain('body{padding:0!important}');
    expect(css).toContain('.ds-sheet{box-shadow:none!important}');
  });
});
