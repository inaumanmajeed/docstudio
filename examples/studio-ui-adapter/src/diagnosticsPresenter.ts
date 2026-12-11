import type { Diagnostic } from './documentEngine.js';

export interface DiagnosticsSummary {
  readonly errorCount: number;
  readonly warningCount: number;
  readonly items: readonly Diagnostic[];
}

export function summarizeDiagnostics(diagnostics: readonly Diagnostic[]): DiagnosticsSummary {
  let errorCount = 0;
  let warningCount = 0;
  for (const entry of diagnostics) {
    if (entry.severity === 'error') errorCount += 1;
    else if (entry.severity === 'warning') warningCount += 1;
  }
  return { errorCount, warningCount, items: diagnostics };
}
