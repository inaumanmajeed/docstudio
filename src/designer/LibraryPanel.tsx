import { EmptyState } from './ui/primitives.js';
import { useMemo, useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { importsOf, planInstance, propNames } from './component-info.js';
import { insertTarget } from './insert-target.js';
import {
  COMPONENT_NAME,
  latestVersion,
  sortVersions,
  type Bump,
  type PublishedComponent,
} from './library.js';
import { PinsPanel } from './PinsPanel.js';
import { executePublish, planPublish, type PlanResult } from './publish-plan.js';
import { findDependents, type Dependent } from './references.js';
import { libraryEntries } from './upgrade.js';

function shortHash(hash: string): string {
  return hash.replace(/^[a-z0-9]+:/, '').slice(0, 12);
}

const BUMPS: readonly Bump[] = ['major', 'minor', 'patch'];

function isBump(value: string): value is Bump {
  return BUMPS.some((bump) => bump === value);
}

export function LibraryPanel(props: {
  readonly onPublish: ((published: PublishedComponent) => void) | undefined;
  readonly onOpenVersion: ((published: PublishedComponent) => void) | undefined;
}): React.JSX.Element {
  const ctx = useDesigner();
  const t = ctx.messages.library;
  const state = useEditorState(ctx.editor);
  const library = ctx.library;
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({});
  const [name, setName] = useState('');
  const [bump, setBump] = useState<Bump>('minor');
  const [notes, setNotes] = useState('');
  const [plan, setPlan] = useState<PlanResult | undefined>(undefined);
  const [outcome, setOutcome] = useState<string | undefined>(undefined);
  const [viewing, setViewing] = useState<PublishedComponent | undefined>(undefined);
  const [usedBy, setUsedBy] = useState<
    { readonly ref: string; readonly list: readonly Dependent[] } | undefined
  >(undefined);
  const summaries = useMemo(() => library?.list() ?? [], [library, revision]);
  const needle = query.trim().toLowerCase();
  const shown = summaries.filter(
    (entry) => needle === '' || entry.name.toLowerCase().includes(needle),
  );
  const canPublish = ctx.mode === 'component' && !ctx.readOnly;
  const dependentsOf = (ref: string): readonly Dependent[] =>
    library === undefined
      ? []
      : findDependents(
          { entries: () => [...libraryEntries(library), ...(ctx.catalog?.entries() ?? [])] },
          ref,
        );

  const insert = (componentName: string, version: string): void => {
    const record = library?.get(componentName, version);
    if (record === undefined) return;
    const ref = `${componentName}@${version}`;
    const current = ctx.editor.getState();
    const planned = planInstance(current.document, current.index, ref, propNames(record.template));
    const where = insertTarget(current.index, current.selection[0]);
    const imports = importsOf(planned.document);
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
          node: planned.node,
        },
      ],
    });
    ctx.announce(
      result.ok ? `${ctx.messages.inserted}: ${ref}` : `${ctx.messages.refused}: ${result.reason}`,
    );
  };

  const check = (): PlanResult | undefined => {
    if (library === undefined) return undefined;
    const result: PlanResult = state.valid
      ? planPublish({
          library,
          name,
          template: state.document,
          bump,
          notes,
          registry: ctx.registry,
        })
      : {
          ok: false,
          reason: 'the component is not valid',
          diagnostics: state.diagnostics.filter((entry) => entry.severity === 'error'),
        };
    setPlan(result);
    setOutcome(undefined);
    return result;
  };

  const publish = (): void => {
    if (library === undefined) return;
    const checked = check();
    if (checked === undefined || !checked.ok) return;
    const result = executePublish(library, checked.plan, state.document, new Date().toISOString());
    if (!result.ok) {
      setOutcome(`${ctx.messages.refused}: ${result.reason}`);
      return;
    }
    setRevision((value) => value + 1);
    setPlan(undefined);
    setNotes('');
    const label = `${t.publishedAs} ${result.published.name}@${result.published.version}`;
    setOutcome(label);
    ctx.announce(label);
    props.onPublish?.(result.published);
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
      {shown.length === 0 ? <EmptyState icon="component" title={t.empty} /> : null}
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
              <button
                type="button"
                className="dsd-btn"
                aria-label={`${t.view} ${entry.name} ${version}`}
                disabled={version === ''}
                onClick={() => {
                  const record = library?.get(entry.name, version);
                  setViewing(record);
                  if (record !== undefined) props.onOpenVersion?.(record);
                }}
              >
                {t.view}
              </button>
              {info === undefined ? null : (
                <p className="dsd-muted">
                  {info.notes === '' ? '' : `${info.notes} `}
                  {`${t.hash} ${shortHash(info.hash)}`}
                </p>
              )}
              <ul aria-label={`${entry.name} ${t.versions}`} className="dsd-versions">
                {[...entry.versions].reverse().map((item) => (
                  <li key={item.version} data-version={item.version}>
                    {`${item.version} ${item.publishedAt}`}{' '}
                    <button
                      type="button"
                      className="dsd-btn"
                      aria-label={`${t.usedBy} ${entry.name}@${item.version}`}
                      onClick={() => {
                        const ref = `${entry.name}@${item.version}`;
                        setUsedBy({ ref, list: dependentsOf(ref) });
                      }}
                    >
                      {t.usedBy}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {usedBy === undefined ? null : (
        <div role="group" aria-label={`${t.usedBy} ${usedBy.ref}`} data-testid="dependents">
          <h3>{`${t.usedBy} ${usedBy.ref}`}</h3>
          {usedBy.list.length === 0 ? <p>{t.noDependents}</p> : null}
          <ul>
            {usedBy.list.map((entry) => (
              <li key={entry.id} data-dependent={entry.id} data-direct={String(entry.direct)}>
                {entry.direct
                  ? `${entry.id} (${t.direct})`
                  : `${entry.id} (${t.through} ${entry.via.join(', ')})`}
              </li>
            ))}
          </ul>
        </div>
      )}
      <PinsPanel />
      {viewing === undefined ? null : (
        <div role="group" aria-label={t.readOnlyJson} data-testid="version-view">
          <h3>{`${viewing.name}@${viewing.version}`}</h3>
          <p className="dsd-muted">{`${t.hash} ${viewing.hash}`}</p>
          <textarea
            className="dsd-json"
            readOnly
            dir="ltr"
            aria-label={t.readOnlyJson}
            value={JSON.stringify(viewing.template, null, 2)}
          />
          <button
            type="button"
            className="dsd-btn"
            onClick={() => {
              setViewing(undefined);
            }}
          >
            {t.closeView}
          </button>
        </div>
      )}
      <div role="group" aria-label={t.publishTitle} data-testid="publish-form">
        <h3>{t.publishTitle}</h3>
        {canPublish ? null : <p>{t.cannotPublish}</p>}
        <label>
          {t.publishName}
          <input
            type="text"
            list="dsd-component-names"
            aria-label={t.publishName}
            dir="ltr"
            value={name}
            disabled={!canPublish}
            aria-invalid={name !== '' && !COMPONENT_NAME.test(name)}
            onChange={(event) => {
              setName(event.target.value);
              setPlan(undefined);
            }}
          />
          <datalist id="dsd-component-names">
            {summaries.map((entry) => (
              <option key={entry.name} value={entry.name} />
            ))}
          </datalist>
        </label>
        <label>
          {t.bump}
          <select
            aria-label={t.bump}
            value={bump}
            disabled={!canPublish}
            onChange={(event) => {
              if (isBump(event.target.value)) setBump(event.target.value);
              setPlan(undefined);
            }}
          >
            <option value="major">{t.major}</option>
            <option value="minor">{t.minor}</option>
            <option value="patch">{t.patch}</option>
          </select>
        </label>
        <label>
          {t.notesLabel}
          <textarea
            aria-label={t.notesLabel}
            value={notes}
            disabled={!canPublish}
            onChange={(event) => {
              setNotes(event.target.value);
              setPlan(undefined);
            }}
          />
        </label>
        <button
          type="button"
          className="dsd-btn"
          disabled={!canPublish}
          onClick={() => {
            check();
          }}
        >
          {t.check}
        </button>{' '}
        <button
          type="button"
          className="dsd-btn"
          disabled={!canPublish || name === ''}
          onClick={publish}
        >
          {t.publishAction}
        </button>
        {plan === undefined ? null : plan.ok ? (
          <dl data-testid="publish-plan">
            <dt>{t.nextVersion}</dt>
            <dd data-testid="plan-version">{plan.plan.version}</dd>
            <dt>{t.previousVersion}</dt>
            <dd data-testid="plan-previous">{plan.plan.previous ?? t.none}</dd>
            <dt>{t.hash}</dt>
            <dd data-testid="plan-hash">{shortHash(plan.plan.hash)}</dd>
            {plan.plan.bump === 'major' && plan.plan.previous !== undefined ? (
              <>
                <dt>{t.majorWarning}</dt>
                <dd data-testid="plan-dependents">
                  {String(dependentsOf(`${plan.plan.name}@${plan.plan.previous}`).length)}
                </dd>
              </>
            ) : null}
            <dt>{t.dependencies}</dt>
            <dd data-testid="plan-dependencies">
              {plan.plan.dependencies.length === 0 ? t.none : plan.plan.dependencies.join(', ')}
            </dd>
          </dl>
        ) : (
          <div className="dsd-error" role="alert" data-testid="publish-refusal">
            {`${ctx.messages.refused}: ${plan.reason}`}
            {plan.diagnostics.length > 0 ? (
              <ul>
                {plan.diagnostics.map((entry, position) => (
                  <li key={position}>{`${entry.code} ${entry.path}`}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
        {outcome === undefined ? null : (
          <p role="status" data-testid="publish-outcome">
            {outcome}
          </p>
        )}
      </div>
    </section>
  );
}
