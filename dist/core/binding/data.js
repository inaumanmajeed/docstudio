import { DEFAULT_LIMITS } from '../limits.js';
import { scanJson } from '../validation/scan.js';
export function checkJsonData(data, limits = DEFAULT_LIMITS) {
    return scanJson(data, limits, false);
}
