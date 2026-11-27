import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readInstalledPackages } from './installed-packages.js';
import { evaluateLicenses, type LicenseException } from './license-rules.js';
import { repoRoot } from './lib.js';

const root = repoRoot();
const raw: unknown = JSON.parse(
  readFileSync(join(root, 'scripts/policy/license-exceptions.json'), 'utf8'),
);
const exceptions: LicenseException[] = Array.isArray(raw)
  ? raw.filter(
      (e: unknown): e is LicenseException =>
        typeof e === 'object' &&
        e !== null &&
        'name' in e &&
        'license' in e &&
        'reason' in e &&
        typeof e.name === 'string' &&
        typeof e.license === 'string' &&
        typeof e.reason === 'string',
    )
  : [];

const packages = readInstalledPackages(root);
if (packages.length === 0) {
  console.error('license check: no installed packages found, run pnpm install first');
  process.exit(1);
}
const problems = evaluateLicenses(packages, exceptions);
const byLicense = new Map<string, number>();
for (const p of packages) byLicense.set(p.license, (byLicense.get(p.license) ?? 0) + 1);
console.log(`license check: ${String(packages.length)} packages`);
for (const [license, count] of [...byLicense].sort()) console.log(`  ${license}: ${String(count)}`);
if (problems.length > 0) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('license check: OK');
