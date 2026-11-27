export interface BenchOptions {
  readonly warmupRuns?: number;
  readonly minSamples?: number;
  readonly maxSamples?: number;
  readonly timeBudgetMs?: number;
}

export interface BenchStats {
  readonly name: string;
  readonly samples: number;
  readonly medianMs: number;
  readonly p95Ms: number;
  readonly minMs: number;
  readonly opsPerSecond: number;
}

export function summarize(name: string, durations: readonly number[]): BenchStats {
  const sorted = [...durations].sort((a, b) => a - b);
  const at = (fraction: number): number =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
  const median = at(0.5);
  return {
    name,
    samples: sorted.length,
    medianMs: median,
    p95Ms: at(0.95),
    minMs: sorted[0] ?? 0,
    opsPerSecond: median > 0 ? 1000 / median : Number.POSITIVE_INFINITY,
  };
}

export function measure(name: string, run: () => void, options: BenchOptions = {}): BenchStats {
  const warmup = options.warmupRuns ?? 3;
  const minSamples = options.minSamples ?? 10;
  const maxSamples = options.maxSamples ?? 1000;
  const budget = options.timeBudgetMs ?? 1000;
  for (let i = 0; i < warmup; i += 1) run();
  const durations: number[] = [];
  const started = performance.now();
  while (
    durations.length < maxSamples &&
    (durations.length < minSamples || performance.now() - started < budget)
  ) {
    const before = performance.now();
    run();
    durations.push(performance.now() - before);
  }
  return summarize(name, durations);
}

export function formatTable(rows: readonly (readonly string[])[]): string {
  const widths =
    rows[0]?.map((_, column) => Math.max(...rows.map((r) => (r[column] ?? '').length))) ?? [];
  return rows
    .map((row) => row.map((cell, column) => cell.padEnd(widths[column] ?? 0)).join('  '))
    .join('\n');
}
