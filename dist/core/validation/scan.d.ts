import { type Diagnostic } from '../diagnostics.js';
import type { Limits } from '../limits.js';
export declare function scanJson(value: unknown, limits: Limits, countTemplateNodes?: boolean): Diagnostic[];
