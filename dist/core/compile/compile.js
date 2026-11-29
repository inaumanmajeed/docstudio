import { checkJsonData } from '../binding/data.js';
import { createBinder } from '../binding/binder.js';
import { resolveConfig } from '../config/cascade.js';
import { isApplicationConfig, validateApplicationConfig } from '../config/application.js';
import { resolvePageDimensions } from '../config/page.js';
import { expandComponents } from '../composite/expand.js';
import { createCollector, createDiagnostic } from '../diagnostics.js';
import { hashValue } from '../hash.js';
import { rootScope } from '../expr/evaluate.js';
import { isJsonValue } from '../json.js';
import { DEFAULT_LIMITS, LIMIT_CEILINGS } from '../limits.js';
import { migrate } from '../migration/migrate.js';
import { RDT_VERSION } from '../rdt/types.js';
import { createDefaultRegistry } from '../registry/builtins.js';
import { createFormatterRegistry } from '../registry/formatters.js';
import { validateTemplate } from '../validation/template.js';
import { renderNodes } from './build.js';
import { createEnv } from './env.js';
import { countSeverities, statsOf } from './meta.js';
const NO_COMPONENTS = { get: () => undefined };
function failure(diagnostics) {
    return { ok: false, tree: undefined, diagnostics, meta: undefined, trace: undefined };
}
export function compile(options) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const registry = options.registry ?? createDefaultRegistry();
    const collector = createCollector(limits.maxDiagnostics);
    const stop = () => failure(collector.list());
    const addAll = (diagnostics) => {
        for (const diagnostic of diagnostics)
            collector.add(diagnostic);
    };
    const migrated = migrate(options.template, {
        limits,
        ...(options.migrations === undefined ? {} : { registry: options.migrations }),
    });
    addAll(migrated.diagnostics);
    if (migrated.template === undefined)
        return stop();
    const validation = validateTemplate(migrated.template, {
        limits,
        registry,
        ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
        ...(options.dataSchema === undefined ? {} : { dataSchema: options.dataSchema }),
    });
    addAll(validation.diagnostics);
    const template = validation.template;
    if (template === undefined)
        return stop();
    const dataProblems = checkJsonData(options.data, limits);
    addAll(dataProblems);
    const data = options.data;
    if (dataProblems.length > 0 || !isJsonValue(data))
        return stop();
    let application;
    if (options.config !== undefined) {
        const checked = validateApplicationConfig(options.config, { limits });
        addAll(checked.diagnostics);
        if (!checked.valid || !isApplicationConfig(options.config, { limits }))
            return stop();
        application = options.config;
    }
    const resolution = resolveConfig({
        application,
        template: { config: template.config, styles: template.styles },
    }, limits);
    addAll(resolution.diagnostics);
    const expansion = expandComponents(template, {
        store: options.components ?? NO_COMPONENTS,
        limits,
        registry,
        ...(options.migrations === undefined ? {} : { migrations: options.migrations }),
        ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
    });
    addAll(expansion.diagnostics);
    const formatters = options.formatters ?? createFormatterRegistry({ locale: resolution.config.locale });
    const binder = createBinder({
        policy: resolution.config.missingData,
        limits,
        formatters,
        trace: options.trace === true,
    });
    const env = createEnv(binder, limits, collector);
    const root = {
        scope: rootScope(data),
        config: resolution.scope,
        resolver: env.resolverFor(resolution.scope),
        frame: undefined,
        suffix: '',
    };
    const region = (source) => {
        if (source === undefined)
            return undefined;
        const children = [];
        renderNodes(env, source.children, root, children);
        return { height: source.height, children };
    };
    const header = region(expansion.expanded.header);
    const footer = region(expansion.expanded.footer);
    const body = [];
    renderNodes(env, expansion.expanded.body, root, body);
    addAll(binder.report().diagnostics);
    const config = resolution.config;
    const dimensions = resolvePageDimensions(config.page);
    const page = {
        width: dimensions.width,
        height: dimensions.height,
        orientation: config.page.orientation,
        margins: config.page.margins,
        direction: config.page.direction,
        mode: config.page.mode,
        locale: config.locale,
        ...(config.page.background === undefined ? {} : { background: config.page.background }),
    };
    const tree = {
        rdtVersion: RDT_VERSION,
        page,
        ...(header === undefined ? {} : { header }),
        ...(footer === undefined ? {} : { footer }),
        body,
    };
    const hashOf = (value, bound, what) => {
        const hashed = hashValue(value, bound);
        if (hashed.ok)
            return hashed.hash;
        collector.add(createDiagnostic('LIMIT_EXCEEDED', 'warning', `the ${what} hash could not be computed`, ''));
        return undefined;
    };
    const templateHash = hashOf(migrated.template, limits, 'template');
    const treeHash = options.hash?.tree === false ? undefined : hashOf(tree, LIMIT_CEILINGS, 'tree');
    const dataHash = options.hash?.data === true ? hashOf(data, limits, 'data') : undefined;
    const diagnostics = collector.list();
    const meta = {
        rdtVersion: RDT_VERSION,
        schemaVersion: template.schemaVersion,
        migrations: migrated.applied,
        templateHash,
        configHash: resolution.hash,
        dataHash,
        treeHash,
        components: expansion.locks,
        stats: statsOf(tree),
        ...countSeverities(diagnostics),
    };
    const report = binder.report();
    const trace = options.trace === true
        ? { entries: report.trace, truncated: report.traceTruncated }
        : undefined;
    return {
        ok: meta.errors === 0,
        tree,
        diagnostics,
        meta,
        trace,
    };
}
