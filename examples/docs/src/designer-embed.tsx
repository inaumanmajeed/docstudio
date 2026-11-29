import { createDefaultRegistry } from '../../../src/core/index.js';
import { Designer, createEditor, createMemoryLibrary } from '../../../src/designer/index.js';

export function createDesignerElement(stored: unknown, sample: unknown): React.JSX.Element {
  const registry = createDefaultRegistry();
  const editor = createEditor({ template: stored, registry });
  const library = createMemoryLibrary();
  return (
    <Designer
      editor={editor}
      registry={registry}
      sampleData={sample}
      library={library}
      initialFit="page"
      onChange={() => undefined}
    />
  );
}
