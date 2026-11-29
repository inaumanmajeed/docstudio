import { createMemoryLibrary, executePublish, planPublish } from '../../../src/designer/index.js';

export function run(): { version: string; versions: readonly string[] } {
  const library = createMemoryLibrary();
  const template = {
    schemaVersion: '1.0.0',
    body: [{ id: 'title', type: 'text', content: [{ path: '$props.title' }] }],
  };
  const planned = planPublish({
    library,
    name: 'heading',
    template,
    bump: 'minor',
    notes: 'First',
  });
  if (!planned.ok) throw new Error(planned.reason);
  const outcome = executePublish(library, planned.plan, template, '2026-11-29T00:00:00.000Z');
  if (!outcome.ok) throw new Error(outcome.reason);
  const summary = library.list().find((entry) => entry.name === 'heading');
  return {
    version: outcome.published.version,
    versions: summary?.versions.map((item) => item.version) ?? [],
  };
}
