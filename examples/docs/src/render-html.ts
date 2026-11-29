import { compile } from '../../../src/core/index.js';
import { render, type RenderTarget } from '../../../src/render/index.js';

export function run(target: RenderTarget): string {
  const compiled = compile({
    template: {
      schemaVersion: '1.0.0',
      page: {
        footer: { height: 10, children: [{ id: 'pg', type: 'pageNumber', format: 'Page {n}' }] },
      },
      body: [{ id: 'hello', type: 'text', content: ['Hello'] }],
    },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  const rendered = render(compiled.tree, { target, title: 'Hello', lang: 'en' });
  if (rendered.diagnostics.some((item) => item.severity === 'error')) {
    throw new Error('the renderer reported errors');
  }
  return rendered.html;
}
