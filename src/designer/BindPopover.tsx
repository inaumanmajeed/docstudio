import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDesigner, useEditorState } from './context.js';
import { pathChoices, scopeFor } from './data-context.js';

export interface BindPopoverProps {
  readonly nodeId: string;
  readonly anchor: DOMRect;
  readonly onClose: () => void;
}

export function BindPopover(props: BindPopoverProps): React.JSX.Element | null {
  const ctx = useDesigner();
  const state = useEditorState(ctx.editor);
  const list = useRef<HTMLDivElement>(null);
  const { onClose } = props;
  const choices = useMemo(
    () =>
      pathChoices(scopeFor(ctx.data, state.index, props.nodeId)).filter(
        (c) => c.type !== 'object' && c.type !== 'array',
      ),
    [ctx.data, state.index, props.nodeId],
  );
  useEffect(() => {
    const away = (event: PointerEvent): void => {
      if (event.target instanceof Node && list.current?.contains(event.target) === true) return;
      onClose();
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key);
    list.current?.querySelector('button')?.focus();
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key);
    };
  }, [onClose]);
  const host = document.querySelector('.dsd-root');
  if (host === null) return null;
  const left = Math.max(8, Math.min(props.anchor.left, window.innerWidth - 268));
  const below = window.innerHeight - props.anchor.bottom > 220;
  return createPortal(
    <div
      ref={list}
      className="dsd-bind-pop"
      role="dialog"
      aria-label={ctx.messages.bindValue}
      style={{
        left,
        ...(below
          ? { top: props.anchor.bottom + 4 }
          : { bottom: window.innerHeight - props.anchor.top + 4 }),
      }}
    >
      <h3>{ctx.messages.bindValue}</h3>
      {choices.length === 0 ? (
        <p>{ctx.messages.noBindablePaths}</p>
      ) : (
        <ul>
          {choices.map((choice) => (
            <li key={choice.path}>
              <button
                type="button"
                onClick={() => {
                  ctx.editor.execute({
                    kind: 'set',
                    target: { kind: 'node', id: props.nodeId },
                    path: ['content'],
                    value: [{ path: choice.path }],
                  });
                  onClose();
                }}
              >
                <code>{choice.path}</code>
                <span>{choice.type}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>,
    host,
  );
}
