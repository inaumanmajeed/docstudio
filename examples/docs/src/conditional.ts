import { compile, type Rdt } from '../../../src/core/index.js';

export const template = {
  schemaVersion: '1.0.0',
  body: [
    {
      id: 'overdue',
      type: 'text',
      content: ['Payment overdue'],
      when: { fn: 'gt', args: [{ path: 'daysOverdue' }, 0] },
      styleWhen: [
        { when: { fn: 'gt', args: [{ path: 'daysOverdue' }, 30] }, style: { color: '#b42318' } },
      ],
    },
    { id: 'thanks', type: 'text', content: ['Thank you'] },
  ],
};

export function run(daysOverdue: number): Rdt {
  const result = compile({ template, data: { daysOverdue } });
  if (result.tree === undefined) throw new Error('did not compile');
  return result.tree;
}
