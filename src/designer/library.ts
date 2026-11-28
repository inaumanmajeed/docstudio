import {
  cloneJson,
  compareVersions,
  formatVersion,
  hashValue,
  parseVersion,
  type ComponentStore,
  type JsonValue,
  type SchemaVersion,
} from '../core/index.js';

export type Bump = 'major' | 'minor' | 'patch';

export const COMPONENT_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const MAX_NOTES = 1000;

export interface PublishedComponent {
  readonly name: string;
  readonly version: string;
  readonly template: JsonValue;
  readonly hash: string;
  readonly notes: string;
  readonly publishedAt: string;
}

export interface VersionInfo {
  readonly version: string;
  readonly hash: string;
  readonly notes: string;
  readonly publishedAt: string;
}

export interface ComponentSummary {
  readonly name: string;
  readonly versions: readonly VersionInfo[];
}

export interface PublishRequest {
  readonly name: string;
  readonly version: string;
  readonly template: JsonValue;
  readonly notes: string;
  readonly publishedAt: string;
}

export type PublishOutcome =
  | { readonly ok: true; readonly published: PublishedComponent }
  | { readonly ok: false; readonly reason: string };

export interface ComponentLibrary {
  list(): readonly ComponentSummary[];
  get(name: string, version: string): PublishedComponent | undefined;
  publish(request: PublishRequest): PublishOutcome;
}

export function contentHash(value: JsonValue): string | undefined {
  const result = hashValue(value);
  return result.ok ? result.hash : undefined;
}

export function bumpVersion(version: string | undefined, bump: Bump): string {
  const parsed = version === undefined ? undefined : parseVersion(version);
  if (parsed === undefined) return '1.0.0';
  const next: SchemaVersion =
    bump === 'major'
      ? { major: parsed.major + 1, minor: 0, patch: 0 }
      : bump === 'minor'
        ? { major: parsed.major, minor: parsed.minor + 1, patch: 0 }
        : { major: parsed.major, minor: parsed.minor, patch: parsed.patch + 1 };
  return formatVersion(next);
}

export function sortVersions(versions: readonly string[]): string[] {
  const parsed = versions.flatMap((text) => {
    const version = parseVersion(text);
    return version === undefined ? [] : [{ text, version }];
  });
  return parsed.sort((a, b) => compareVersions(a.version, b.version)).map((entry) => entry.text);
}

export function latestVersion(summary: ComponentSummary | undefined): string | undefined {
  if (summary === undefined) return undefined;
  return sortVersions(summary.versions.map((entry) => entry.version)).at(-1);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export function createMemoryLibrary(initial: readonly PublishedComponent[] = []): ComponentLibrary {
  const store = new Map<string, Map<string, PublishedComponent>>();
  const add = (record: PublishedComponent): boolean => {
    const versions = store.get(record.name) ?? new Map<string, PublishedComponent>();
    if (versions.has(record.version)) return false;
    versions.set(record.version, deepFreeze({ ...record, template: cloneJson(record.template) }));
    store.set(record.name, versions);
    return true;
  };
  for (const record of initial) add(record);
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
      if (request.notes.length > MAX_NOTES) return { ok: false, reason: 'the notes are too long' };
      if (store.get(request.name)?.has(request.version) === true) {
        return { ok: false, reason: `${request.name}@${request.version} is already published` };
      }
      const hash = contentHash(request.template);
      if (hash === undefined) return { ok: false, reason: 'the template could not be hashed' };
      const record: PublishedComponent = {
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

export function libraryStore(library: ComponentLibrary): ComponentStore {
  return {
    get(name, version) {
      const record = library.get(name, version);
      return record === undefined ? undefined : { template: record.template };
    },
  };
}
