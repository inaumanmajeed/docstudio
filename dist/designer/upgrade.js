import { compile, createDefaultRegistry, parseComponentRef, validateTemplate, } from '../core/index.js';
import { latestVersion, libraryStore, sortVersions } from './library.js';
import { referencesOf, repin, repinAll } from './references.js';
function keyOf(diagnostic) {
    return `${diagnostic.code}|${diagnostic.path}|${diagnostic.message}`;
}
function diagnosticsOf(input, document) {
    const registry = input.registry ?? createDefaultRegistry();
    if (input.component === true) {
        return validateTemplate(document, { registry, allowProps: true, allowSlots: true }).diagnostics;
    }
    const compiled = compile({
        template: document,
        data: input.data,
        registry,
        components: libraryStore(input.library),
        ...(input.migrations === undefined ? {} : { migrations: input.migrations }),
    });
    return compiled.tree === undefined ? undefined : compiled.diagnostics;
}
export function previewRepin(input) {
    const parsed = parseComponentRef(input.to);
    if (parsed.version === undefined ||
        input.library.get(parsed.name, parsed.version) === undefined) {
        return { ok: false, reason: `${input.to} is not in the library` };
    }
    const rewritten = repin(input.document, input.from, input.to);
    if (rewritten.changed === 0)
        return { ok: false, reason: `${input.from} is not used` };
    const before = diagnosticsOf(input, input.document);
    const after = diagnosticsOf(input, rewritten.document);
    if (after === undefined)
        return { ok: false, reason: 'the result would not compile' };
    const beforeKeys = new Set((before ?? []).map(keyOf));
    const afterKeys = new Set(after.map(keyOf));
    return {
        ok: true,
        document: rewritten.document,
        before: before ?? [],
        after,
        added: after.filter((entry) => !beforeKeys.has(keyOf(entry))),
        resolved: (before ?? []).filter((entry) => !afterKeys.has(keyOf(entry))),
    };
}
export function pinStatuses(document, library) {
    const summaries = library.list();
    return referencesOf(document).map((ref) => {
        const parsed = parseComponentRef(ref);
        const summary = summaries.find((entry) => entry.name === parsed.name);
        const versions = summary === undefined ? [] : sortVersions(summary.versions.map((v) => v.version));
        const latest = latestVersion(summary);
        return {
            ref,
            name: parsed.name,
            version: parsed.version,
            latest,
            known: parsed.version !== undefined && library.get(parsed.name, parsed.version) !== undefined,
            newer: latest !== undefined &&
                parsed.version !== undefined &&
                latest !== parsed.version &&
                versions.indexOf(latest) > versions.indexOf(parsed.version),
            versions,
        };
    });
}
export function upgradeAllToLatest(document, library) {
    let current = document;
    let changed = 0;
    for (const status of pinStatuses(document, library)) {
        if (!status.newer || status.latest === undefined)
            continue;
        const result = repinAll(current, status.name, status.latest);
        current = result.document;
        changed += result.changed;
    }
    return { document: current, changed };
}
export function libraryEntries(library) {
    const entries = [];
    for (const summary of library.list()) {
        for (const version of summary.versions) {
            const record = library.get(summary.name, version.version);
            if (record === undefined)
                continue;
            entries.push({
                id: `${summary.name}@${version.version}`,
                kind: 'component',
                ref: `${summary.name}@${version.version}`,
                template: record.template,
            });
        }
    }
    return entries;
}
