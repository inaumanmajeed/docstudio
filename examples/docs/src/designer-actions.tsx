import { Designer, type DocumentPayload } from '../../../src/designer/index.js';

export function createMinimalDesigner(
  save: (payload: DocumentPayload) => Promise<void>,
): React.JSX.Element {
  return <Designer onSubmit={save} />;
}

export function createCustomDesigner(
  save: (payload: DocumentPayload) => void,
  show: (payload: DocumentPayload) => void,
): React.JSX.Element {
  return (
    <Designer
      actions={{ print: false, submit: { label: 'Save report' } }}
      onSubmit={save}
      onView={show}
    />
  );
}
