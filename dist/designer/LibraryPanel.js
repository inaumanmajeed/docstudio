import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { EmptyState } from './ui/primitives.js';
import { useMemo, useState } from 'react';
import { useDesigner, useEditorState } from './context.js';
import { importsOf, planInstance, propNames } from './component-info.js';
import { insertTarget } from './insert-target.js';
import { COMPONENT_NAME, latestVersion, sortVersions, } from './library.js';
import { PinsPanel } from './PinsPanel.js';
import { executePublish, planPublish } from './publish-plan.js';
import { findDependents } from './references.js';
import { libraryEntries } from './upgrade.js';
import { Select } from './ui/Select.js';
function shortHash(hash) {
    return hash.replace(/^[a-z0-9]+:/, '').slice(0, 12);
}
const BUMPS = ['major', 'minor', 'patch'];
function isBump(value) {
    return BUMPS.some((bump) => bump === value);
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
    const [viewing, setViewing] = useState(undefined);
    const [usedBy, setUsedBy] = useState(undefined);
    const summaries = useMemo(() => library?.list() ?? [], [library, revision]);
    const needle = query.trim().toLowerCase();
    const shown = summaries.filter((entry) => needle === '' || entry.name.toLowerCase().includes(needle));
    const canPublish = ctx.mode === 'component' && !ctx.readOnly;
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
    return (_jsxs("section", { className: "dsd-panel", "aria-label": t.tab, children: [_jsx("h2", { children: t.tab }), _jsxs("label", { children: [t.search, _jsx("input", { type: "search", "aria-label": t.search, value: query, onChange: (event) => {
                            setQuery(event.target.value);
                        } })] }), shown.length === 0 ? _jsx(EmptyState, { icon: "component", title: t.empty }) : null, _jsx("ul", { className: "dsd-library", "aria-label": t.tab, children: shown.map((entry) => {
                    const versions = sortVersions(entry.versions.map((item) => item.version));
                    const version = chosen[entry.name] ?? latestVersion(entry) ?? '';
                    const info = entry.versions.find((item) => item.version === version);
                    return (_jsxs("li", { "data-component": entry.name, children: [_jsx("strong", { children: entry.name }), _jsxs("label", { children: [t.version, _jsx(Select, { label: `${entry.name} ${t.version}`, value: version, options: [...versions].reverse().map((item) => ({ value: item, label: item })), onChange: (next) => {
                                            setChosen({ ...chosen, [entry.name]: next });
                                        } })] }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.insert} ${entry.name}`, disabled: ctx.readOnly || version === '', onClick: () => {
                                    insert(entry.name, version);
                                }, children: t.insert }), _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.view} ${entry.name} ${version}`, disabled: version === '', onClick: () => {
                                    const record = library?.get(entry.name, version);
                                    setViewing(record);
                                    if (record !== undefined)
                                        props.onOpenVersion?.(record);
                                }, children: t.view }), info === undefined ? null : (_jsxs("p", { className: "dsd-muted", children: [info.notes === '' ? '' : `${info.notes} `, `${t.hash} ${shortHash(info.hash)}`] })), _jsx("ul", { "aria-label": `${entry.name} ${t.versions}`, className: "dsd-versions", children: [...entry.versions].reverse().map((item) => (_jsxs("li", { "data-version": item.version, children: [`${item.version} ${item.publishedAt}`, ' ', _jsx("button", { type: "button", className: "dsd-btn", "aria-label": `${t.usedBy} ${entry.name}@${item.version}`, onClick: () => {
                                                const ref = `${entry.name}@${item.version}`;
                                                setUsedBy({ ref, list: dependentsOf(ref) });
                                            }, children: t.usedBy })] }, item.version))) })] }, entry.name));
                }) }), usedBy === undefined ? null : (_jsxs("div", { role: "group", "aria-label": `${t.usedBy} ${usedBy.ref}`, "data-testid": "dependents", children: [_jsx("h3", { children: `${t.usedBy} ${usedBy.ref}` }), usedBy.list.length === 0 ? _jsx("p", { children: t.noDependents }) : null, _jsx("ul", { children: usedBy.list.map((entry) => (_jsx("li", { "data-dependent": entry.id, "data-direct": String(entry.direct), children: entry.direct
                                ? `${entry.id} (${t.direct})`
                                : `${entry.id} (${t.through} ${entry.via.join(', ')})` }, entry.id))) })] })), _jsx(PinsPanel, {}), viewing === undefined ? null : (_jsxs("div", { role: "group", "aria-label": t.readOnlyJson, "data-testid": "version-view", children: [_jsx("h3", { children: `${viewing.name}@${viewing.version}` }), _jsx("p", { className: "dsd-muted", children: `${t.hash} ${viewing.hash}` }), _jsx("textarea", { className: "dsd-json", readOnly: true, dir: "ltr", "aria-label": t.readOnlyJson, value: JSON.stringify(viewing.template, null, 2) }), _jsx("button", { type: "button", className: "dsd-btn", onClick: () => {
                            setViewing(undefined);
                        }, children: t.closeView })] })), _jsxs("div", { role: "group", "aria-label": t.publishTitle, "data-testid": "publish-form", children: [_jsx("h3", { children: t.publishTitle }), canPublish ? null : _jsx("p", { children: t.cannotPublish }), _jsxs("label", { children: [t.publishName, _jsx("input", { type: "text", list: "dsd-component-names", "aria-label": t.publishName, dir: "ltr", value: name, disabled: !canPublish, "aria-invalid": name !== '' && !COMPONENT_NAME.test(name), onChange: (event) => {
                                    setName(event.target.value);
                                    setPlan(undefined);
                                } }), _jsx("datalist", { id: "dsd-component-names", children: summaries.map((entry) => (_jsx("option", { value: entry.name }, entry.name))) })] }), _jsxs("label", { children: [t.bump, _jsx(Select, { label: t.bump, value: bump, disabled: !canPublish, options: [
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
                                } })] }), _jsx("button", { type: "button", className: "dsd-btn", disabled: !canPublish, onClick: () => {
                            check();
                        }, children: t.check }), ' ', _jsx("button", { type: "button", className: "dsd-btn", disabled: !canPublish || name === '', onClick: publish, children: t.publishAction }), plan === undefined ? null : plan.ok ? (_jsxs("dl", { "data-testid": "publish-plan", children: [_jsx("dt", { children: t.nextVersion }), _jsx("dd", { "data-testid": "plan-version", children: plan.plan.version }), _jsx("dt", { children: t.previousVersion }), _jsx("dd", { "data-testid": "plan-previous", children: plan.plan.previous ?? t.none }), _jsx("dt", { children: t.hash }), _jsx("dd", { "data-testid": "plan-hash", children: shortHash(plan.plan.hash) }), plan.plan.bump === 'major' && plan.plan.previous !== undefined ? (_jsxs(_Fragment, { children: [_jsx("dt", { children: t.majorWarning }), _jsx("dd", { "data-testid": "plan-dependents", children: String(dependentsOf(`${plan.plan.name}@${plan.plan.previous}`).length) })] })) : null, _jsx("dt", { children: t.dependencies }), _jsx("dd", { "data-testid": "plan-dependencies", children: plan.plan.dependencies.length === 0 ? t.none : plan.plan.dependencies.join(', ') })] })) : (_jsxs("div", { className: "dsd-error", role: "alert", "data-testid": "publish-refusal", children: [`${ctx.messages.refused}: ${plan.reason}`, plan.diagnostics.length > 0 ? (_jsx("ul", { children: plan.diagnostics.map((entry, position) => (_jsx("li", { children: `${entry.code} ${entry.path}` }, position))) })) : null] })), outcome === undefined ? null : (_jsx("p", { role: "status", "data-testid": "publish-outcome", children: outcome }))] })] }));
}
