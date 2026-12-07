import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function run(): { regionIds: string[]; show: string[] } {
  const compiled = compile({
    template: {
      schemaVersion: '1.1.0',
      page: {
        regions: [
          {
            id: 'all-header',
            slot: 'header',
            show: 'all',
            height: 12,
            gap: 0,
            children: [{ id: 'brand', type: 'text', content: ['Northwind Clinic'] }],
          },
          {
            id: 'first-header',
            slot: 'header',
            show: 'first',
            height: 20,
            gap: 0,
            children: [{ id: 'title', type: 'text', content: ['Statement of account'] }],
          },
          {
            id: 'odd-footer',
            slot: 'footer',
            show: 'odd',
            height: 10,
            gap: 0,
            children: [{ id: 'pn', type: 'pageNumber', format: 'Page {n} of {total}' }],
          },
          {
            id: 'even-footer',
            slot: 'footer',
            show: 'even',
            height: 10,
            gap: 0,
            children: [{ id: 'cont', type: 'text', content: ['Continued'] }],
          },
        ],
      },
      body: [{ id: 'balance', type: 'text', content: ['Balance due: 120.00'] }],
    },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  const rendered = render(compiled.tree, { target: 'pdf' });
  if (rendered.diagnostics.some((item) => item.severity === 'error')) {
    throw new Error('the renderer reported errors');
  }
  const furniture = rendered.pdf?.furniture;
  if (furniture === undefined) throw new Error('expected a furniture overlay layout');
  return {
    regionIds: furniture.regions.map((region) => region.id ?? ''),
    show: furniture.regions.map((region) => region.show),
  };
}
