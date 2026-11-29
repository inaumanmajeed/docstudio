import { type ComponentStore, type JsonValue } from '../core/index.js';
export type Bump = 'major' | 'minor' | 'patch';
export declare const COMPONENT_NAME: RegExp;
export declare const MAX_NOTES = 1000;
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
export type PublishOutcome = {
    readonly ok: true;
    readonly published: PublishedComponent;
} | {
    readonly ok: false;
    readonly reason: string;
};
export interface ComponentLibrary {
    list(): readonly ComponentSummary[];
    get(name: string, version: string): PublishedComponent | undefined;
    publish(request: PublishRequest): PublishOutcome;
}
export declare function contentHash(value: JsonValue): string | undefined;
export declare function bumpVersion(version: string | undefined, bump: Bump): string;
export declare function sortVersions(versions: readonly string[]): string[];
export declare function latestVersion(summary: ComponentSummary | undefined): string | undefined;
export declare function createMemoryLibrary(initial?: readonly PublishedComponent[]): ComponentLibrary;
export declare function libraryStore(library: ComponentLibrary): ComponentStore;
