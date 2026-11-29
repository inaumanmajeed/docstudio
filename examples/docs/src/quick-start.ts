import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function run(): string {
  const template = {
    schemaVersion: '1.0.0',
    body: [{ id: 'greeting', type: 'text', content: ['Hello ', { path: 'name' }] }],
  };
  const compiled = compile({ template, data: { name: 'Ada' } });
  if (compiled.tree === undefined) throw new Error('the template did not compile');
  return render(compiled.tree, { target: 'screen' }).html;
}
