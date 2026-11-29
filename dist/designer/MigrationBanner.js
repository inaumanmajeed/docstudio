import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useDesigner } from './context.js';
export function MigrationBanner() {
    const ctx = useDesigner();
    const t = ctx.messages.migration;
    const outcome = ctx.migration;
    if (outcome === undefined || outcome.status === 'current' || !ctx.migrationPending)
        return null;
    const first = outcome.applied[0];
    const last = outcome.applied.at(-1);
    return (_jsxs("section", { className: "dsd-note dsd-migration", role: "region", "aria-label": t.title, "data-testid": "migration-banner", "data-status": outcome.status, children: [_jsx("strong", { children: t.title }), ' ', outcome.status === 'failed' ? (_jsx("span", { "data-testid": "migration-failed", children: t.failed })) : (_jsx("span", { "data-testid": "migration-summary", children: `${t.migratedFrom} ${first?.from ?? ''} ${t.to} ${last?.to ?? ''}` })), outcome.applied.length > 0 ? (_jsx("ol", { "aria-label": t.steps, "data-testid": "migration-steps", children: outcome.applied.map((step) => (_jsx("li", { children: `${step.from} → ${step.to}` }, `${step.from}-${step.to}`))) })) : null, outcome.diagnostics.length > 0 ? (_jsx("ul", { "aria-label": t.messages, "data-testid": "migration-diagnostics", children: outcome.diagnostics.map((entry, position) => (_jsx("li", { children: `${entry.severity} ${entry.code} ${entry.message}` }, position))) })) : null, outcome.status === 'migrated' ? (_jsxs(_Fragment, { children: [_jsx("p", { children: ctx.migrationKept ? t.kept : t.pendingNote }), _jsx("button", { type: "button", className: "dsd-btn", onClick: ctx.acceptMigration, children: t.accept }), ' ', _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.migrationKept, onClick: ctx.keepOriginal, children: t.keep })] })) : null] }));
}
