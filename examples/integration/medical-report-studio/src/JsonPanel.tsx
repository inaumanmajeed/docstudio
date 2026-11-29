import { useState } from 'react';
import type { JsonValue } from 'docstudio/core';

export interface JsonPanelProps {
  readonly saved: { readonly template: JsonValue; readonly at: Date } | undefined;
  readonly open: boolean;
  readonly onToggle: () => void;
}

export function JsonPanel(props: JsonPanelProps): React.JSX.Element {
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const text = props.saved === undefined ? '' : JSON.stringify(props.saved.template, null, 2);
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
  };
  return (
    <section className="json-panel" data-open={props.open} aria-label="Saved template JSON">
      <header className="json-head">
        <button type="button" className="link" aria-expanded={props.open} onClick={props.onToggle}>
          Saved template JSON
        </button>
        <span className="muted" data-testid="json-meta">
          {props.saved === undefined
            ? 'Nothing saved yet'
            : `${String(text.length)} characters, saved ${props.saved.at.toLocaleTimeString()}`}
        </span>
        <span className="spacer" />
        <button
          type="button"
          className="btn"
          disabled={props.saved === undefined}
          onClick={() => void copy()}
        >
          Copy JSON
        </button>
        <span role="status" className="muted" data-testid="copy-state">
          {copied === 'copied' ? 'Copied to clipboard' : copied === 'failed' ? 'Copy failed' : ''}
        </span>
      </header>
      {props.open ? (
        <pre className="json-view" data-testid="json-view" tabIndex={0}>
          {props.saved === undefined ? 'Click Save Template to see the template here.' : text}
        </pre>
      ) : null}
    </section>
  );
}
