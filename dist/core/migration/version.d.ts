export interface SchemaVersion {
    readonly major: number;
    readonly minor: number;
    readonly patch: number;
}
export declare function parseVersion(text: unknown): SchemaVersion | undefined;
export declare function compareVersions(a: SchemaVersion, b: SchemaVersion): number;
export declare function formatVersion(version: SchemaVersion): string;
