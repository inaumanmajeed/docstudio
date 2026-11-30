import { useState } from 'react';
import type { Diagnostic } from '../core/index.js';
import { useDesigner, useEditorState } from './context.js';
import { sortVersions } from './library.js';
import { repinAll } from './references.js';
import {
  pinStatuses,
  previewRepin,
  upgradeAllToLatest,
  type Impact,
  type PinStatus,
} from './upgrade.js';
import { Select } from './ui/Select.js';

function describe(entry: Diagnostic): string {
  return `${entry.code} ${entry.path}`;
}

export function PinsPanel(): React.JSX.Element | null {
  const ctx = useDesigner();
  const t = ctx.messages.library;
  const state = useEditorState(ctx.editor);
  const library = ctx.library;
  const [targets, setTargets] = useState<Readonly<Record<string, string>>>({});
  const [shown, setShown] = useState<{ readonly ref: string; readonly impact: Impact } | undefined>(
    undefined,
  );
  if (library === undefined) return null;
  const statuses = pinStatuses(state.document, library);
  const document = state.document;

  const targetOf = (status: PinStatus): string =>
    targets[status.ref] ?? status.latest ?? status.version ?? '';

  const preview = (status: PinStatus): Impact => {
    const result = previewRepin({
      document,
      from: status.ref,
      to: `${status.name}@${targetOf(status)}`,
      library,
      data: ctx.data.sample,
      component: ctx.mode === 'component',
      registry: ctx.registry,
      ...(ctx.migrations === undefined ? {} : { migrations: ctx.migrations }),
    });
    setShown({ ref: status.ref, impact: result });
    return result;
  };

  const apply = (status: PinStatus, all: boolean): void => {
    const impact = preview(status);
    if (!impact.ok) {
      ctx.announce(`${ctx.messages.refused}: ${impact.reason}`);
      return;
    }
    const next = all ? repinAll(document, status.name, targetOf(status)).document : impact.document;
    const result = ctx.editor.execute(
      { kind: 'replaceDocument', document: next },
      { label: 'pins' },
    );
    ctx.announce(
      result.ok
        ? `${t.applied}: ${status.name}@${targetOf(status)}`
        : `${ctx.messages.refused}: ${result.reason}`,
    );
  };

  const upgradeAll = (): void => {
    const next = upgradeAllToLatest(document, library);
    if (next.changed === 0) return;
    const result = ctx.editor.execute(
      { kind: 'replaceDocument', document: next.document },
      { label: 'pins' },
    );
    ctx.announce(result.ok ? t.applied : `${ctx.messages.refused}: ${result.reason}`);
  };

  return (
    <div role="group" aria-label={t.pinsTitle} data-testid="pins">
      <h3>{t.pinsTitle}</h3>
      {statuses.length === 0 ? <p>{t.noPins}</p> : null}
      <button
        type="button"
        className="dsd-btn"
        disabled={ctx.readOnly || !statuses.some((entry) => entry.newer)}
        onClick={upgradeAll}
      >
        {t.upgradeAll}
      </button>
      <ul className="dsd-pins">
        {statuses.map((status) => {
          const target = targetOf(status);
          const others = status.versions.filter((version) => version !== status.version);
          const goingUp =
            status.version !== undefined &&
            status.versions.indexOf(target) > status.versions.indexOf(status.version);
          const label = !status.known
            ? t.statusUnknown
            : status.newer
              ? `${t.statusNewer}: ${status.latest ?? ''}`
              : t.statusCurrent;
          return (
            <li key={status.ref} data-pin={status.ref}>
              <strong>{status.ref}</strong> <span data-testid="pin-status">{label}</span>
              {others.length === 0 ? null : (
                <>
                  <label>
                    {t.targetVersion}
                    <Select
                      label={`${status.name} ${t.targetVersion}`}
                      value={target}
                      options={sortVersions(others)
                        .reverse()
                        .map((version) => ({ value: version, label: version }))}
                      onChange={(next) => {
                        setTargets({ ...targets, [status.ref]: next });
                        setShown(undefined);
                      }}
                    />
                  </label>
                  <div className="dsd-pin-actions">
                    <button
                      type="button"
                      className="dsd-btn"
                      aria-label={`${t.previewImpact} ${status.ref}`}
                      onClick={() => {
                        preview(status);
                      }}
                    >
                      {t.previewImpact}
                    </button>
                    <button
                      type="button"
                      className="dsd-btn"
                      aria-label={`${goingUp ? t.upgrade : t.rollback} ${status.ref}`}
                      disabled={ctx.readOnly || !status.known}
                      onClick={() => {
                        apply(status, false);
                      }}
                    >
                      {goingUp ? t.upgrade : t.rollback}
                    </button>
                    <button
                      type="button"
                      className="dsd-btn"
                      aria-label={`${t.moveAll} ${status.name}`}
                      disabled={ctx.readOnly || !status.known}
                      onClick={() => {
                        apply(status, true);
                      }}
                    >
                      {t.moveAll}
                    </button>
                  </div>
                </>
              )}
              {shown?.ref !== status.ref ? null : shown.impact.ok ? (
                <div data-testid="impact">
                  <h4>{t.impactTitle}</h4>
                  <p>
                    {`${t.problemsBefore}: `}
                    <span data-testid="impact-before">{shown.impact.before.length}</span>
                    {` ${t.problemsAfter}: `}
                    <span data-testid="impact-after">{shown.impact.after.length}</span>
                  </p>
                  <p>{t.newProblems}</p>
                  <ul data-testid="impact-added">
                    {shown.impact.added.map((entry, position) => (
                      <li key={position}>{describe(entry)}</li>
                    ))}
                  </ul>
                  <p>{t.resolvedProblems}</p>
                  <ul data-testid="impact-resolved">
                    {shown.impact.resolved.map((entry, position) => (
                      <li key={position}>{describe(entry)}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="dsd-error" role="alert">
                  {`${ctx.messages.refused}: ${shown.impact.reason}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
