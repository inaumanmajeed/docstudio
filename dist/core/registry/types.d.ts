import type { JsonObject } from '../json.js';
export type ComponentCategory = 'leaf' | 'container' | 'data';
export type ResolveFacet = (props: JsonObject) => JsonObject | undefined;
export interface ComponentDefinition {
    readonly type: string;
    readonly category: ComponentCategory;
    readonly childSlots: readonly string[];
    readonly schema?: JsonObject;
    readonly resolve?: ResolveFacet;
}
export interface Registry {
    get(type: string): ComponentDefinition | undefined;
    has(type: string): boolean;
    types(): readonly string[];
    register(definition: ComponentDefinition): boolean;
}
