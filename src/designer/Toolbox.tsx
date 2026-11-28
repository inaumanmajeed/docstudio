import { useDraggable } from '@dnd-kit/core';
import { useDesigner, useEditorState } from './context.js';
import { insertTarget } from './insert-target.js';
import { typeLabel } from './messages.js';

function ToolItem(props: { readonly type: string }): React.JSX.Element {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `tool:${props.type}`,
    data: { kind: 'tool', type: props.type },
    disabled: ctx.readOnly,
  });
  const label = typeLabel(ctx.messages, props.type);
  const insert = (): void => {
    const where = insertTarget(state.index, state.selection[0]);
    const result = ctx.editor.execute({
      kind: 'insertType',
      container: where.container,
      ...(where.index === undefined ? {} : { index: where.index }),
      type: props.type,
    });
    ctx.announce(
      result.ok
        ? `${ctx.messages.inserted}: ${label}`
        : `${ctx.messages.refused}: ${result.reason}`,
    );
  };
  return (
    <button
      type="button"
      ref={setNodeRef}
      className="dsd-btn dsd-tool"
      disabled={ctx.readOnly}
      onClick={insert}
      data-tool={props.type}
      {...attributes}
      {...listeners}
    >
      {label}
    </button>
  );
}

export function Toolbox(): React.JSX.Element {
  const ctx = useDesigner();
  const types = ctx.registry
    .types()
    .filter((type) => Object.hasOwn(ctx.factories, type))
    .sort();
  return (
    <section className="dsd-panel" aria-label={ctx.messages.toolbox}>
      <h2>{ctx.messages.toolbox}</h2>
      <div className="dsd-tools">
        {types.map((type) => (
          <ToolItem key={type} type={type} />
        ))}
      </div>
    </section>
  );
}
