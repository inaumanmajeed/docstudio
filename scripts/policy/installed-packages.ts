import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { InstalledPackage } from './license-rules.js';

interface ManifestShape {
  readonly name?: unknown;
  readonly version?: unknown;
  readonly license?: unknown;
  readonly licenses?: unknown;
}

function licenseOf(manifest: ManifestShape): string {
  if (typeof manifest.license === 'string') return manifest.license;
  if (Array.isArray(manifest.licenses)) {
    const ids = manifest.licenses
      .map((l: unknown) =>
        typeof l === 'object' && l !== null && 'type' in l && typeof l.type === 'string'
          ? l.type
          : '',
      )
      .filter((s) => s.length > 0);
    if (ids.length > 0) return ids.join(' OR ');
  }
  return 'UNKNOWN';
}

export function readInstalledPackages(root: string): InstalledPackage[] {
  const store = join(root, 'node_modules', '.pnpm');
  if (!existsSync(store)) return [];
  const result: InstalledPackage[] = [];
  for (const entry of readdirSync(store)) {
    if (entry === 'node_modules' || entry.startsWith('.') || entry.startsWith('lock')) continue;
    const base = entry.replace(/\(.*$/, '');
    const at = base.lastIndexOf('@');
    if (at <= 0) continue;
    const name = base.slice(0, at).replace('+', '/');
    const manifestPath = join(store, entry, 'node_modules', name, 'package.json');
    if (!existsSync(manifestPath)) continue;
    const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) continue;
    const manifest: ManifestShape = parsed;
    result.push({
      name,
      version: typeof manifest.version === 'string' ? manifest.version : base.slice(at + 1),
      license: licenseOf(manifest),
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}
