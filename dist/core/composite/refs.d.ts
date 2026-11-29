export interface ParsedComponentRef {
    readonly name: string;
    readonly version: string | undefined;
}
export declare function parseComponentRef(ref: string): ParsedComponentRef;
