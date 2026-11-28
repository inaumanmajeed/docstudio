import { ALLOWED_RUNTIME_DEPENDENCIES } from '../policy/packaging-rules.js';

export interface ReleaseCheck {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

export interface ReleaseBlocker {
  readonly name: string;
  readonly detail: string;
}

export interface ReleaseReport {
  readonly checks: readonly ReleaseCheck[];
  readonly blockers: readonly ReleaseBlocker[];
}

export interface ReleaseInput {
  readonly manifest: unknown;
  readonly files: readonly string[];
}

const LICENSE_FILE = /^LICENSE(\.(md|txt))?$/i;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;
const INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall', 'prepare'];
const PERMISSIVE = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC'];
const EXPECTED_EXPORTS = [
  '.',
  './core',
  './render',
  './designer',
  './pdf',
  './server',
  './package.json',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function keysOf(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

export function evaluateRelease(input: ReleaseInput): ReleaseReport {
  const manifest = isRecord(input.manifest) ? input.manifest : {};
  const files = input.files;
  const checks: ReleaseCheck[] = [];
  const blockers: ReleaseBlocker[] = [];
  const check = (name: string, ok: boolean, detail = ''): void => {
    checks.push({ name, ok, detail });
  };
  const blocker = (name: string, detail: string): void => {
    blockers.push({ name, detail });
  };

  const stray = files.filter(
    (path) =>
      !(
        path.startsWith('dist/') ||
        path === 'package.json' ||
        path === 'README.md' ||
        LICENSE_FILE.test(path)
      ),
  );
  check(
    'tarball holds only dist, package.json, README and a license',
    stray.length === 0,
    stray.join(', '),
  );
  const sources = files.filter(
    (path) =>
      /\.(test|bench|fixture)\./.test(path) ||
      path.startsWith('src/') ||
      (/\.tsx?$/.test(path) && !path.endsWith('.d.ts')),
  );
  check('tarball has no sources, tests or fixtures', sources.length === 0, sources.join(', '));
  const scripts = keysOf(manifest['scripts']);
  const installing = INSTALL_SCRIPTS.filter((name) => scripts.includes(name));
  check('manifest has no install scripts', installing.length === 0, installing.join(', '));
  const dependencies = keysOf(manifest['dependencies']);
  const unapproved = dependencies.filter((name) => !ALLOWED_RUNTIME_DEPENDENCIES.includes(name));
  check(
    'manifest has only approved runtime dependencies',
    unapproved.length === 0,
    unapproved.join(', '),
  );
  check('manifest name is docstudio', manifest['name'] === 'docstudio', String(manifest['name']));
  const exportsMap = keysOf(manifest['exports']);
  check(
    'exports are exactly the documented entry points',
    EXPECTED_EXPORTS.length === exportsMap.length &&
      EXPECTED_EXPORTS.every((entry) => exportsMap.includes(entry)),
    exportsMap.join(', '),
  );
  check('manifest is ESM only', manifest['type'] === 'module');
  check('package has no side effects', manifest['sideEffects'] === false);

  if (manifest['private'] === true) {
    blocker(
      'the manifest is private',
      'remove the private flag in the release branch after authorization',
    );
  }
  const version = manifest['version'];
  if (typeof version !== 'string' || !SEMVER.test(version)) {
    blocker('the version is not valid semver', String(version));
  } else if (version === '0.0.0') {
    blocker('the version is the placeholder 0.0.0', 'choose the first release version');
  }
  const license = manifest['license'];
  if (typeof license !== 'string' || !PERMISSIVE.includes(license)) {
    blocker('the license is not chosen', `declared: ${String(license)}`);
  }
  if (!files.some((path) => LICENSE_FILE.test(path))) {
    blocker('no license file is present', 'add a LICENSE file for the chosen license');
  }
  return { checks, blockers };
}
