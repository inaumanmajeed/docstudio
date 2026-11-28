import { useMemo, useState } from 'react';
import { useDesigner } from './context.js';
import { importsOf, planInstance, propNames } from './component-info.js';
import { insertTarget } from './insert-target.js';
import { latestVersion, sortVersions } from './library.js';

export function LibraryPanel(): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.library;
  const library = ctx.library;
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({});
  const summaries = useMemo(() => library?.list() ?? [], [library]);
  const needle = query.trim().toLowerCase();
  const shown = summaries.filter(
    (entry) => needle === '' || entry.name.toLowerCase().includes(needle),
  );

  const insert = (name: string, version: string): void => {
    const record = library?.get(name, version);
    if (record === undefined) return;
    const ref = `${name}@${version}`;
    const current = ctx.editor.getState();
    const plan = planInstance(current.document, current.index, ref, propNames(record.template));
    const where = insertTarget(current.index, current.selection[0]);
    const imports = importsOf(plan.document);
    const importsChanged = JSON.stringify(imports) !== JSON.stringify(importsOf(current.document));
    const result = ctx.editor.execute({
      kind: 'batch',
      label: 'insert component',
      commands: [
        ...(importsChanged
          ? [
              {
                kind: 'set' as const,
                target: { kind: 'template' as const },
                path: ['imports'],
                value: imports,
              },
            ]
          : []),
        {
          kind: 'insert',
          container: where.container,
          ...(where.index === undefined ? {} : { index: where.index }),
          node: plan.node,
        },
      ],
    });
    ctx.announce(
      result.ok ? `${ctx.messages.inserted}: ${ref}` : `${ctx.messages.refused}: ${result.reason}`,
    );
  };

  return (
    <section className="dsd-panel" aria-label={t.tab}>
      <h2>{t.tab}</h2>
      <label>
        {t.search}
        <input
          type="search"
          aria-label={t.search}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>
      {shown.length === 0 ? <p>{t.empty}</p> : null}
      <ul className="dsd-library" aria-label={t.tab}>
        {shown.map((entry) => {
          const versions = sortVersions(entry.versions.map((item) => item.version));
          const version = chosen[entry.name] ?? latestVersion(entry) ?? '';
          const info = entry.versions.find((item) => item.version === version);
          return (
            <li key={entry.name} data-component={entry.name}>
              <strong>{entry.name}</strong>
              <label>
                {t.version}
                <select
                  aria-label={`${entry.name} ${t.version}`}
                  value={version}
                  onChange={(event) => {
                    setChosen({ ...chosen, [entry.name]: event.target.value });
                  }}
                >
                  {[...versions].reverse().map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.insert} ${entry.name}`}
                disabled={ctx.readOnly || version === ''}
                onClick={() => {
                  insert(entry.name, version);
                }}
              >
                {t.insert}
              </button>
              {info === undefined ? null : (
                <p className="dsd-muted">
                  {info.notes === '' ? '' : `${info.notes} `}
                  {`${t.hash} ${info.hash.slice(0, 12)}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
