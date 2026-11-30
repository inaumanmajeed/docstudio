import { useCallback, useState } from 'react';
import { isJsonValue, type JsonValue } from '../core/index.js';
import { printHtml } from '../pdf/index.js';
import { resolveActions, type ActionHandlers, type DocumentPayload } from './actions.js';
import { libraryStore } from './library.js';
import { useDesigner } from './context.js';
import { buildDocumentOutput, type DocumentOutput } from './canvas-html.js';
import { PreviewDialog } from './PreviewDialog.js';

type Busy = 'idle' | 'submitting';

export function ActionBar(props: ActionHandlers): React.JSX.Element | null {
  const ctx = useDesigner();
  const t = ctx.messages.actions;
  const [preview, setPreview] = useState<DocumentOutput | undefined>(undefined);
  const [busy, setBusy] = useState<Busy>('idle');
  const resolved = resolveActions(props, ctx.mode === 'component');
  const closePreview = useCallback(() => {
    setPreview(undefined);
  }, []);
  if (resolved.length === 0) return null;

  const payload = (): DocumentPayload => {
    const data: JsonValue = isJsonValue(ctx.data.sample) ? ctx.data.sample : {};
    return { template: ctx.editor.getState().document, data };
  };

  const render = (current: DocumentPayload): DocumentOutput =>
    buildDocumentOutput(current.template, current.data, {
      registry: ctx.registry,
      limits: ctx.editor.limits,
      ...(ctx.library === undefined ? {} : { components: libraryStore(ctx.library) }),
      ...(ctx.migrations === undefined ? {} : { migrations: ctx.migrations }),
      ...(ctx.formatters === undefined ? {} : { formatters: ctx.formatters }),
    });

  const view = (): void => {
    const current = payload();
    if (props.onView !== undefined) {
      props.onView(current);
      return;
    }
    setPreview(render(current));
  };

  const print = (): void => {
    const current = payload();
    if (props.onPrint !== undefined) {
      props.onPrint(current);
      return;
    }
    const result = render(current);
    if (!result.ok) {
      setPreview(result);
      ctx.announce(t.printFailed);
      return;
    }
    printHtml(result.html).then(
      () => {
        ctx.announce(t.printed);
      },
      () => {
        ctx.announce(t.printFailed);
      },
    );
  };

  const submit = (): void => {
    if (props.onSubmit === undefined || busy === 'submitting') return;
    const current = payload();
    setBusy('submitting');
    ctx.announce(t.submitting);
    Promise.resolve()
      .then(() => props.onSubmit?.(current))
      .then(
        () => {
          ctx.editor.markSaved();
          ctx.announce(t.submitted);
        },
        () => {
          ctx.announce(t.submitFailed);
        },
      )
      .finally(() => {
        setBusy('idle');
      });
  };

  const run = { view, print, submit } as const;
  const defaults = { view: t.view, print: t.print, submit: t.submit } as const;
  return (
    <>
      <div className="dsd-tgroup dsd-actions" role="group" aria-label={t.group}>
        {resolved.map((action) => (
          <button
            key={action.name}
            type="button"
            className={`dsd-btn dsd-action${action.name === 'submit' ? ' dsd-primary' : ''}`}
            data-action={action.name}
            disabled={action.name === 'submit' && busy === 'submitting'}
            onClick={run[action.name]}
          >
            {action.label ?? defaults[action.name]}
          </button>
        ))}
      </div>
      {preview === undefined ? null : <PreviewDialog result={preview} onClose={closePreview} />}
    </>
  );
}
