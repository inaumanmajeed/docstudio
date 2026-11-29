import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, writeFile, } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { cloneJson, compareVersions, isJsonValue, parseVersion, } from '../core/index.js';
import { checkAsset, checkComponentName, checkId, checkPublish, checkTemplate, checkVersion, DEFAULT_STORAGE_LIMITS, failure, STORAGE_ID, success, } from './storage.js';
const DEFAULT_OPERATIONS = {
    writeFile: (path, data) => writeFile(path, data, { flag: 'wx' }),
    rename,
    rm: (path) => rm(path, { force: true }),
};
const IO = 'the storage operation failed';
const DAMAGED = 'the stored value is damaged';
const FILE_NAME = new RegExp(`^(${STORAGE_ID.source.slice(1, -1)})\\.json$`);
const VERSION_FILE = /^([0-9]+\.[0-9]+\.[0-9]+)\.json$/;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isMissing(error) {
    return isRecord(error) && error['code'] === 'ENOENT';
}
export async function createFileStorage(options) {
    const limits = { ...DEFAULT_STORAGE_LIMITS, ...options.limits };
    const now = options.now ?? (() => new Date().toISOString());
    const ops = { ...DEFAULT_OPERATIONS, ...options.operations };
    await mkdir(options.directory, { recursive: true });
    const base = await realpath(options.directory);
    const templatesDir = join(base, 'templates');
    const componentsDir = join(base, 'components');
    const assetsDir = join(base, 'assets');
    for (const directory of [templatesDir, componentsDir, assetsDir]) {
        await mkdir(directory, { recursive: true });
        const real = await realpath(directory);
        if (real !== directory)
            throw new Error('the storage directory is not a plain directory');
    }
    const maxFileBytes = limits.maxTemplateBytes * 2 + 4096;
    const maxAssetFileBytes = limits.maxAssetBytes;
    const locks = new Map();
    const serialized = (key, task) => {
        const previous = locks.get(key) ?? Promise.resolve();
        const next = previous.then(task, task);
        const tail = next.catch(() => undefined);
        locks.set(key, tail);
        void tail.then(() => {
            if (locks.get(key) === tail)
                locks.delete(key);
        });
        return next;
    };
    const inside = (path) => path === base || path.startsWith(`${base}${sep}`);
    const plainFile = async (path) => {
        if (!inside(path))
            return false;
        try {
            const info = await lstat(path);
            return info.isFile() && !info.isSymbolicLink();
        }
        catch {
            return false;
        }
    };
    const readJson = async (path, maxBytes) => {
        try {
            if (!(await plainFile(path)))
                return failure('NOT_FOUND', 'the value was not found');
            const info = await stat(path);
            if (info.size > maxBytes)
                return failure('IO_ERROR', DAMAGED);
            const text = await readFile(path, 'utf8');
            const parsed = JSON.parse(text);
            return success(parsed);
        }
        catch (error) {
            return isMissing(error)
                ? failure('NOT_FOUND', 'the value was not found')
                : failure('IO_ERROR', DAMAGED);
        }
    };
    const atomicWrite = async (path, data) => {
        if (!inside(path))
            return false;
        const temporary = `${path}.${randomBytes(6).toString('hex')}.tmp`;
        try {
            await ops.writeFile(temporary, data);
            await ops.rename(temporary, path);
            return true;
        }
        catch {
            try {
                await ops.rm(temporary);
            }
            catch {
                return false;
            }
            return false;
        }
    };
    const count = async (directory, pattern) => {
        try {
            return (await readdir(directory)).filter((name) => pattern.test(name)).length;
        }
        catch {
            return 0;
        }
    };
    const readTemplateFile = async (id) => {
        const raw = await readJson(join(templatesDir, `${id}.json`), maxFileBytes);
        if (!raw.ok)
            return raw;
        const value = raw.value;
        if (!isRecord(value) ||
            typeof value['revision'] !== 'number' ||
            typeof value['updatedAt'] !== 'string' ||
            !isJsonValue(value['template'])) {
            return failure('IO_ERROR', DAMAGED);
        }
        return success({
            revision: value['revision'],
            updatedAt: value['updatedAt'],
            template: value['template'],
        });
    };
    const readComponentFile = async (name, version) => {
        const raw = await readJson(join(componentsDir, name, `${version}.json`), maxFileBytes);
        if (!raw.ok)
            return raw;
        const value = raw.value;
        if (!isRecord(value) ||
            typeof value['hash'] !== 'string' ||
            typeof value['notes'] !== 'string' ||
            typeof value['publishedAt'] !== 'string' ||
            !isJsonValue(value['template'])) {
            return failure('IO_ERROR', DAMAGED);
        }
        return success({
            name,
            version,
            hash: value['hash'],
            notes: value['notes'],
            publishedAt: value['publishedAt'],
            template: value['template'],
        });
    };
    const readAssetMeta = async (id) => {
        const raw = await readJson(join(assetsDir, `${id}.json`), 4096);
        if (!raw.ok)
            return raw;
        const value = raw.value;
        if (!isRecord(value) ||
            typeof value['mime'] !== 'string' ||
            typeof value['size'] !== 'number') {
            return failure('IO_ERROR', DAMAGED);
        }
        return success({ mime: value['mime'], size: value['size'] });
    };
    return {
        templates: {
            async list() {
                try {
                    const names = (await readdir(templatesDir)).sort();
                    const list = [];
                    for (const file of names) {
                        const match = FILE_NAME.exec(file);
                        const id = match?.[1];
                        if (id === undefined)
                            continue;
                        const read = await readTemplateFile(id);
                        if (read.ok)
                            list.push({ id, revision: read.value.revision, updatedAt: read.value.updatedAt });
                    }
                    return success(list);
                }
                catch {
                    return failure('IO_ERROR', IO);
                }
            },
            async get(id) {
                const checked = checkId(id);
                if (!checked.ok)
                    return checked;
                const read = await readTemplateFile(id);
                if (!read.ok)
                    return read;
                return success({
                    id,
                    revision: read.value.revision,
                    updatedAt: read.value.updatedAt,
                    template: read.value.template,
                });
            },
            save(id, template, expectedRevision) {
                const checkedId = checkId(id);
                if (!checkedId.ok)
                    return Promise.resolve(checkedId);
                const checked = checkTemplate(template, limits);
                if (!checked.ok)
                    return Promise.resolve(checked);
                return serialized(`t:${id}`, async () => {
                    const current = await readTemplateFile(id);
                    if (!current.ok && current.code !== 'NOT_FOUND')
                        return current;
                    const revision = current.ok ? current.value.revision : 0;
                    if (!Number.isInteger(expectedRevision) || expectedRevision !== revision) {
                        return failure('CONFLICT', 'the revision is out of date');
                    }
                    if (!current.ok && (await count(templatesDir, FILE_NAME)) >= limits.maxItems) {
                        return failure('LIMIT_EXCEEDED', 'too many templates');
                    }
                    const stored = {
                        id,
                        revision: revision + 1,
                        updatedAt: now(),
                        template: cloneJson(checked.value),
                    };
                    const body = JSON.stringify({
                        revision: stored.revision,
                        updatedAt: stored.updatedAt,
                        template: stored.template,
                    });
                    return (await atomicWrite(join(templatesDir, `${id}.json`), body))
                        ? success(stored)
                        : failure('IO_ERROR', IO);
                });
            },
            delete(id) {
                const checked = checkId(id);
                if (!checked.ok)
                    return Promise.resolve(checked);
                return serialized(`t:${id}`, async () => {
                    const path = join(templatesDir, `${id}.json`);
                    if (!(await plainFile(path)))
                        return failure('NOT_FOUND', 'the template was not found');
                    try {
                        await ops.rm(path);
                        return success(null);
                    }
                    catch {
                        return failure('IO_ERROR', IO);
                    }
                });
            },
        },
        components: {
            async list() {
                try {
                    const names = (await readdir(componentsDir)).sort();
                    const list = [];
                    for (const name of names) {
                        if (!checkComponentName(name).ok)
                            continue;
                        const directory = join(componentsDir, name);
                        const info = await lstat(directory);
                        if (!info.isDirectory() || info.isSymbolicLink())
                            continue;
                        const versions = [];
                        for (const file of await readdir(directory)) {
                            const version = VERSION_FILE.exec(file)?.[1];
                            if (version === undefined)
                                continue;
                            const read = await readComponentFile(name, version);
                            if (read.ok) {
                                versions.push({
                                    version,
                                    hash: read.value.hash,
                                    notes: read.value.notes,
                                    publishedAt: read.value.publishedAt,
                                });
                            }
                        }
                        versions.sort((a, b) => {
                            const left = parseVersion(a.version);
                            const right = parseVersion(b.version);
                            return left === undefined || right === undefined ? 0 : compareVersions(left, right);
                        });
                        if (versions.length > 0)
                            list.push({ name, versions });
                    }
                    return success(list);
                }
                catch {
                    return failure('IO_ERROR', IO);
                }
            },
            async get(name, version) {
                const checkedName = checkComponentName(name);
                if (!checkedName.ok)
                    return checkedName;
                const checkedVersion = checkVersion(version);
                if (!checkedVersion.ok)
                    return checkedVersion;
                return readComponentFile(name, version);
            },
            publish(request) {
                const checked = checkPublish(request, limits);
                if (!checked.ok)
                    return Promise.resolve(checked);
                return serialized(`c:${request.name}`, async () => {
                    const directory = join(componentsDir, request.name);
                    const path = join(directory, `${request.version}.json`);
                    if (await plainFile(path))
                        return failure('ALREADY_EXISTS', 'that version is already published');
                    const existing = await count(componentsDir, /^.+$/);
                    if (existing >= limits.maxItems)
                        return failure('LIMIT_EXCEEDED', 'too many components');
                    try {
                        await mkdir(directory, { recursive: true });
                        if ((await realpath(directory)) !== directory)
                            return failure('IO_ERROR', IO);
                    }
                    catch {
                        return failure('IO_ERROR', IO);
                    }
                    const stored = {
                        name: request.name,
                        version: request.version,
                        hash: checked.value.hash,
                        notes: request.notes,
                        publishedAt: request.publishedAt,
                        template: cloneJson(checked.value.template),
                    };
                    const body = JSON.stringify({
                        hash: stored.hash,
                        notes: stored.notes,
                        publishedAt: stored.publishedAt,
                        template: stored.template,
                    });
                    return (await atomicWrite(path, body)) ? success(stored) : failure('IO_ERROR', IO);
                });
            },
        },
        assets: {
            async list() {
                try {
                    const list = [];
                    for (const file of (await readdir(assetsDir)).sort()) {
                        const id = FILE_NAME.exec(file)?.[1];
                        if (id === undefined)
                            continue;
                        const meta = await readAssetMeta(id);
                        if (meta.ok)
                            list.push({ id, mime: meta.value.mime, size: meta.value.size });
                    }
                    return success(list);
                }
                catch {
                    return failure('IO_ERROR', IO);
                }
            },
            async get(id) {
                const checked = checkId(id);
                if (!checked.ok)
                    return checked;
                const meta = await readAssetMeta(id);
                if (!meta.ok)
                    return meta;
                const path = join(assetsDir, `${id}.bin`);
                try {
                    if (!(await plainFile(path)))
                        return failure('NOT_FOUND', 'the asset was not found');
                    const info = await stat(path);
                    if (info.size > maxAssetFileBytes || info.size !== meta.value.size) {
                        return failure('IO_ERROR', DAMAGED);
                    }
                    return success({ mime: meta.value.mime, bytes: new Uint8Array(await readFile(path)) });
                }
                catch {
                    return failure('IO_ERROR', IO);
                }
            },
            put(id, asset) {
                const checkedId = checkId(id);
                if (!checkedId.ok)
                    return Promise.resolve(checkedId);
                const checked = checkAsset(asset, limits);
                if (!checked.ok)
                    return Promise.resolve(checked);
                return serialized(`a:${id}`, async () => {
                    const known = await plainFile(join(assetsDir, `${id}.json`));
                    if (!known && (await count(assetsDir, FILE_NAME)) >= limits.maxItems) {
                        return failure('LIMIT_EXCEEDED', 'too many assets');
                    }
                    const written = await atomicWrite(join(assetsDir, `${id}.bin`), asset.bytes);
                    if (!written)
                        return failure('IO_ERROR', IO);
                    const meta = JSON.stringify({ mime: asset.mime, size: asset.bytes.length });
                    return (await atomicWrite(join(assetsDir, `${id}.json`), meta))
                        ? success({ id, mime: asset.mime, size: asset.bytes.length })
                        : failure('IO_ERROR', IO);
                });
            },
            delete(id) {
                const checked = checkId(id);
                if (!checked.ok)
                    return Promise.resolve(checked);
                return serialized(`a:${id}`, async () => {
                    const meta = join(assetsDir, `${id}.json`);
                    if (!(await plainFile(meta)))
                        return failure('NOT_FOUND', 'the asset was not found');
                    try {
                        await ops.rm(meta);
                        await ops.rm(join(assetsDir, `${id}.bin`));
                        return success(null);
                    }
                    catch {
                        return failure('IO_ERROR', IO);
                    }
                });
            },
        },
    };
}
