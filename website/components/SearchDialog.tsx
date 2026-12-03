'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

interface Entry {
  readonly title: string;
  readonly url: string;
  readonly section: string;
  readonly text: string;
}

function isEntry(value: unknown): value is Entry {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'title') === 'string' &&
    typeof Reflect.get(value, 'url') === 'string' &&
    typeof Reflect.get(value, 'section') === 'string' &&
    typeof Reflect.get(value, 'text') === 'string'
  );
}

function score(entry: Entry, terms: readonly string[]): number {
  const title = entry.title.toLowerCase();
  const text = entry.text.toLowerCase();
  let total = 0;
  for (const term of terms) {
    if (title === term) total += 30;
    else if (title.startsWith(term)) total += 18;
    else if (title.includes(term)) total += 10;
    else if (text.includes(term)) total += 2;
    else return 0;
  }
  return total;
}

export function SearchDialog(): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [entries, setEntries] = useState<readonly Entry[] | undefined>(undefined);
  const [query, setQuery] = useState('');

  const open = useCallback(() => {
    dialog.current?.showModal();
    input.current?.focus();
    if (entries === undefined) {
      void fetch('/search-index.json')
        .then((response) => response.json())
        .then((raw: unknown) => {
          setEntries(Array.isArray(raw) ? raw.filter(isEntry) : []);
        });
    }
  }, [entries]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (
        (event.key === 'k' && (event.metaKey || event.ctrlKey)) ||
        (event.key === '/' && !typing)
      ) {
        event.preventDefault();
        open();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const results = useMemo(() => {
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term !== '');
    if (terms.length === 0 || entries === undefined) return [];
    return entries
      .map((entry) => ({ entry, value: score(entry, terms) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 12)
      .map((item) => item.entry);
  }, [entries, query]);

  const go = (url: string): void => {
    dialog.current?.close();
    setQuery('');
    router.push(url);
  };

  return (
    <>
      <button
        type="button"
        className="search-trigger"
        onClick={open}
        aria-label="Search documentation"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>Search</span>
        <kbd>/</kbd>
      </button>
      <dialog ref={dialog} className="search-dialog" aria-label="Search">
        <div className="search-box">
          <button
            type="button"
            className="search-close"
            onClick={() => {
              dialog.current?.close();
            }}
          >
            Close (Esc)
          </button>
          <input
            ref={input}
            className="search-input"
            type="search"
            placeholder="Search docs, guides and API"
            aria-label="Search query"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            onKeyDown={(event) => {
              const first = results[0];
              if (event.key === 'Enter' && first !== undefined) go(first.url);
            }}
          />
          {query.trim() === '' ? (
            <p className="search-empty">Type to search every page of the documentation.</p>
          ) : results.length === 0 ? (
            <p className="search-empty" role="status">
              {entries === undefined ? 'Loading the index' : 'No results'}
            </p>
          ) : (
            <ul className="search-results">
              {results.map((entry) => (
                <li key={entry.url}>
                  <a
                    href={entry.url}
                    onClick={(event) => {
                      event.preventDefault();
                      go(entry.url);
                    }}
                  >
                    {entry.title}
                    <small>{entry.section}</small>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dialog>
    </>
  );
}
