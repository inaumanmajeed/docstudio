import { useDesigner } from './context.js';

export function MigrationBanner(): React.JSX.Element | null {
  const ctx = useDesigner();
  const t = ctx.messages.migration;
  const outcome = ctx.migration;
  if (outcome === undefined || outcome.status === 'current' || !ctx.migrationPending) return null;
  const first = outcome.applied[0];
  const last = outcome.applied.at(-1);
  return (
    <section
      className="dsd-note dsd-migration"
      role="region"
      aria-label={t.title}
      data-testid="migration-banner"
      data-status={outcome.status}
    >
      <strong>{t.title}</strong>{' '}
      {outcome.status === 'failed' ? (
        <span data-testid="migration-failed">{t.failed}</span>
      ) : (
        <span data-testid="migration-summary">
          {`${t.migratedFrom} ${first?.from ?? ''} ${t.to} ${last?.to ?? ''}`}
        </span>
      )}
      {outcome.applied.length > 0 ? (
        <ol aria-label={t.steps} data-testid="migration-steps">
          {outcome.applied.map((step) => (
            <li key={`${step.from}-${step.to}`}>{`${step.from} → ${step.to}`}</li>
          ))}
        </ol>
      ) : null}
      {outcome.diagnostics.length > 0 ? (
        <ul aria-label={t.messages} data-testid="migration-diagnostics">
          {outcome.diagnostics.map((entry, position) => (
            <li key={position}>{`${entry.severity} ${entry.code} ${entry.message}`}</li>
          ))}
        </ul>
      ) : null}
      {outcome.status === 'migrated' ? (
        <>
          <p>{ctx.migrationKept ? t.kept : t.pendingNote}</p>
          <button type="button" className="dsd-btn" onClick={ctx.acceptMigration}>
            {t.accept}
          </button>{' '}
          <button
            type="button"
            className="dsd-btn"
            disabled={ctx.migrationKept}
            onClick={ctx.keepOriginal}
          >
            {t.keep}
          </button>
        </>
      ) : null}
    </section>
  );
}
