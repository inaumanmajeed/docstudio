import type { Diagnostic } from '../diagnostics.js';
import type { ComponentLock } from '../composite/types.js';
import type { AppliedMigration } from '../migration/migrate.js';
import type { Rdt, RdtNode } from '../rdt/types.js';
import type { TraceEntry } from '../binding/types.js';

export interface CompileStats {
  readonly nodes: number;
  readonly tableRows: number;
  readonly cells: number;
  readonly textRuns: number;
}

export interface CompileMeta {
  readonly rdtVersion: Rdt['rdtVersion'];
  readonly schemaVersion: string;
  readonly migrations: readonly AppliedMigration[];
  readonly templateHash: string | undefined;
  readonly configHash: string | undefined;
  readonly dataHash: string | undefined;
  readonly treeHash: string | undefined;
  readonly components: readonly ComponentLock[];
  readonly stats: CompileStats;
  readonly errors: number;
  readonly warnings: number;
}

export interface CompileTrace {
  readonly entries: readonly TraceEntry[];
  readonly truncated: boolean;
}

export function statsOf(tree: Rdt): CompileStats {
  let nodes = 0;
  let tableRows = 0;
  let cells = 0;
  let textRuns = 0;
  const pending: RdtNode[] = [
    ...tree.body,
    ...(tree.header?.children ?? []),
    ...(tree.footer?.children ?? []),
    ...(tree.regions ?? []).flatMap((region) => region.children),
  ];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    nodes += 1;
    if (node.kind === 'text') textRuns += node.runs.length;
    if (node.kind === 'table') {
      tableRows += node.rows.length;
      for (const row of node.rows) cells += row.cells.length;
    }
    if ('children' in node) pending.push(...node.children);
  }
  return { nodes, tableRows, cells, textRuns };
}

export function countSeverities(diagnostics: readonly Diagnostic[]): {
  readonly errors: number;
  readonly warnings: number;
} {
  let errors = 0;
  let warnings = 0;
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity === 'error') errors += 1;
    else warnings += 1;
  }
  return { errors, warnings };
}
