import { canonicalizeTo } from './canonical.js';
import type { Diagnostic } from './diagnostics.js';
import { DEFAULT_LIMITS, type Limits } from './limits.js';
import { Sha256 } from './sha256.js';

export const HASH_PREFIX = 'sha256:';

export type HashResult =
  | { readonly ok: true; readonly hash: string }
  | { readonly ok: false; readonly diagnostics: readonly Diagnostic[] };

export function hashValue(value: unknown, limits: Limits = DEFAULT_LIMITS): HashResult {
  const hasher = new Sha256();
  const diagnostics = canonicalizeTo(
    value,
    (chunk) => {
      hasher.updateString(chunk);
    },
    limits,
  );
  if (diagnostics.length > 0) return { ok: false, diagnostics };
  return { ok: true, hash: `${HASH_PREFIX}${hasher.digestHex()}` };
}

export function hashTemplate(value: unknown, limits: Limits = DEFAULT_LIMITS): string | undefined {
  const result = hashValue(value, limits);
  return result.ok ? result.hash : undefined;
}
