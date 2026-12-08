import { describe, expect, it } from 'vitest';
import { createCollector, createDiagnostic, DIAGNOSTIC_CODES } from './diagnostics.js';

describe('diagnostics', () => {
  it('creates diagnostics with a root path by default', () => {
    expect(createDiagnostic('LIMIT_EXCEEDED', 'error', 'too big')).toEqual({
      code: 'LIMIT_EXCEEDED',
      severity: 'error',
      message: 'too big',
      path: '',
    });
  });
  it('lists every code exactly once', () => {
    expect([...DIAGNOSTIC_CODES].sort()).toEqual([
      'ARITY',
      'ASSET_NOT_FOUND',
      'ASSET_REJECTED',
      'BINDING_TYPE',
      'COMPONENT_INVALID',
      'COMPONENT_NOT_FOUND',
      'COMPOSITE_CYCLE',
      'DIAGNOSTICS_TRUNCATED',
      'DIVISION_BY_ZERO',
      'DUPLICATE_ID',
      'DUPLICATE_REGISTRATION',
      'FONT_REJECTED',
      'FORMATTER_FAILURE',
      'FRAME_MISSING',
      'FRAME_OUTSIDE_FIXED',
      'ICON_NOT_FOUND',
      'ICON_REJECTED',
      'INVALID_EXPRESSION',
      'INVALID_JSON_VALUE',
      'INVALID_LIMIT',
      'INVALID_LOCK',
      'INVALID_PATH',
      'INVALID_PDF_REQUEST',
      'INVALID_RDT',
      'INVALID_REGISTRATION',
      'INVALID_STYLE_VALUE',
      'INVALID_TABLE',
      'INVALID_VERSION',
      'LIMIT_EXCEEDED',
      'LOCKED_PROPERTY',
      'MIGRATION_FAILED',
      'MIGRATION_GAP',
      'MISSING_DATA',
      'NEWER_VERSION',
      'NON_FINITE',
      'PAGE_RULE_UNSUPPORTED',
      'PDF_FURNITURE_MISMATCH',
      'PDF_FURNITURE_UNAVAILABLE',
      'PDF_QUEUE_FULL',
      'PDF_RENDER_FAILED',
      'PDF_SERVER_ERROR',
      'PDF_TIMEOUT',
      'PDF_TOO_LARGE',
      'PDF_TRANSPORT_FAILED',
      'PDF_UNAVAILABLE',
      'REGION_OVERFLOW',
      'REGION_TOO_TALL',
      'SCHEMA_VIOLATION',
      'SCOPE_VIOLATION',
      'TYPE_ERROR',
      'UNKNOWN_BINDING',
      'UNKNOWN_COMPONENT',
      'UNKNOWN_FORMATTER',
      'UNKNOWN_FUNCTION',
      'UNKNOWN_SLOT',
      'UNKNOWN_STYLE',
      'UNKNOWN_THEME',
      'UNKNOWN_TOKEN',
      'UNPINNED_COMPONENT',
      'UNSAFE_PATH',
      'UNSAFE_STYLE_VALUE',
      'UNSUPPORTED_VERSION',
      'UNUSED_IMPORT',
      'VALIDATOR_FAILURE',
      'WRONG_TYPE',
    ]);
  });
  it('collects diagnostics and tracks errors', () => {
    const collector = createCollector(10);
    collector.add(createDiagnostic('INVALID_LIMIT', 'warning', 'w'));
    expect(collector.hasErrors()).toBe(false);
    collector.add(createDiagnostic('INVALID_LIMIT', 'error', 'e'));
    expect(collector.hasErrors()).toBe(true);
    expect(collector.list()).toHaveLength(2);
  });
  it('caps the list and adds one truncation marker', () => {
    const collector = createCollector(3);
    for (let i = 0; i < 100; i += 1) {
      collector.add(createDiagnostic('INVALID_LIMIT', 'error', String(i)));
    }
    const list = collector.list();
    expect(list).toHaveLength(4);
    expect(list[3]?.code).toBe('DIAGNOSTICS_TRUNCATED');
    expect(collector.isTruncated()).toBe(true);
    expect(collector.hasErrors()).toBe(true);
  });
});
