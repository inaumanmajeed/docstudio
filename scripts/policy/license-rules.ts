export const ALLOWED_LICENSES = new Set([
  'MIT',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  'OFL-1.1',
  '0BSD',
  'BlueOak-1.0.0',
  'CC0-1.0',
  'MIT-0',
]);

export function isAllowedExpression(expression: string, allowed: ReadonlySet<string>): boolean {
  const cleaned = expression.replaceAll('(', ' ').replaceAll(')', ' ').trim();
  if (cleaned.length === 0) return false;
  return cleaned.split(/\s+AND\s+/i).every((andPart) =>
    andPart
      .split(/\s+OR\s+/i)
      .map((s) => s.trim())
      .some((id) => allowed.has(id)),
  );
}

export interface LicenseException {
  readonly name: string;
  readonly license: string;
  readonly reason: string;
}

export interface InstalledPackage {
  readonly name: string;
  readonly version: string;
  readonly license: string;
}

function matchesException(exception: LicenseException, pkg: InstalledPackage): boolean {
  if (exception.license !== pkg.license) return false;
  if (exception.name.endsWith('*')) return pkg.name.startsWith(exception.name.slice(0, -1));
  return exception.name === pkg.name;
}

export function evaluateLicenses(
  packages: readonly InstalledPackage[],
  exceptions: readonly LicenseException[],
): string[] {
  const problems: string[] = [];
  for (const pkg of packages) {
    if (isAllowedExpression(pkg.license, ALLOWED_LICENSES)) continue;
    const exception = exceptions.find((e) => matchesException(e, pkg));
    if (exception) continue;
    problems.push(`${pkg.name}@${pkg.version}: license "${pkg.license}" is not allowed`);
  }
  return problems;
}
