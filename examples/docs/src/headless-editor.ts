import { createEditor } from '../../../src/designer/index.js';

export function run(): { before: number; after: number; undone: number } {
  const editor = createEditor({ template: { schemaVersion: '1.0.0', body: [] } });
  const count = (): number => editor.getState().index.entries.size;
  const before = count();
  const inserted = editor.execute({
    kind: 'insertType',
    container: { kind: 'body' },
    type: 'text',
  });
  if (!inserted.ok) throw new Error(inserted.reason);
  const after = count();
  editor.undo();
  return { before, after, undone: count() };
}
