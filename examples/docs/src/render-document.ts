import { renderDocument } from '../../../src/index.js';

export function run(): string {
  const result = renderDocument(
    {
      schemaVersion: '1.0.0',
      body: [{ id: 'hello', type: 'text', content: ['Hello ', { path: 'name' }] }],
    },
    { name: 'Ada' },
    { target: 'print', title: 'Greeting' },
  );
  if (!result.ok) {
    throw new Error(result.diagnostics.map((item) => item.message).join('; '));
  }
  return result.html;
}
