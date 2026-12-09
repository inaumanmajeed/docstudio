import { createIconRegistry, type IconRegistry } from 'docstudio/render';

export function createDemoIconRegistry(): IconRegistry {
  const registry = createIconRegistry();
  registry.register('check', {
    viewBox: '0 0 24 24',
    elements: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }],
    mode: 'stroke',
  });
  registry.register('shield', {
    viewBox: '0 0 24 24',
    elements: [{ tag: 'polygon', attrs: { points: '12,2 20,5 20,12 12,22 4,12 4,5' } }],
    mode: 'fill',
  });
  return registry;
}
