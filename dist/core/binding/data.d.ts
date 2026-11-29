import type { Diagnostic } from '../diagnostics.js';
import { type Limits } from '../limits.js';
export declare function checkJsonData(data: unknown, limits?: Limits): Diagnostic[];
