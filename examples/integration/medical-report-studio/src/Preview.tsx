import { useEffect, useMemo, useRef } from 'react';
import { compile, type JsonValue } from 'docstudio/core';
import { render } from 'docstudio/render';

export interface PreviewProps {
  readonly template: JsonValue;
  readonly data: JsonValue;
  readonly onClose: () => void;
}

export function Preview(props: PreviewProps): React.JSX.Element {
  const closeButton = useRef<HTMLButtonElement>(null);
  const { onClose } = props;
  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);
  const output = useMemo(() => {
    const compiled = compile({ template: props.template, data: props.data });
    if (compiled.tree === undefined) {
      return { html: undefined, problems: compiled.diagnostics.map((item) => item.message) };
    }
    const rendered = render(compiled.tree, { target: 'print' });
    return {
      html: rendered.html,
      problems: [...compiled.diagnostics, ...rendered.diagnostics].map((item) => item.message),
    };
  }, [props.template, props.data]);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Report preview">
      <div className="modal-card">
        <header className="modal-head">
          <h2>Preview</h2>
          <span className="muted" data-testid="preview-state">
            {output.html === undefined
              ? 'Could not render'
              : `Rendered with the print target, ${String(output.problems.length)} diagnostics`}
          </span>
          <span className="spacer" />
          <button
            type="button"
            className="btn"
            disabled={output.html === undefined}
            onClick={() => {
              const frame = document.querySelector<HTMLIFrameElement>(
                'iframe[title="Rendered report"]',
              );
              frame?.contentWindow?.print();
            }}
          >
            Print
          </button>
          <button ref={closeButton} type="button" className="btn primary" onClick={props.onClose}>
            Close
          </button>
        </header>
        {output.html === undefined ? (
          <ul className="problems">
            {output.problems.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        ) : (
          <iframe
            title="Rendered report"
            className="preview-frame"
            sandbox="allow-modals allow-same-origin"
            srcDoc={output.html}
          />
        )}
      </div>
    </div>
  );
}
