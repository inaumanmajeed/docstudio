import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateRelease } from './release/readiness.js';

const root = join(import.meta.dirname, '..');
const strict = process.argv.includes('--strict');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const output = execFileSync('npm', ['pack', '--json', '--dry-run', '--ignore-scripts'], {
  cwd: root,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
const packed: unknown = JSON.parse(output);
const info: unknown = Array.isArray(packed) ? packed[0] : undefined;
if (!isRecord(info) || !Array.isArray(info['files'])) throw new Error('unexpected npm pack output');
const files = info['files'].flatMap((entry: unknown) =>
  isRecord(entry) && typeof entry['path'] === 'string' ? [entry['path']] : [],
);
const manifest: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const report = evaluateRelease({ manifest, files });

for (const entry of report.checks) {
  const detail = entry.ok || entry.detail === '' ? '' : `: ${entry.detail}`;
  console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${entry.name}${detail}`);
}
for (const entry of report.blockers) console.log(`OPEN  ${entry.name}: ${entry.detail}`);

const reportDir = join(root, 'validation', 'artifacts', 'tmp');
mkdirSync(reportDir, { recursive: true });
writeFileSync(join(reportDir, 'release-check.json'), JSON.stringify(report, null, 2));

const failed = report.checks.filter((entry) => !entry.ok);
console.log(
  `\nrelease check: ${String(report.checks.length - failed.length)}/${String(report.checks.length)} checks passed, ${String(report.blockers.length)} open decisions`,
);
if (failed.length > 0 || (strict && report.blockers.length > 0)) process.exitCode = 1;
