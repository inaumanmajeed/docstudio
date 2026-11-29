import { type Diagnostic, type JsonValue, type MigrationRegistry, type Registry } from '../core/index.js';
import { type ComponentLibrary } from './library.js';
import { type CatalogEntry } from './references.js';
export interface ImpactInput {
    readonly document: JsonValue;
    readonly from: string;
    readonly to: string;
    readonly library: ComponentLibrary;
    readonly data: JsonValue;
    readonly component?: boolean;
    readonly registry?: Registry;
    readonly migrations?: MigrationRegistry;
}
export type Impact = {
    readonly ok: true;
    readonly document: JsonValue;
    readonly before: readonly Diagnostic[];
    readonly after: readonly Diagnostic[];
    readonly added: readonly Diagnostic[];
    readonly resolved: readonly Diagnostic[];
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function previewRepin(input: ImpactInput): Impact;
export interface PinStatus {
    readonly ref: string;
    readonly name: string;
    readonly version: string | undefined;
    readonly latest: string | undefined;
    readonly known: boolean;
    readonly newer: boolean;
    readonly versions: readonly string[];
}
export declare function pinStatuses(document: JsonValue, library: ComponentLibrary): readonly PinStatus[];
export declare function upgradeAllToLatest(document: JsonValue, library: ComponentLibrary): {
    document: JsonValue;
    changed: number;
};
export declare function libraryEntries(library: ComponentLibrary): CatalogEntry[];
