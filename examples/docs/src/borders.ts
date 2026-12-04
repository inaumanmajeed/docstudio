import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function run(): string {
  const compiled = compile({
    template: {
      schemaVersion: '1.1.0',
      body: [
        {
          id: 'heading',
          type: 'text',
          content: ['Invoice'],
          style: { padding: [0, 0, 2, 0], border: { bottom: { width: 0.5, color: '#1f2933' } } },
        },
        { id: 'rule', type: 'divider', thickness: 0.3, color: '#9aa5b1', line: 'dashed' },
        {
          id: 'note',
          type: 'text',
          content: ['Payment due in 30 days'],
          style: {
            padding: [2, 4, 2, 4],
            border: {
              width: 0.3,
              color: '#d9e2ec',
              start: { width: 1.2, color: '#d64545' },
              top: { style: 'none' },
            },
          },
        },
      ],
    },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return render(compiled.tree, { target: 'screen' }).html;
}
