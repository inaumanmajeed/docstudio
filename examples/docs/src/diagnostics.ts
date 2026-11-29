import { compile, type Diagnostic } from '../../../src/core/index.js';

export function run(): { ok: boolean; errors: Diagnostic[]; warnings: Diagnostic[] } {
  const result = compile({
    template: {
      schemaVersion: '1.0.0',
      config: { missingData: 'warn' },
      body: [{ id: 'who', type: 'text', content: [{ path: 'customer.name' }] }],
    },
    data: {},
  });
  return {
    ok: result.ok,
    errors: result.diagnostics.filter((item) => item.severity === 'error'),
    warnings: result.diagnostics.filter((item) => item.severity === 'warning'),
  };
}
