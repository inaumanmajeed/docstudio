'use client';

import { useEffect } from 'react';

export function CopyEnhancer(): null {
  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest('[data-copy]');
      if (!(button instanceof HTMLElement)) return;
      const pre = button.closest('.code-frame')?.querySelector('pre');
      if (pre === null || pre === undefined) return;
      void navigator.clipboard.writeText(pre.textContent.trimEnd()).then(() => {
        button.textContent = 'Copied';
        window.setTimeout(() => {
          button.textContent = 'Copy';
        }, 1800);
      });
    };
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
    };
  }, []);
  return null;
}
