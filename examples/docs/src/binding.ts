import { compile, createBinder, rootScope, parseExpression } from '../../../src/core/index.js';

export function run(): { text: string; state: string } {
  const data = { customer: { name: 'Ada', tags: ['vip'] }, total: 0 };
  const parsed = parseExpression({
    path: 'customer.nickname',
    fallback: { path: 'customer.name' },
  });
  if (parsed.expression === undefined) throw new Error('invalid expression');
  const binder = createBinder({ policy: 'placeholder' });
  const bound = binder.bindText(parsed.expression, rootScope(data));
  const compiled = compile({
    template: {
      schemaVersion: '1.0.0',
      body: [{ id: 'who', type: 'text', content: ['Total: ', { path: 'total' }] }],
    },
    data,
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return { text: bound.text, state: bound.state };
}
