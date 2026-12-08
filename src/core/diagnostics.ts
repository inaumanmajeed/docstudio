export type Severity = 'error' | 'warning' | 'info';

export const DIAGNOSTIC_CODES = [
  'LIMIT_EXCEEDED',
  'INVALID_JSON_VALUE',
  'INVALID_LIMIT',
  'DIAGNOSTICS_TRUNCATED',
  'SCHEMA_VIOLATION',
  'VALIDATOR_FAILURE',
  'INVALID_EXPRESSION',
  'UNKNOWN_FUNCTION',
  'ARITY',
  'TYPE_ERROR',
  'DIVISION_BY_ZERO',
  'NON_FINITE',
  'UNSAFE_PATH',
  'INVALID_PATH',
  'UNKNOWN_FORMATTER',
  'FORMATTER_FAILURE',
  'LOCKED_PROPERTY',
  'UNKNOWN_THEME',
  'UNKNOWN_TOKEN',
  'INVALID_STYLE_VALUE',
  'UNKNOWN_STYLE',
  'INVALID_LOCK',
  'MISSING_DATA',
  'WRONG_TYPE',
  'INVALID_REGISTRATION',
  'DUPLICATE_REGISTRATION',
  'DUPLICATE_ID',
  'UNKNOWN_COMPONENT',
  'UNUSED_IMPORT',
  'SCOPE_VIOLATION',
  'FRAME_OUTSIDE_FIXED',
  'FRAME_MISSING',
  'INVALID_TABLE',
  'INVALID_VERSION',
  'UNSUPPORTED_VERSION',
  'NEWER_VERSION',
  'MIGRATION_GAP',
  'MIGRATION_FAILED',
  'COMPONENT_NOT_FOUND',
  'COMPONENT_INVALID',
  'UNPINNED_COMPONENT',
  'COMPOSITE_CYCLE',
  'UNKNOWN_SLOT',
  'UNKNOWN_BINDING',
  'BINDING_TYPE',
  'INVALID_RDT',
  'REGION_OVERFLOW',
  'REGION_TOO_TALL',
  'PAGE_RULE_UNSUPPORTED',
  'UNSAFE_STYLE_VALUE',
  'ASSET_NOT_FOUND',
  'ASSET_REJECTED',
  'FONT_REJECTED',
  'ICON_NOT_FOUND',
  'ICON_REJECTED',
  'INVALID_PDF_REQUEST',
  'PDF_TRANSPORT_FAILED',
  'PDF_SERVER_ERROR',
  'PDF_QUEUE_FULL',
  'PDF_TIMEOUT',
  'PDF_RENDER_FAILED',
  'PDF_TOO_LARGE',
  'PDF_UNAVAILABLE',
  'PDF_FURNITURE_MISMATCH',
  'PDF_FURNITURE_UNAVAILABLE',
] as const;

export type DiagnosticCode = (typeof DIAGNOSTIC_CODES)[number];

export interface Diagnostic {
  readonly code: DiagnosticCode;
  readonly severity: Severity;
  readonly message: string;
  readonly path: string;
}

export function createDiagnostic(
  code: DiagnosticCode,
  severity: Severity,
  message: string,
  path = '',
): Diagnostic {
  return { code, severity, message, path };
}

export interface DiagnosticCollector {
  add(diagnostic: Diagnostic): void;
  list(): readonly Diagnostic[];
  hasErrors(): boolean;
  isTruncated(): boolean;
}

export function createCollector(maxDiagnostics: number): DiagnosticCollector {
  const items: Diagnostic[] = [];
  let truncated = false;
  let errors = false;
  return {
    add(diagnostic: Diagnostic): void {
      if (diagnostic.severity === 'error') errors = true;
      if (items.length >= maxDiagnostics) {
        if (!truncated) {
          truncated = true;
          items.push(
            createDiagnostic(
              'DIAGNOSTICS_TRUNCATED',
              'info',
              `further diagnostics were dropped after ${String(maxDiagnostics)}`,
            ),
          );
        }
        return;
      }
      items.push(diagnostic);
    },
    list(): readonly Diagnostic[] {
      return items;
    },
    hasErrors(): boolean {
      return errors;
    },
    isTruncated(): boolean {
      return truncated;
    },
  };
}
