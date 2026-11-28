import { cloneJson, compareVersions, parseVersion } from '../core/index.js';
import {
  checkAsset,
  checkId,
  checkPublish,
  checkTemplate,
  checkComponentName,
  checkVersion,
  DEFAULT_STORAGE_LIMITS,
  failure,
  success,
  type AssetData,
  type ComponentSummary,
  type ComponentVersion,
  type Storage,
  type StorageLimits,
  type StoredComponent,
  type StoredTemplate,
  type AssetSummary,
  type TemplateSummary,
} from './storage.js';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !ArrayBuffer.isView(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function byName<T extends { readonly id?: string; readonly name?: string }>(a: T, b: T): number {
  const left = a.id ?? a.name ?? '';
  const right = b.id ?? b.name ?? '';
  return left < right ? -1 : left > right ? 1 : 0;
}

export interface MemoryStorageOptions {
  readonly limits?: Partial<StorageLimits>;
  readonly now?: () => string;
}

export function createMemoryStorage(options: MemoryStorageOptions = {}): Storage {
  const limits: StorageLimits = { ...DEFAULT_STORAGE_LIMITS, ...options.limits };
  const now = options.now ?? (() => new Date().toISOString());
  const templates = new Map<string, StoredTemplate>();
  const components = new Map<string, Map<string, StoredComponent>>();
  const assets = new Map<string, { mime: string; bytes: Uint8Array }>();

  return {
    templates: {
      list() {
        const list: TemplateSummary[] = [...templates.values()]
          .map((entry) => ({ id: entry.id, revision: entry.revision, updatedAt: entry.updatedAt }))
          .sort(byName);
        return Promise.resolve(success(list));
      },
      get(id) {
        const checked = checkId(id);
        if (!checked.ok) return Promise.resolve(checked);
        const found = templates.get(id);
        if (found === undefined)
          return Promise.resolve(failure('NOT_FOUND', 'the template was not found'));
        return Promise.resolve(success({ ...found, template: cloneJson(found.template) }));
      },
      save(id, template, expectedRevision) {
        const checkedId = checkId(id);
        if (!checkedId.ok) return Promise.resolve(checkedId);
        const checked = checkTemplate(template, limits);
        if (!checked.ok) return Promise.resolve(checked);
        const current = templates.get(id);
        const revision = current?.revision ?? 0;
        if (!Number.isInteger(expectedRevision) || expectedRevision !== revision) {
          return Promise.resolve(failure('CONFLICT', 'the revision is out of date'));
        }
        if (current === undefined && templates.size >= limits.maxItems) {
          return Promise.resolve(failure('LIMIT_EXCEEDED', 'too many templates'));
        }
        const stored: StoredTemplate = {
          id,
          revision: revision + 1,
          updatedAt: now(),
          template: deepFreeze(cloneJson(checked.value)),
        };
        templates.set(id, stored);
        return Promise.resolve(success({ ...stored, template: cloneJson(stored.template) }));
      },
      delete(id) {
        const checked = checkId(id);
        if (!checked.ok) return Promise.resolve(checked);
        return Promise.resolve(
          templates.delete(id) ? success(null) : failure('NOT_FOUND', 'the template was not found'),
        );
      },
    },
    components: {
      list() {
        const list: ComponentSummary[] = [...components.entries()]
          .map(([name, versions]) => ({
            name,
            versions: [...versions.values()]
              .sort((a, b) => {
                const left = parseVersion(a.version);
                const right = parseVersion(b.version);
                return left === undefined || right === undefined ? 0 : compareVersions(left, right);
              })
              .map((entry): ComponentVersion => ({
                version: entry.version,
                hash: entry.hash,
                notes: entry.notes,
                publishedAt: entry.publishedAt,
              })),
          }))
          .sort(byName);
        return Promise.resolve(success(list));
      },
      get(name, version) {
        const checkedName = checkComponentName(name);
        if (!checkedName.ok) return Promise.resolve(checkedName);
        const checkedVersion = checkVersion(version);
        if (!checkedVersion.ok) return Promise.resolve(checkedVersion);
        const found = components.get(name)?.get(version);
        if (found === undefined)
          return Promise.resolve(failure('NOT_FOUND', 'the component was not found'));
        return Promise.resolve(success({ ...found, template: cloneJson(found.template) }));
      },
      publish(request) {
        const checked = checkPublish(request, limits);
        if (!checked.ok) return Promise.resolve(checked);
        const versions = components.get(request.name) ?? new Map<string, StoredComponent>();
        if (versions.has(request.version)) {
          return Promise.resolve(failure('ALREADY_EXISTS', 'that version is already published'));
        }
        const total = [...components.values()].reduce((sum, map) => sum + map.size, 0);
        if (total >= limits.maxItems)
          return Promise.resolve(failure('LIMIT_EXCEEDED', 'too many versions'));
        const stored: StoredComponent = deepFreeze({
          name: request.name,
          version: request.version,
          hash: checked.value.hash,
          notes: request.notes,
          publishedAt: request.publishedAt,
          template: cloneJson(checked.value.template),
        });
        versions.set(request.version, stored);
        components.set(request.name, versions);
        return Promise.resolve(success({ ...stored, template: cloneJson(stored.template) }));
      },
    },
    assets: {
      list() {
        const list: AssetSummary[] = [...assets.entries()]
          .map(([id, asset]) => ({ id, mime: asset.mime, size: asset.bytes.length }))
          .sort(byName);
        return Promise.resolve(success(list));
      },
      get(id) {
        const checked = checkId(id);
        if (!checked.ok) return Promise.resolve(checked);
        const found = assets.get(id);
        if (found === undefined)
          return Promise.resolve(failure('NOT_FOUND', 'the asset was not found'));
        const data: AssetData = { mime: found.mime, bytes: new Uint8Array(found.bytes) };
        return Promise.resolve(success(data));
      },
      put(id, asset) {
        const checkedId = checkId(id);
        if (!checkedId.ok) return Promise.resolve(checkedId);
        const checked = checkAsset(asset, limits);
        if (!checked.ok) return Promise.resolve(checked);
        if (!assets.has(id) && assets.size >= limits.maxItems) {
          return Promise.resolve(failure('LIMIT_EXCEEDED', 'too many assets'));
        }
        assets.set(id, { mime: asset.mime, bytes: new Uint8Array(asset.bytes) });
        return Promise.resolve(success({ id, mime: asset.mime, size: asset.bytes.length }));
      },
      delete(id) {
        const checked = checkId(id);
        if (!checked.ok) return Promise.resolve(checked);
        return Promise.resolve(
          assets.delete(id) ? success(null) : failure('NOT_FOUND', 'the asset was not found'),
        );
      },
    },
  };
}
