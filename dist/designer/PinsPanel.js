import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { sortVersions } from './library.js';
import { repinAll } from './references.js';
import { pinStatuses, previewRepin, upgradeAllToLatest, } from './upgrade.js';
import { Select } from './ui/Select.js';
function describe(entry) {
    return `${entry.code} ${entry.path}`;
}
export function PinsPanel() {
    const ctx = useDesigner();
    const t = ctx.messages.library;
    const state = useEditorState(ctx.editor);
    const library = ctx.library;
    const [targets, setTargets] = useState({});
    const [shown, setShown] = useState(undefined);
    if (library === undefined)
        return null;
    const statuses = pinStatuses(state.document, library);
    const document = state.document;
    const targetOf = (status) => targets[status.ref] ?? status.latest ?? status.version ?? '';
    const preview = (status) => {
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
    const apply = (status, all) => {
        const impact = preview(status);
        if (!impact.ok) {
            ctx.announce(`${ctx.messages.refused}: ${impact.reason}`);
            return;
        }
        const next = all ? repinAll(document, status.name, targetOf(status)).document : impact.document;
        const result = ctx.editor.execute({ kind: 'replaceDocument', document: next }, { label: 'pins' });
        ctx.announce(result.ok
            ? `${t.applied}: ${status.name}@${targetOf(status)}`
            : `${ctx.messages.refused}: ${result.reason}`);
    };
    const upgradeAll = () => {
        const next = upgradeAllToLatest(document, library);
        if (next.changed === 0)
            return;
        const result = ctx.editor.execute({ kind: 'replaceDocument', document: next.document }, { label: 'pins' });
        ctx.announce(result.ok ? t.applied : `${ctx.messages.refused}: ${result.reason}`);
    };
    return (_jsxs("div", { role: "group", "aria-label": t.pinsTitle, "data-testid": "pins", children: [_jsx("h3", { children: t.pinsTitle }), statuses.length === 0 ? _jsx("p", { children: t.noPins }) : null, _jsx("button", { type: "button", className: "dsd-btn", disabled: ctx.readOnly || !statuses.some((entry) => entry.newer), onClick: upgradeAll, children: t.upgradeAll }), _jsx("ul", { className: "dsd-pins", children: statuses.map((status) => {
                    const target = targetOf(status);
                    const others = status.versions.filter((version) => version !== status.version);
                    const goingUp = status.version !== undefined &&
                        status.versions.indexOf(target) > status.versions.indexOf(status.version);
                    const label = !status.known
                        ? t.statusUnknown
                        : status.newer
                            ? `${t.statusNewer}: ${status.latest ?? ''}`
                            : t.statusCurrent;
                    return (_jsxs("li", { "data-pin": status.ref, children: [_jsx("strong", { children: status.ref }), " ", _jsx("span", { "data-testid": "pin-status", children: label }), others.length === 0 ? null : (_jsxs(_Fragment, { children: [_jsxs("label", { children: [t.targetVersion, _jsx(Select, { label: `${status.name} ${t.targetVersion}`, value: target, options: sortVersions(others)
                                                    .reverse()
                                                    .map((version) => ({ value: version, label: version })), onChange: (next) => {
                                                    setTargets({ ...targets, [status.ref]: next });
                                                    setShown(undefined);
                                                } })] }), _jsxs("div", { className: "dsd-pin-actions", children: [_jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.previewImpact} ${status.ref}`, onClick: () => {
                                                    preview(status);
                                                }, children: t.previewImpact }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${goingUp ? t.upgrade : t.rollback} ${status.ref}`, disabled: ctx.readOnly || !status.known, onClick: () => {
                                                    apply(status, false);
                                                }, children: goingUp ? t.upgrade : t.rollback }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.moveAll} ${status.name}`, disabled: ctx.readOnly || !status.known, onClick: () => {
                                                    apply(status, true);
                                                }, children: t.moveAll })] })] })), shown?.ref !== status.ref ? null : shown.impact.ok ? (_jsxs("div", { "data-testid": "impact", children: [_jsx("h4", { children: t.impactTitle }), _jsxs("p", { children: [`${t.problemsBefore}: `, _jsx("span", { "data-testid": "impact-before", children: shown.impact.before.length }), ` ${t.problemsAfter}: `, _jsx("span", { "data-testid": "impact-after", children: shown.impact.after.length })] }), _jsx("p", { children: t.newProblems }), _jsx("ul", { "data-testid": "impact-added", children: shown.impact.added.map((entry, position) => (_jsx("li", { children: describe(entry) }, position))) }), _jsx("p", { children: t.resolvedProblems }), _jsx("ul", { "data-testid": "impact-resolved", children: shown.impact.resolved.map((entry, position) => (_jsx("li", { children: describe(entry) }, position))) })] })) : (_jsx("p", { className: "dsd-error", role: "alert", children: `${ctx.messages.refused}: ${shown.impact.reason}` }))] }, status.ref));
                }) })] }));
}
