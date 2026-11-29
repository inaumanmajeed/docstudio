import { type JsonValue } from '../core/index.js';
export declare const STORAGE_ID: RegExp;
export declare const COMPONENT_NAME: RegExp;
export declare const ASSET_MIME_TYPES: readonly string[];
export interface StorageLimits {
    readonly maxTemplateBytes: number;
    readonly maxAssetBytes: number;
    readonly maxNotesChars: number;
    readonly maxItems: number;
}
export declare const DEFAULT_STORAGE_LIMITS: StorageLimits;
export type StorageErrorCode = 'INVALID_ID' | 'INVALID_VALUE' | 'NOT_FOUND' | 'CONFLICT' | 'ALREADY_EXISTS' | 'TOO_LARGE' | 'LIMIT_EXCEEDED' | 'IO_ERROR';
export type StorageResult<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly code: StorageErrorCode;
    readonly message: string;
};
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
    save(id: string, template: JsonValue, expectedRevision: number): Promise<StorageResult<StoredTemplate>>;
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
export declare function failure<T>(code: StorageErrorCode, message: string): StorageResult<T>;
export declare function success<T>(value: T): StorageResult<T>;
export declare function checkId(id: string): StorageResult<string>;
export declare function checkComponentName(name: string): StorageResult<string>;
export declare function checkVersion(version: string): StorageResult<string>;
export declare function sizeOf(value: JsonValue): number;
export declare function checkTemplate(value: unknown, limits: StorageLimits): StorageResult<JsonValue>;
export declare function checkAsset(asset: AssetData, limits: StorageLimits): StorageResult<AssetData>;
export declare function checkPublish(request: ComponentPublishRequest, limits: StorageLimits): StorageResult<{
    readonly template: JsonValue;
    readonly hash: string;
}>;
