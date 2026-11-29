import { type Diagnostic } from '../diagnostics.js';
import { type Limits } from '../limits.js';
import type { SectionConfig, Style, TemplateConfig } from '../template/types.js';
import { type LockSet } from './locks.js';
import type { ApplicationConfig, ConfigScope, EffectiveConfig } from './types.js';
export interface ConfigLayers {
    readonly application?: ApplicationConfig | undefined;
    readonly template?: {
        readonly config?: TemplateConfig | undefined;
        readonly styles?: Readonly<Record<string, Style>> | undefined;
    } | undefined;
}
export interface ConfigResolution {
    readonly config: EffectiveConfig;
    readonly scope: ConfigScope;
    readonly hash: string | undefined;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function resolveConfig(layers: ConfigLayers, limits?: Limits): ConfigResolution;
export interface SectionEntry {
    readonly scope: ConfigScope;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function enterSection(scope: ConfigScope, config: SectionConfig | undefined, pointer: string): SectionEntry;
export type { LockSet };
