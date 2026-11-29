import { cloneJson, compareVersions, formatVersion, hashValue, parseVersion, } from '../core/index.js';
export const COMPONENT_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const MAX_NOTES = 1000;
export function contentHash(value) {
    const result = hashValue(value);
    return result.ok ? result.hash : undefined;
}
export function bumpVersion(version, bump) {
    const parsed = version === undefined ? undefined : parseVersion(version);
    if (parsed === undefined)
        return '1.0.0';
    const next = bump === 'major'
        ? { major: parsed.major + 1, minor: 0, patch: 0 }
        : bump === 'minor'
            ? { major: parsed.major, minor: parsed.minor + 1, patch: 0 }
            : { major: parsed.major, minor: parsed.minor, patch: parsed.patch + 1 };
    return formatVersion(next);
}
export function sortVersions(versions) {
    const parsed = versions.flatMap((text) => {
        const version = parseVersion(text);
        return version === undefined ? [] : [{ text, version }];
    });
    return parsed.sort((a, b) => compareVersions(a.version, b.version)).map((entry) => entry.text);
}
export function latestVersion(summary) {
    if (summary === undefined)
        return undefined;
    return sortVersions(summary.versions.map((entry) => entry.version)).at(-1);
}
function deepFreeze(value) {
    if (typeof value === 'object' && value !== null) {
        for (const child of Object.values(value))
            deepFreeze(child);
        Object.freeze(value);
    }
    return value;
}
export function createMemoryLibrary(initial = []) {
    const store = new Map();
    const add = (record) => {
        const versions = store.get(record.name) ?? new Map();
        if (versions.has(record.version))
            return false;
        versions.set(record.version, deepFreeze({ ...record, template: cloneJson(record.template) }));
        store.set(record.name, versions);
        return true;
    };
    for (const record of initial)
        add(record);
    return {
        list() {
            return [...store.entries()]
                .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
                .map(([name, versions]) => ({
                name,
                versions: sortVersions([...versions.keys()]).flatMap((version) => {
                    const record = versions.get(version);
                    return record === undefined
                        ? []
                        : [
                            {
                                version,
                                hash: record.hash,
                                notes: record.notes,
                                publishedAt: record.publishedAt,
                            },
                        ];
                }),
            }));
        },
        get(name, version) {
            return store.get(name)?.get(version);
        },
        publish(request) {
            if (!COMPONENT_NAME.test(request.name))
                return { ok: false, reason: 'the component name is not valid' };
            if (parseVersion(request.version) === undefined)
                return { ok: false, reason: 'the version is not valid' };
            if (request.notes.length > MAX_NOTES)
                return { ok: false, reason: 'the notes are too long' };
            if (store.get(request.name)?.has(request.version) === true) {
                return { ok: false, reason: `${request.name}@${request.version} is already published` };
            }
            const hash = contentHash(request.template);
            if (hash === undefined)
                return { ok: false, reason: 'the template could not be hashed' };
            const record = {
                name: request.name,
                version: request.version,
                template: request.template,
                hash,
                notes: request.notes,
                publishedAt: request.publishedAt,
            };
            add(record);
            const stored = store.get(request.name)?.get(request.version);
            return stored === undefined
                ? { ok: false, reason: 'the version could not be stored' }
                : { ok: true, published: stored };
        },
    };
}
export function libraryStore(library) {
    return {
        get(name, version) {
            const record = library.get(name, version);
            return record === undefined ? undefined : { template: record.template };
        },
    };
}
