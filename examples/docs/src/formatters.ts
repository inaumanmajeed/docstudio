import {
  compile,
  createFormatterRegistry,
  registerFormatter,
  type Rdt,
} from '../../../src/core/index.js';

export function run(): Rdt {
  const formatters = createFormatterRegistry({ locale: 'en' });
  registerFormatter(formatters, 'mrn', (value) =>
    typeof value === 'string' ? `MRN-${value.padStart(8, '0')}` : undefined,
  );
  const result = compile({
    template: {
      schemaVersion: '1.0.0',
      body: [
        {
          id: 'id',
          type: 'text',
          content: [{ fn: 'format', args: ['mrn', { path: 'patient.id' }] }],
        },
        {
          id: 'amount',
          type: 'text',
          content: [{ fn: 'format', args: ['currency', { path: 'amount' }, 'USD'] }],
        },
      ],
    },
    data: { patient: { id: '42' }, amount: 1234.5 },
    formatters,
  });
  if (result.tree === undefined) throw new Error('did not compile');
  return result.tree;
}
