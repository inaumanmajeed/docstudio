import { EmptyState, Group } from './ui/primitives.js';
import { useMemo, useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { importsOf, planInstance, propNames } from './component-info.js';
import { resolveInsertTarget } from './insert-target.js';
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
import { libraryEntries, pinStatuses } from './upgrade.js';
import { Select } from './ui/Select.js';

function shortHash(hash: string): string {
  return hash.replace(/^[a-z0-9]+:/, '').slice(0, 12);
}

const BUMPS: readonly Bump[] = ['major', 'minor', 'patch'];

function isBump(value: string): value is Bump {
  return BUMPS.some((bump) => bump === value);
}

function formatPublished(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function LibraryPanel(props: {
  readonly onPublish: ((published: PublishedComponent) => void) | undefined;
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
  const summaries = useMemo(() => library?.list() ?? [], [library, revision]);
  const needle = query.trim().toLowerCase();
  const shown = summaries.filter(
    (entry) => needle === '' || entry.name.toLowerCase().includes(needle),
  );
  const canPublish = ctx.mode === 'component' && !ctx.readOnly;
  const hasPins = library !== undefined && pinStatuses(state.document, library).length > 0;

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
    const where = resolveInsertTarget(current.index, current.selection, ctx.targetRegion);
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
      <Group title={t.components} defaultOpen={!canPublish}>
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
              <li key={entry.name} data-component={entry.name} data-versions={versions.join(',')}>
                <strong>{entry.name}</strong>
                <label>
                  {t.version}
                  <Select
                    label={`${entry.name} ${t.version}`}
                    value={version}
                    options={[...versions].reverse().map((item) => ({ value: item, label: item }))}
                    onChange={(next) => {
                      setChosen({ ...chosen, [entry.name]: next });
                    }}
                  />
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
                    {info.notes === ''
                      ? formatPublished(info.publishedAt)
                      : `${info.notes} · ${formatPublished(info.publishedAt)}`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </Group>
      {hasPins ? (
        <Group title={t.pinsTitle} defaultOpen={false}>
          <PinsPanel />
        </Group>
      ) : null}
      {ctx.mode === 'component' ? (
        <Group title={t.publishTitle} defaultOpen={canPublish}>
          <div role="group" aria-label={t.publishTitle} data-testid="publish-form">
            <h3>{t.publishTitle}</h3>
            {canPublish ? null : <p>{t.cannotPublish}</p>}
            <label>
              {t.publishName}
              <input
                type="text"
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
            </label>
            {summaries.length === 0 || !canPublish ? null : (
              <div className="dsd-suggest" role="group" aria-label={t.newVersionOf}>
                <span className="dsd-muted">{t.newVersionOf}</span>
                {summaries.map((entry) => (
                  <button
                    key={entry.name}
                    type="button"
                    className="dsd-btn dsd-chip-btn"
                    onClick={() => {
                      setName(entry.name);
                      setPlan(undefined);
                    }}
                  >
                    {entry.name}
                  </button>
                ))}
              </div>
            )}
            <label>
              {t.bump}
              <Select
                label={t.bump}
                value={bump}
                disabled={!canPublish}
                options={[
                  { value: 'major', label: t.major },
                  { value: 'minor', label: t.minor },
                  { value: 'patch', label: t.patch },
                ]}
                onChange={(next) => {
                  if (isBump(next)) setBump(next);
                  setPlan(undefined);
                }}
              />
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
            <div className="dsd-btnrow">
              <button
                type="button"
                className="dsd-btn"
                disabled={!canPublish}
                onClick={() => {
                  check();
                }}
              >
                {t.check}
              </button>
              <button
                type="button"
                className="dsd-btn dsd-primary"
                disabled={!canPublish || name === ''}
                onClick={publish}
              >
                {t.publishAction}
              </button>
            </div>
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
        </Group>
      ) : null}
    </section>
  );
}
