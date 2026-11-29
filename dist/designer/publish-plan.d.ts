import { type Diagnostic, type JsonValue, type Registry } from '../core/index.js';
import { type Bump, type ComponentLibrary, type PublishOutcome } from './library.js';
export interface PublishInput {
    readonly library: ComponentLibrary;
    readonly name: string;
    readonly template: JsonValue;
    readonly bump: Bump;
    readonly notes: string;
    readonly registry?: Registry;
}
export interface PublishPlan {
    readonly name: string;
    readonly version: string;
    readonly previous: string | undefined;
    readonly hash: string;
    readonly bump: Bump;
    readonly dependencies: readonly string[];
    readonly notes: string;
}
export type PlanResult = {
    readonly ok: true;
    readonly plan: PublishPlan;
} | {
    readonly ok: false;
    readonly reason: string;
    readonly diagnostics: readonly Diagnostic[];
};
export declare function planPublish(input: PublishInput): PlanResult;
export declare function executePublish(library: ComponentLibrary, plan: PublishPlan, template: JsonValue, publishedAt: string): PublishOutcome;
