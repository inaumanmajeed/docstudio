import { compile, normalizeLimits, type Rdt } from '../../../src/core/index.js';

export function run(): Rdt {
  const limits = normalizeLimits({ maxTemplateNodes: 2000 });
  const result = compile({
    template: {
      schemaVersion: '1.0.0',
      body: [{ id: 'a', type: 'text', content: [{ path: 'missing' }] }],
    },
    data: {},
    config: { missingData: 'blank', page: { size: 'Letter', margins: 20 } },
    limits: limits.limits,
  });
  if (result.tree === undefined) throw new Error('did not compile');
  return result.tree;
}
