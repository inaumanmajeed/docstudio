import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { EmptyState, Group } from './ui/primitives.js';
import { useMemo, useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { importsOf, planInstance, propNames } from './component-info.js';
import { resolveInsertTarget } from './insert-target.js';
import { COMPONENT_NAME, latestVersion, sortVersions, } from './library.js';
import { PinsPanel } from './PinsPanel.js';
import { executePublish, planPublish } from './publish-plan.js';
import { findDependents } from './references.js';
import { libraryEntries, pinStatuses } from './upgrade.js';
import { Select } from './ui/Select.js';
function shortHash(hash) {
    return hash.replace(/^[a-z0-9]+:/, '').slice(0, 12);
}
const BUMPS = ['major', 'minor', 'patch'];
function isBump(value) {
    return BUMPS.some((bump) => bump === value);
}
function formatPublished(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value
        : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
export function LibraryPanel(props) {
    const ctx = useDesigner();
    const t = ctx.messages.library;
    const state = useEditorState(ctx.editor);
    const library = ctx.library;
    const [revision, setRevision] = useState(0);
    const [query, setQuery] = useState('');
    const [chosen, setChosen] = useState({});
    const [name, setName] = useState('');
    const [bump, setBump] = useState('minor');
    const [notes, setNotes] = useState('');
    const [plan, setPlan] = useState(undefined);
    const [outcome, setOutcome] = useState(undefined);
    const summaries = useMemo(() => library?.list() ?? [], [library, revision]);
    const needle = query.trim().toLowerCase();
    const shown = summaries.filter((entry) => needle === '' || entry.name.toLowerCase().includes(needle));
    const canPublish = ctx.mode === 'component' && !ctx.readOnly;
    const hasPins = library !== undefined && pinStatuses(state.document, library).length > 0;
    const dependentsOf = (ref) => library === undefined
        ? []
        : findDependents({ entries: () => [...libraryEntries(library), ...(ctx.catalog?.entries() ?? [])] }, ref);
    const insert = (componentName, version) => {
        const record = library?.get(componentName, version);
        if (record === undefined)
            return;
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
                            kind: 'set',
                            target: { kind: 'template' },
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
        ctx.announce(result.ok ? `${ctx.messages.inserted}: ${ref}` : `${ctx.messages.refused}: ${result.reason}`);
    };
    const check = () => {
        if (library === undefined)
            return undefined;
        const result = state.valid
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
    const publish = () => {
        if (library === undefined)
            return;
        const checked = check();
        if (checked === undefined || !checked.ok)
            return;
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
    return (_jsxs("section", { className: "dsd-panel", "aria-label": t.tab, children: [_jsxs(Group, { title: t.components, defaultOpen: !canPublish, children: [_jsxs("label", { children: [t.search, _jsx("input", { type: "search", "aria-label": t.search, value: query, onChange: (event) => {
                                    setQuery(event.target.value);
                                } })] }), shown.length === 0 ? _jsx(EmptyState, { icon: "component", title: t.empty }) : null, _jsx("ul", { className: "dsd-library", "aria-label": t.tab, children: shown.map((entry) => {
                            const versions = sortVersions(entry.versions.map((item) => item.version));
                            const version = chosen[entry.name] ?? latestVersion(entry) ?? '';
                            const info = entry.versions.find((item) => item.version === version);
                            return (_jsxs("li", { "data-component": entry.name, "data-versions": versions.join(','), children: [_jsx("strong", { children: entry.name }), _jsxs("label", { children: [t.version, _jsx(Select, { label: `${entry.name} ${t.version}`, value: version, options: [...versions].reverse().map((item) => ({ value: item, label: item })), onChange: (next) => {
                                                    setChosen({ ...chosen, [entry.name]: next });
                                                } })] }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.insert} ${entry.name}`, disabled: ctx.readOnly || version === '', onClick: () => {
                                            insert(entry.name, version);
                                        }, children: t.insert }), info === undefined ? null : (_jsx("p", { className: "dsd-muted", children: info.notes === ''
                                            ? formatPublished(info.publishedAt)
                                            : `${info.notes} · ${formatPublished(info.publishedAt)}` }))] }, entry.name));
                        }) })] }), hasPins ? (_jsx(Group, { title: t.pinsTitle, defaultOpen: false, children: _jsx(PinsPanel, {}) })) : null, ctx.mode === 'component' ? (_jsx(Group, { title: t.publishTitle, defaultOpen: canPublish, children: _jsxs("div", { role: "group", "aria-label": t.publishTitle, "data-testid": "publish-form", children: [_jsx("h3", { children: t.publishTitle }), canPublish ? null : _jsx("p", { children: t.cannotPublish }), _jsxs("label", { children: [t.publishName, _jsx("input", { type: "text", "aria-label": t.publishName, dir: "ltr", value: name, disabled: !canPublish, "aria-invalid": name !== '' && !COMPONENT_NAME.test(name), onChange: (event) => {
                                        setName(event.target.value);
                                        setPlan(undefined);
                                    } })] }), summaries.length === 0 || !canPublish ? null : (_jsxs("div", { className: "dsd-suggest", role: "group", "aria-label": t.newVersionOf, children: [_jsx("span", { className: "dsd-muted", children: t.newVersionOf }), summaries.map((entry) => (_jsx("button", { type: "button", className: "dsd-btn dsd-chip-btn", onClick: () => {
                                        setName(entry.name);
                                        setPlan(undefined);
                                    }, children: entry.name }, entry.name)))] })), _jsxs("label", { children: [t.bump, _jsx(Select, { label: t.bump, value: bump, disabled: !canPublish, options: [
                                        { value: 'major', label: t.major },
                                        { value: 'minor', label: t.minor },
                                        { value: 'patch', label: t.patch },
                                    ], onChange: (next) => {
                                        if (isBump(next))
                                            setBump(next);
                                        setPlan(undefined);
                                    } })] }), _jsxs("label", { children: [t.notesLabel, _jsx("textarea", { "aria-label": t.notesLabel, value: notes, disabled: !canPublish, onChange: (event) => {
                                        setNotes(event.target.value);
                                        setPlan(undefined);
                                    } })] }), _jsxs("div", { className: "dsd-btnrow", children: [_jsx("button", { type: "button", className: "dsd-btn", disabled: !canPublish, onClick: () => {
                                        check();
                                    }, children: t.check }), _jsx("button", { type: "button", className: "dsd-btn dsd-primary", disabled: !canPublish || name === '', onClick: publish, children: t.publishAction })] }), plan === undefined ? null : plan.ok ? (_jsxs("dl", { "data-testid": "publish-plan", children: [_jsx("dt", { children: t.nextVersion }), _jsx("dd", { "data-testid": "plan-version", children: plan.plan.version }), _jsx("dt", { children: t.previousVersion }), _jsx("dd", { "data-testid": "plan-previous", children: plan.plan.previous ?? t.none }), _jsx("dt", { children: t.hash }), _jsx("dd", { "data-testid": "plan-hash", children: shortHash(plan.plan.hash) }), plan.plan.bump === 'major' && plan.plan.previous !== undefined ? (_jsxs(_Fragment, { children: [_jsx("dt", { children: t.majorWarning }), _jsx("dd", { "data-testid": "plan-dependents", children: String(dependentsOf(`${plan.plan.name}@${plan.plan.previous}`).length) })] })) : null, _jsx("dt", { children: t.dependencies }), _jsx("dd", { "data-testid": "plan-dependencies", children: plan.plan.dependencies.length === 0 ? t.none : plan.plan.dependencies.join(', ') })] })) : (_jsxs("div", { className: "dsd-error", role: "alert", "data-testid": "publish-refusal", children: [`${ctx.messages.refused}: ${plan.reason}`, plan.diagnostics.length > 0 ? (_jsx("ul", { children: plan.diagnostics.map((entry, position) => (_jsx("li", { children: `${entry.code} ${entry.path}` }, position))) })) : null] })), outcome === undefined ? null : (_jsx("p", { role: "status", "data-testid": "publish-outcome", children: outcome }))] }) })) : null] }));
}
