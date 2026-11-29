import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function run(): string {
  const compiled = compile({
    template: {
      schemaVersion: '1.0.0',
      config: { page: { direction: 'rtl' }, locale: 'ar' },
      body: [{ id: 'title', type: 'text', content: ['كشف الحساب: ', { path: 'company' }] }],
    },
    data: { company: 'شركة النور' },
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return render(compiled.tree, { target: 'screen', lang: 'ar' }).html;
}
