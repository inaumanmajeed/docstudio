import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Check {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface GateResult {
  readonly gate: string;
  readonly checks: Check[];
  readonly metrics: Record<string, number | string | boolean>;
}

const ARTIFACTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'artifacts');

export function artifactPath(gate: string, name: string): string {
  const dir = join(ARTIFACTS, gate);
  mkdirSync(dir, { recursive: true });
  return join(dir, name);
}

export function saveArtifact(gate: string, name: string, data: Buffer | string): void {
  writeFileSync(artifactPath(gate, name), data);
}

export function newResult(gate: string): GateResult {
  return { gate, checks: [], metrics: {} };
}

export function record(result: GateResult, name: string, ok: boolean, detail = ''): void {
  result.checks.push({ name, ok, detail });
}

export function finish(result: GateResult): GateResult {
  saveArtifact(result.gate, 'result.json', `${JSON.stringify(result, null, 2)}\n`);
  for (const c of result.checks) {
    console.log(
      `${c.ok ? 'PASS' : 'FAIL'} ${result.gate} ${c.name}${c.detail ? `: ${c.detail}` : ''}`,
    );
  }
  return result;
}
