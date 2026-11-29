import {
  createDefaultRegistry,
  registerComponent,
  type Registry,
} from '../../../src/core/index.js';

export function run(): { registry: Registry; registered: boolean } {
  const registry = createDefaultRegistry();
  const outcome = registerComponent(registry, {
    type: 'callout',
    category: 'container',
    childSlots: ['children'],
  });
  return { registry, registered: outcome.registered };
}
