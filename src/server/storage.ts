import { hashValue, isJsonValue, parseVersion, type JsonValue } from '../core/index.js';
import { DEFAULT_MAX_IMAGE_BYTES, matchesMime } from '../render/index.js';

export const STORAGE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export const COMPONENT_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const ASSET_MIME_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
];

export interface StorageLimits {
  readonly maxTemplateBytes: number;
  readonly maxAssetBytes: number;
  readonly maxNotesChars: number;
  readonly maxItems: number;
}

export const DEFAULT_STORAGE_LIMITS: StorageLimits = {
  maxTemplateBytes: 5 * 1024 * 1024,
  maxAssetBytes: DEFAULT_MAX_IMAGE_BYTES,
  maxNotesChars: 1000,
  maxItems: 10_000,
};

export type StorageErrorCode =
  | 'INVALID_ID'
  | 'INVALID_VALUE'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ALREADY_EXISTS'
  | 'TOO_LARGE'
  | 'LIMIT_EXCEEDED'
  | 'IO_ERROR';

export type StorageResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: StorageErrorCode; readonly message: string };

export interface TemplateSummary {
  readonly id: string;
  readonly revision: number;
  readonly updatedAt: string;
}

export interface StoredTemplate extends TemplateSummary {
  readonly template: JsonValue;
}

export interface TemplateStore {
  list(): Promise<StorageResult<readonly TemplateSummary[]>>;
  get(id: string): Promise<StorageResult<StoredTemplate>>;
  save(
    id: string,
    template: JsonValue,
    expectedRevision: number,
  ): Promise<StorageResult<StoredTemplate>>;
  delete(id: string): Promise<StorageResult<null>>;
}

export interface ComponentVersion {
  readonly version: string;
  readonly hash: string;
  readonly notes: string;
  readonly publishedAt: string;
}

export interface ComponentSummary {
  readonly name: string;
  readonly versions: readonly ComponentVersion[];
}

export interface StoredComponent extends ComponentVersion {
  readonly name: string;
  readonly template: JsonValue;
}

export interface ComponentPublishRequest {
  readonly name: string;
  readonly version: string;
  readonly template: JsonValue;
  readonly notes: string;
  readonly publishedAt: string;
}

export interface ComponentStorage {
  list(): Promise<StorageResult<readonly ComponentSummary[]>>;
  get(name: string, version: string): Promise<StorageResult<StoredComponent>>;
  publish(request: ComponentPublishRequest): Promise<StorageResult<StoredComponent>>;
}

export interface AssetData {
  readonly mime: string;
  readonly bytes: Uint8Array;
}

export interface AssetSummary {
  readonly id: string;
  readonly mime: string;
  readonly size: number;
}

export interface AssetStore {
  list(): Promise<StorageResult<readonly AssetSummary[]>>;
  get(id: string): Promise<StorageResult<AssetData>>;
  put(id: string, asset: AssetData): Promise<StorageResult<AssetSummary>>;
  delete(id: string): Promise<StorageResult<null>>;
}

export interface Storage {
  readonly templates: TemplateStore;
  readonly components: ComponentStorage;
  readonly assets: AssetStore;
}

export function failure<T>(code: StorageErrorCode, message: string): StorageResult<T> {
  return { ok: false, code, message };
}

export function success<T>(value: T): StorageResult<T> {
  return { ok: true, value };
}

export function checkId(id: string): StorageResult<string> {
  return STORAGE_ID.test(id) ? success(id) : failure('INVALID_ID', 'the identifier is not valid');
}

export function checkComponentName(name: string): StorageResult<string> {
  return COMPONENT_NAME.test(name)
    ? success(name)
    : failure('INVALID_ID', 'the component name is not valid');
}

export function checkVersion(version: string): StorageResult<string> {
  return parseVersion(version) === undefined
    ? failure('INVALID_ID', 'the version is not valid')
    : success(version);
}

export function sizeOf(value: JsonValue): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

export function checkTemplate(value: unknown, limits: StorageLimits): StorageResult<JsonValue> {
  if (!isJsonValue(value)) return failure('INVALID_VALUE', 'the value is not JSON');
  if (sizeOf(value) > limits.maxTemplateBytes)
    return failure('TOO_LARGE', 'the value is too large');
  return success(value);
}

export function checkAsset(asset: AssetData, limits: StorageLimits): StorageResult<AssetData> {
  if (!ASSET_MIME_TYPES.includes(asset.mime)) {
    return failure('INVALID_VALUE', 'the media type is not supported');
  }
  if (asset.bytes.length === 0) return failure('INVALID_VALUE', 'the asset is empty');
  if (asset.bytes.length > limits.maxAssetBytes)
    return failure('TOO_LARGE', 'the asset is too large');
  if (!matchesMime(asset.mime, asset.bytes)) {
    return failure('INVALID_VALUE', 'the content does not match the media type');
  }
  return success(asset);
}

export function checkPublish(
  request: ComponentPublishRequest,
  limits: StorageLimits,
): StorageResult<{ readonly template: JsonValue; readonly hash: string }> {
  const name = checkComponentName(request.name);
  if (!name.ok) return name;
  const version = checkVersion(request.version);
  if (!version.ok) return version;
  if (request.notes.length > limits.maxNotesChars) {
    return failure('INVALID_VALUE', 'the notes are too long');
  }
  const template = checkTemplate(request.template, limits);
  if (!template.ok) return template;
  const hash = hashValue(template.value);
  if (!hash.ok) return failure('INVALID_VALUE', 'the template could not be hashed');
  return success({ template: template.value, hash: hash.hash });
}
