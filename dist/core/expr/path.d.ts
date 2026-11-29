import type { PathBase, PathSegment } from './compiled.js';
export interface ParsedPath {
    readonly base: PathBase;
    readonly parents: number;
    readonly segments: readonly PathSegment[];
}
export type PathFailure = {
    readonly code: 'INVALID_PATH' | 'UNSAFE_PATH';
    readonly message: string;
};
export declare function parsePathText(text: string): ParsedPath | PathFailure;
