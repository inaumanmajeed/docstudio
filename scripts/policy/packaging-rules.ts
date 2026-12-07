export const PACKAGE_NAME = 'docstudio';

export const FORBIDDEN_SCOPES: readonly string[] = [
  '@docstudio/',
  ['@document', 'studio/'].join('-'),
];

export const REQUIRED_EXPORTS = [
  '.',
  './core',
  './render',
  './designer',
  './pdf',
  './server',
  './package.json',
] as const;

export const ALLOWED_RUNTIME_DEPENDENCIES: readonly string[] = ['@cfworker/json-schema'];

export const OPTIONAL_PEERS = [
  'react',
  'react-dom',
  'playwright',
  '@dnd-kit/core',
  '@cantoo/pdf-lib',
] as const;

const CONSUMER_INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function checkRootManifest(manifest: unknown): string[] {
  const problems: string[] = [];
  if (!isRecord(manifest)) return ['root package.json is not an object'];
  if (manifest['name'] !== PACKAGE_NAME) problems.push(`name must be "${PACKAGE_NAME}"`);
  if (manifest['type'] !== 'module') problems.push('type must be "module"');
  if (manifest['sideEffects'] !== false) problems.push('sideEffects must be false');
  if (JSON.stringify(manifest['files']) !== JSON.stringify(['dist', 'README.md'])) {
    problems.push('files must be exactly ["dist", "README.md"]');
  }

  const exportsField = manifest['exports'];
  if (!isRecord(exportsField)) {
    problems.push('exports map is required');
  } else {
    const keys = Object.keys(exportsField).sort();
    const expected = [...REQUIRED_EXPORTS].sort();
    if (JSON.stringify(keys) !== JSON.stringify(expected)) {
      problems.push(`exports keys must be exactly: ${expected.join(', ')}`);
    }
    for (const [key, value] of Object.entries(exportsField)) {
      if (key === './package.json') continue;
      if (!isRecord(value)) {
        problems.push(`export "${key}" must be a conditions object`);
        continue;
      }
      const targets = Object.values(value).filter((v): v is string => typeof v === 'string');
      if (targets.some((t) => !t.startsWith('./dist/'))) {
        problems.push(`export "${key}" must point into ./dist/`);
      }
      if (typeof value['types'] !== 'string')
        problems.push(`export "${key}" needs a types condition`);
    }
    const server = exportsField['./server'];
    if (isRecord(server)) {
      if (typeof server['node'] !== 'string' || server['default'] !== null) {
        problems.push(
          'export "./server" needs a "node" target and a null "default" so browsers cannot resolve it',
        );
      }
    }
  }

  const dependencies = manifest['dependencies'];
  if (isRecord(dependencies)) {
    for (const name of Object.keys(dependencies)) {
      if (!ALLOWED_RUNTIME_DEPENDENCIES.includes(name)) {
        problems.push(`runtime dependency "${name}" is not on the approved list`);
      }
    }
  }

  const peers = manifest['peerDependenciesMeta'];
  for (const peer of OPTIONAL_PEERS) {
    const meta = isRecord(peers) ? peers[peer] : undefined;
    if (!isRecord(meta) || meta['optional'] !== true) {
      problems.push(`peer "${peer}" must be declared optional in peerDependenciesMeta`);
    }
  }

  const scripts = manifest['scripts'];
  if (isRecord(scripts)) {
    for (const name of CONSUMER_INSTALL_SCRIPTS) {
      if (name in scripts)
        problems.push(`install script "${name}" must not exist (runs on consumers)`);
    }
  }
  if ('bin' in manifest) problems.push('the package must not declare binaries');
  return problems;
}

export function checkWorkspaceMember(path: string, manifest: unknown): string[] {
  if (!isRecord(manifest)) return [`${path}: not an object`];
  const problems: string[] = [];
  if (manifest['private'] !== true) problems.push(`${path}: workspace member must be private`);
  const name = manifest['name'];
  if (typeof name === 'string' && FORBIDDEN_SCOPES.some((scope) => name.startsWith(scope))) {
    problems.push(`${path}: scoped package names are not allowed (single package policy)`);
  }
  return problems;
}
