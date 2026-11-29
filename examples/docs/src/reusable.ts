import { compile, type ComponentStore, type Rdt } from '../../../src/core/index.js';

export function run(): Rdt {
  const store: ComponentStore = {
    get(name, version) {
      if (name === 'letterhead' && version === '1.0.0') {
        return {
          template: {
            schemaVersion: '1.0.0',
            body: [
              { id: 'org', type: 'text', content: [{ path: '$props.organisation' }] },
              { id: 'extra', type: 'slot', slot: 'extra' },
            ],
          },
        };
      }
      return undefined;
    },
  };
  const result = compile({
    template: {
      schemaVersion: '1.0.0',
      imports: [{ alias: 'head', ref: 'letterhead@1.0.0' }],
      body: [
        {
          id: 'top',
          type: 'component',
          ref: 'letterhead@1.0.0',
          props: { organisation: 'Northwind Clinic' },
          slots: { extra: [{ id: 'note', type: 'text', content: ['Open weekdays'] }] },
        },
      ],
    },
    data: {},
    components: store,
  });
  if (result.tree === undefined) throw new Error(JSON.stringify(result.diagnostics));
  return result.tree;
}
