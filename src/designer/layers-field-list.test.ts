import { describe, expect, it } from 'vitest';
import { canContain, layerGroups } from './Layers.js';
import { DEFAULT_MESSAGES, typeLabel } from './messages.js';

describe('field list in Layers', () => {
  it('shows as a leaf layer with its own label, not a container', () => {
    const document = {
      schemaVersion: '1.1.0',
      body: [
        {
          id: 'fl',
          type: 'fieldList',
          items: [{ id: 'a', label: ['A'], value: { path: 'x' } }],
        },
      ],
    };
    const [, bodyGroup] = layerGroups(document);
    expect(bodyGroup?.nodes).toEqual([
      { id: 'fl', type: 'fieldList', name: undefined, children: [] },
    ]);
    expect(canContain('fieldList')).toBe(false);
  });

  it('labels the type "Field list" instead of the raw type string', () => {
    expect(typeLabel(DEFAULT_MESSAGES, 'fieldList')).toBe('Field list');
  });
});
