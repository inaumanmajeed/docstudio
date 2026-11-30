import { useEffect, useLayoutEffect, useRef } from 'react';
import { FRAME_CSP, type DocumentOutput } from './canvas-html.js';
import { useDesigner } from './context.js';

export interface PreviewDialogProps {
  readonly result: DocumentOutput;
  readonly onClose: () => void;
}

export function PreviewDialog(props: PreviewDialogProps): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.actions;
  const close = useRef<HTMLButtonElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const { onClose } = props;
  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);
  const { html } = props.result;
  const title = t.previewTitle;
  useLayoutEffect(() => {
    const host = slot.current;
    if (host === null || html === '') return;
    const frame = host.ownerDocument.createElement('iframe');
    frame.className = 'dsd-modal-frame';
    frame.setAttribute('title', title);
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('csp', FRAME_CSP);
    frame.srcdoc = html;
    host.replaceChildren(frame);
    return () => {
      frame.remove();
    };
  }, [html, title]);
  const errors = props.result.diagnostics.filter((entry) => entry.severity === 'error');
  const warnings = props.result.diagnostics.filter((entry) => entry.severity === 'warning');
  const showDocument = html !== '';
  return (
    <div
      className="dsd-modal"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dsd-modal-card" role="dialog" aria-modal="true" aria-label={t.previewTitle}>
        <header className="dsd-modal-head">
          <h2>{t.previewTitle}</h2>
          {warnings.length > 0 && errors.length === 0 ? (
            <span className="dsd-muted" data-testid="preview-warnings">
              {`${String(warnings.length)} ${t.warnings}`}
            </span>
          ) : null}
          <span className="dsd-spacer" />
          <button ref={close} type="button" className="dsd-btn dsd-primary" onClick={onClose}>
            {t.close}
          </button>
        </header>
        {errors.length > 0 ? (
          <div className="dsd-alert" role="alert" data-testid="preview-errors">
            <strong>{t.cannotRender}</strong>
            <ul>
              {errors.map((entry, position) => (
                <li key={`${entry.code}${entry.path}${String(position)}`}>
                  <code>{entry.code}</code> {entry.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {showDocument ? <div ref={slot} className="dsd-modal-slot" /> : null}
      </div>
    </div>
  );
}
