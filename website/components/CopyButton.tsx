'use client';

import { useState } from 'react';

export function CopyButton({
  text,
  label,
}: {
  readonly text: string;
  readonly label: string;
}): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button copy-button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => {
            setCopied(false);
          }, 1800);
        });
      }}
    >
      <span className="copy-label" data-visible={!copied} aria-hidden={copied}>
        {label}
      </span>
      <span className="copy-label" data-visible={copied} aria-hidden={!copied}>
        Copied
      </span>
    </button>
  );
}
