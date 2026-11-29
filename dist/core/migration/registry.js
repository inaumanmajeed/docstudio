import { createDiagnostic } from '../diagnostics.js';
import { compareVersions, parseVersion } from './version.js';
export function createMigrationRegistry(initial = []) {
    const byFrom = new Map();
    const registry = {
        register(migration) {
            const from = parseVersion(migration.from);
            const to = parseVersion(migration.to);
            if (from === undefined || to === undefined || compareVersions(from, to) >= 0) {
                return createDiagnostic('INVALID_REGISTRATION', 'error', `migration ${migration.from} to ${migration.to} must go from a version to a higher one`, '');
            }
            if (byFrom.has(migration.from)) {
                return createDiagnostic('DUPLICATE_REGISTRATION', 'error', `a migration from ${migration.from} is already registered`, '');
            }
            byFrom.set(migration.from, Object.freeze({ ...migration }));
            return undefined;
        },
        from: (version) => byFrom.get(version),
        list: () => [...byFrom.values()],
    };
    for (const migration of initial)
        registry.register(migration);
    return registry;
}
