import { createDiagnostic, type DiagnosticCollector } from '../core/index.js';
import type { AssetResolver } from './assets.js';
import type { StyleSheet } from './stylesheet.js';
import type { RenderTarget } from './types.js';
export interface Env {
    readonly sheet: StyleSheet;
    readonly collector: DiagnosticCollector;
    readonly target: RenderTarget;
    readonly assets: AssetResolver | undefined;
    readonly maxImageBytes: number;
    readonly maxNodes: number;
    readonly region: 'header' | 'footer' | undefined;
    readonly families: Set<string>;
    readonly pageNumbers: string[];
    nodes: number;
    exhausted: boolean;
}
export type Record2 = Readonly<Record<string, unknown>>;
export declare function isRecord(value: unknown): value is Record2;
export declare function listOf(value: unknown): readonly unknown[];
export declare function textOf(value: unknown): string;
export declare function warn(env: Env, code: Parameters<typeof createDiagnostic>[0], message: string, pointer: string): void;
export interface Prepared {
    readonly css: string[];
    readonly name: string;
}
export declare function prepare(env: Env, node: Record2, pointer: string, parentKind: string): Prepared;
export declare function classAttr(env: Env, hook: string, css: readonly string[]): string;
export declare function idAttr(node: Record2): string;
export declare function renderRuns(runs: readonly unknown[]): string;
export declare function escapeCell(text: string, bound: boolean): string;
