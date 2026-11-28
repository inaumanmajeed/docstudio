import { describe, expect, it } from 'vitest';
import { evaluateRelease } from './readiness.js';

const MANIFEST = {
  name: 'docstudio',
  version: '0.1.0',
  license: 'MIT',
  type: 'module',
  sideEffects: false,
  exports: {
    '.': {},
    './core': {},
    './render': {},
    './designer': {},
    './pdf': {},
    './server': {},
    './package.json': './package.json',
  },
};
const FILES = ['dist/index.js', 'dist/index.d.ts', 'package.json', 'README.md', 'LICENSE'];

describe('release readiness', () => {
  it('passes a clean release with no blockers', () => {
    const report = evaluateRelease({ manifest: MANIFEST, files: FILES });
    expect(report.checks.filter((entry) => !entry.ok)).toEqual([]);
    expect(report.blockers).toEqual([]);
  });

  it('lists the open decisions as blockers for the current manifest state', () => {
    const report = evaluateRelease({
      manifest: { ...MANIFEST, private: true, version: '0.0.0', license: 'UNLICENSED' },
      files: ['dist/index.js', 'package.json', 'README.md'],
    });
    expect(report.blockers.map((entry) => entry.name)).toEqual([
      'the manifest is private',
      'the version is the placeholder 0.0.0',
      'the license is not chosen',
      'no license file is present',
    ]);
    expect(report.checks.every((entry) => entry.ok)).toBe(true);
  });

  it('fails content checks for sources, tests, install scripts, dependencies and exports', () => {
    const report = evaluateRelease({
      manifest: {
        ...MANIFEST,
        scripts: { postinstall: 'x' },
        dependencies: { left: '1.0.0' },
        exports: { '.': {}, './extra': {} },
      },
      files: [...FILES, 'src/core/a.ts', 'dist/a.test.js', 'docs/a.md'],
    });
    const failed = report.checks.filter((entry) => !entry.ok).map((entry) => entry.name);
    expect(failed).toEqual([
      'tarball holds only dist, package.json, README and a license',
      'tarball has no sources, tests or fixtures',
      'manifest has no install scripts',
      'manifest has only approved runtime dependencies',
      'exports are exactly the documented entry points',
    ]);
  });

  it('rejects an invalid version', () => {
    const report = evaluateRelease({ manifest: { ...MANIFEST, version: '1.0' }, files: FILES });
    expect(report.blockers.map((entry) => entry.name)).toEqual(['the version is not valid semver']);
  });
});
