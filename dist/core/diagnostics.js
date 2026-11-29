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
    'UNSAFE_STYLE_VALUE',
    'ASSET_NOT_FOUND',
    'ASSET_REJECTED',
    'FONT_REJECTED',
    'INVALID_PDF_REQUEST',
    'PDF_TRANSPORT_FAILED',
    'PDF_SERVER_ERROR',
    'PDF_QUEUE_FULL',
    'PDF_TIMEOUT',
    'PDF_RENDER_FAILED',
    'PDF_TOO_LARGE',
    'PDF_UNAVAILABLE',
];
export function createDiagnostic(code, severity, message, path = '') {
    return { code, severity, message, path };
}
export function createCollector(maxDiagnostics) {
    const items = [];
    let truncated = false;
    let errors = false;
    return {
        add(diagnostic) {
            if (diagnostic.severity === 'error')
                errors = true;
            if (items.length >= maxDiagnostics) {
                if (!truncated) {
                    truncated = true;
                    items.push(createDiagnostic('DIAGNOSTICS_TRUNCATED', 'info', `further diagnostics were dropped after ${String(maxDiagnostics)}`));
                }
                return;
            }
            items.push(diagnostic);
        },
        list() {
            return items;
        },
        hasErrors() {
            return errors;
        },
        isTruncated() {
            return truncated;
        },
    };
}
