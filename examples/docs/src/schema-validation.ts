import {
  checkBindings,
  inferDataSchema,
  isJsonValue,
  validateTemplate,
  type Diagnostic,
  type JsonValue,
  type Template,
} from '../../../src/core/index.js';

export function run(): readonly Diagnostic[] {
  const template: Template = {
    schemaVersion: '1.0.0',
    body: [{ id: 'who', type: 'text', content: [{ path: 'customer.fullName' }] }],
  };
  const sample: unknown = { customer: { name: 'Ada' } };
  if (!isJsonValue(sample)) throw new Error('sample data must be JSON');
  const verdict = validateTemplate(template);
  if (!verdict.valid) return verdict.diagnostics;
  const jsonSample: JsonValue = sample;
  const schema = inferDataSchema(jsonSample);
  return checkBindings(template, schema);
}
