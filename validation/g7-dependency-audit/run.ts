import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readInstalledPackages } from '../../scripts/policy/installed-packages.js';
import { ALLOWED_LICENSES, isAllowedExpression } from '../../scripts/policy/license-rules.js';
import { saveArtifact } from '../lib/result.js';

interface DirectDependency {
  readonly name: string;
  readonly version: string;
  readonly scope: 'root-dev' | 'validation';
}

interface AuditRow {
  readonly name: string;
  readonly version: string;
  readonly scope: string;
  readonly license: string;
  readonly allowed: boolean;
  readonly lastPublish: string;
  readonly monthsSincePublish: number;
  readonly unpackedKb: number;
  readonly deprecated: boolean;
}

const root = join(import.meta.dirname, '..', '..');

function readDependencies(file: string, scope: DirectDependency['scope']): DirectDependency[] {
  const parsed: unknown = JSON.parse(readFileSync(join(root, file), 'utf8'));
  const out: DirectDependency[] = [];
  if (typeof parsed !== 'object' || parsed === null) return out;
  for (const key of ['dependencies', 'devDependencies']) {
    const section: unknown = Object.entries(parsed).find(([k]) => k === key)?.[1];
    if (typeof section !== 'object' || section === null) continue;
    for (const [name, version] of Object.entries(section)) {
      if (typeof version === 'string')
        out.push({ name, version: version.replace(/^[^\d]*/, ''), scope });
    }
  }
  return out;
}

function npmView(name: string, version: string): unknown {
  const output = execFileSync('npm', ['view', `${name}@${version}`, '--json'], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(output);
}

function field(record: unknown, ...keys: string[]): unknown {
  let node: unknown = record;
  for (const key of keys) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = Object.entries(node).find(([k]) => k === key)?.[1];
  }
  return node;
}

const direct = [
  ...readDependencies('package.json', 'root-dev'),
  ...readDependencies('validation/package.json', 'validation'),
];

const now = Date.now();
const rows: AuditRow[] = [];
for (const dep of direct) {
  const view = npmView(dep.name, dep.version);
  const license = field(view, 'license');
  const licenseText = typeof license === 'string' ? license : 'UNKNOWN';
  const time = npmView(dep.name, dep.version);
  const modified = field(time, 'dist', 'unpackedSize');
  const registryTimes: unknown = JSON.parse(
    execFileSync('npm', ['view', dep.name, 'time', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    }),
  );
  const published = field(registryTimes, dep.version);
  const publishedText = typeof published === 'string' ? published : 'unknown';
  const months =
    typeof published === 'string'
      ? (now - Date.parse(published)) / (1000 * 60 * 60 * 24 * 30.4)
      : -1;
  rows.push({
    name: dep.name,
    version: dep.version,
    scope: dep.scope,
    license: licenseText,
    allowed: isAllowedExpression(licenseText, ALLOWED_LICENSES),
    lastPublish: publishedText.slice(0, 10),
    monthsSincePublish: Number(months.toFixed(1)),
    unpackedKb: typeof modified === 'number' ? Math.round(modified / 1024) : -1,
    deprecated: field(view, 'deprecated') !== undefined,
  });
}

const installed = readInstalledPackages(root);
const byLicense: Record<string, number> = {};
for (const pkg of installed) byLicense[pkg.license] = (byLicense[pkg.license] ?? 0) + 1;

const flags = {
  disallowedLicense: rows
    .filter((r) => !r.allowed)
    .map((r) => `${r.name}@${r.version} (${r.license})`),
  deprecated: rows.filter((r) => r.deprecated).map((r) => `${r.name}@${r.version}`),
  stale: rows
    .filter((r) => r.monthsSincePublish > 18)
    .map((r) => `${r.name}@${r.version} (${String(r.monthsSincePublish)} months)`),
  large: rows
    .filter((r) => r.unpackedKb > 20_000)
    .map((r) => `${r.name}@${r.version} (${String(r.unpackedKb)} KB)`),
};

const report = {
  generated: new Date().toISOString().slice(0, 10),
  directDependencies: rows.length,
  installedPackages: installed.length,
  installedByLicense: byLicense,
  flags,
  rows,
};
saveArtifact('g7-dependency-audit', 'audit.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ ...report, rows: undefined }, null, 2));
for (const r of rows) {
  console.log(
    `${r.scope.padEnd(10)} ${r.name}@${r.version} ${r.license} published ${r.lastPublish} ${String(r.unpackedKb)}KB${r.deprecated ? ' DEPRECATED' : ''}${r.allowed ? '' : ' NOT-ALLOWED'}`,
  );
}
