import { canonicalizeTo } from './canonical.js';
import { DEFAULT_LIMITS } from './limits.js';
import { Sha256 } from './sha256.js';
export const HASH_PREFIX = 'sha256:';
export function hashValue(value, limits = DEFAULT_LIMITS) {
    const hasher = new Sha256();
    const diagnostics = canonicalizeTo(value, (chunk) => {
        hasher.updateString(chunk);
    }, limits);
    if (diagnostics.length > 0)
        return { ok: false, diagnostics };
    return { ok: true, hash: `${HASH_PREFIX}${hasher.digestHex()}` };
}
export function hashTemplate(value, limits = DEFAULT_LIMITS) {
    const result = hashValue(value, limits);
    return result.ok ? result.hash : undefined;
}
