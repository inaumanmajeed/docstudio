import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  name: 'Statement',
  config: {
    page: {
      size: 'A4',
      orientation: 'landscape',
      margins: 15,
      direction: 'ltr',
      mode: 'flow',
      background: '#ffffff',
    },
    locale: 'en',
    missingData: 'placeholder',
  },
  page: {
    header: {
      height: 14,
      children: [{ id: 'brand', type: 'text', content: ['Northwind Clinic'] }],
    },
    footer: {
      height: 12,
      children: [{ id: 'pages', type: 'pageNumber', format: 'Page {n} of {total}' }],
    },
  },
  body: [{ id: 'title', type: 'text', content: [{ path: 'title' }] }],
};

export function run(): Rdt {
  const result = compile({ template, data: { title: 'Monthly statement' } });
  if (result.tree === undefined) throw new Error('the template did not compile');
  return result.tree;
}
