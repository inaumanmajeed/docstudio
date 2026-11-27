import type { Diagnostic } from '../diagnostics.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { scanJson } from '../validation/scan.js';

export function checkJsonData(data: unknown, limits: Limits = DEFAULT_LIMITS): Diagnostic[] {
  return scanJson(data, limits, false);
}
