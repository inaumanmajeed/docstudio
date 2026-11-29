import type { Registry } from '../registry/types.js';
import type { Template } from '../template/types.js';
import type { ComponentRef } from './types.js';
export declare function extractDependencies(template: Template, registry?: Registry): readonly ComponentRef[];
