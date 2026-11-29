import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'allergies',
      type: 'repeater',
      source: { path: 'allergies' },
      as: 'allergy',
      children: [
        { id: 'name', type: 'text', content: [{ path: 'name' }, ' (', { path: '$index' }, ')'] },
      ],
      empty: [{ id: 'none', type: 'text', content: ['No allergies recorded'] }],
    },
  ],
};

export function run(allergies: readonly { name: string }[]): Rdt {
  const result = compile({ template, data: { allergies } });
  if (result.tree === undefined) throw new Error('did not compile');
  return result.tree;
}
