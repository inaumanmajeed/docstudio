import { type Diagnostic } from '../diagnostics.js';
import type { Color, Expr, Spacing, Style, StyleWhen } from '../template/types.js';
import type { LockSet } from './locks.js';
import type { ConfigScope, ResolvedStyle, SpacingBox, TokenMap } from './types.js';
export interface StyleContext {
    readonly tokens: TokenMap;
    readonly locks: LockSet;
    readonly enforceLocks: boolean;
    readonly diagnostics: Diagnostic[];
}
export declare function normalizeSpacing(spacing: Spacing): SpacingBox | undefined;
export declare function resolveColorValue(value: Color, ctx: StyleContext, pointer: string): string | undefined;
export declare function resolveStyleLayer(layer: Style, ctx: StyleContext, pointer: string): ResolvedStyle;
export declare function mergeResolved(base: ResolvedStyle, overlay: ResolvedStyle): ResolvedStyle;
export declare function freezeStyle(style: ResolvedStyle): ResolvedStyle;
export interface StyledNode {
    readonly style?: Style | undefined;
    readonly styleRef?: string | undefined;
    readonly styleWhen?: readonly StyleWhen[] | undefined;
}
export interface StyleResolution {
    readonly style: ResolvedStyle;
    readonly diagnostics: readonly Diagnostic[];
}
export type ConditionEvaluator = (condition: Expr, pointer: string) => boolean;
export interface StyleResolver {
    resolve(node: StyledNode, pointer: string, evaluate: ConditionEvaluator): StyleResolution;
}
export declare function createStyleResolver(scope: ConfigScope): StyleResolver;
