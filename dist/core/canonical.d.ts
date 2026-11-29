import { type Diagnostic } from './diagnostics.js';
import { type Limits } from './limits.js';
export type ChunkSink = (chunk: string) => void;
export declare function canonicalizeTo(value: unknown, sink: ChunkSink, limits?: Limits): Diagnostic[];
export type CanonicalResult = {
    readonly ok: true;
    readonly text: string;
} | {
    readonly ok: false;
    readonly diagnostics: readonly Diagnostic[];
};
export declare function canonicalize(value: unknown, limits?: Limits): CanonicalResult;
