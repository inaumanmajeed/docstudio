import { createDiagnostic } from '../diagnostics.js';
import { appendPointer } from '../pointer.js';
export const LOCK_PATTERN = '^[A-Za-z*][A-Za-z0-9_*-]{0,63}(\\.[A-Za-z0-9_*-]{1,64}){0,7}$';
const LOCK_REGEX = new RegExp(LOCK_PATTERN);
const KNOWN_ROOTS = new Set([
    '*',
    'page',
    'locale',
    'missingData',
    'theme',
    'tokens',
    'style',
    'styles',
]);
export const EMPTY_LOCKS = Object.freeze({
    patterns: Object.freeze([]),
    isLocked: () => false,
});
export function compileLocks(patterns, basePath = '') {
    if (patterns === undefined || patterns.length === 0)
        return { locks: EMPTY_LOCKS, diagnostics: [] };
    const diagnostics = [];
    const accepted = [];
    const segments = [];
    patterns.forEach((pattern, index) => {
        const pointer = appendPointer(basePath, index);
        if (!LOCK_REGEX.test(pattern)) {
            diagnostics.push(createDiagnostic('INVALID_LOCK', 'error', `invalid lock pattern "${pattern}"`, pointer));
            return;
        }
        const parts = pattern.split('.');
        const root = parts[0] ?? '';
        if (!KNOWN_ROOTS.has(root)) {
            diagnostics.push(createDiagnostic('INVALID_LOCK', 'warning', `lock pattern "${pattern}" starts with an unknown root`, pointer));
        }
        accepted.push(pattern);
        segments.push(parts);
    });
    if (segments.length === 0)
        return { locks: EMPTY_LOCKS, diagnostics };
    const locks = Object.freeze({
        patterns: Object.freeze([...accepted]),
        isLocked(path) {
            for (const pattern of segments) {
                if (pattern.length > path.length)
                    continue;
                let matches = true;
                for (let i = 0; i < pattern.length; i += 1) {
                    const part = pattern[i];
                    if (part !== '*' && part !== path[i]) {
                        matches = false;
                        break;
                    }
                }
                if (matches)
                    return true;
            }
            return false;
        },
    });
    return { locks, diagnostics };
}
