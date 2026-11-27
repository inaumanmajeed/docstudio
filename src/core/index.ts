export const CORE_MODULE_ID = 'ds:core' as const;

export type { JsonObject, JsonPrimitive, JsonValue } from './json.js';
export { isPlainObject } from './json.js';

export type { Diagnostic, DiagnosticCode, DiagnosticCollector, Severity } from './diagnostics.js';
export { createCollector, createDiagnostic, DIAGNOSTIC_CODES } from './diagnostics.js';

export type { LimitName, Limits, NormalizedLimits } from './limits.js';
export { DEFAULT_LIMITS, LIMIT_CEILINGS, LIMIT_NAMES, normalizeLimits } from './limits.js';

export {
  appendPointer,
  escapePointerSegment,
  parsePointer,
  unescapePointerSegment,
} from './pointer.js';

export type { CanonicalResult, ChunkSink } from './canonical.js';
export { canonicalize, canonicalizeTo } from './canonical.js';

export { Sha256, sha256Hex } from './sha256.js';

export type { HashResult } from './hash.js';
export { HASH_PREFIX, hashValue } from './hash.js';
