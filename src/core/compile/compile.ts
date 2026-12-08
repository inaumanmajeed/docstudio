import { checkJsonData } from '../binding/data.js';
import { createBinder } from '../binding/binder.js';
import { resolveConfig } from '../config/cascade.js';
import { isApplicationConfig, validateApplicationConfig } from '../config/application.js';
import { resolvePageDimensions } from '../config/page.js';
import { inheritedStyleOf } from '../config/styles.js';
import type { ApplicationConfig } from '../config/types.js';
import { expandComponents } from '../composite/expand.js';
import type { ComponentStore } from '../composite/types.js';
import { createCollector, createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { hashValue } from '../hash.js';
import { rootScope, type FormatterRegistry } from '../expr/evaluate.js';
import { isJsonValue } from '../json.js';
import { DEFAULT_LIMITS, LIMIT_CEILINGS, type Limits } from '../limits.js';
import { migrate } from '../migration/migrate.js';
import type { MigrationRegistry } from '../migration/registry.js';
import {
  RDT_VERSION,
  type Rdt,
  type RdtNode,
  type RdtPage,
  type RdtPageRegion,
  type RdtRegion,
  type RdtWatermark,
} from '../rdt/types.js';
import { createDefaultRegistry } from '../registry/builtins.js';
import { createFormatterRegistry } from '../registry/formatters.js';
import type { Registry } from '../registry/types.js';
import type { DataSchema } from '../schema-assist/schema.js';
import { validateTemplate } from '../validation/template.js';
import { renderNodes } from './build.js';
import type { Ctx } from './context.js';
import { createEnv } from './env.js';
import { countSeverities, statsOf, type CompileMeta, type CompileTrace } from './meta.js';
import { textRuns } from './text-runs.js';

const NEVER_CONDITION = (): boolean => false;

export interface CompileOptions {
  readonly template: unknown;
  readonly data: unknown;
  readonly config?: unknown;
  readonly components?: ComponentStore;
  readonly registry?: Registry;
  readonly formatters?: FormatterRegistry;
  readonly migrations?: MigrationRegistry;
  readonly limits?: Limits;
  readonly dataSchema?: DataSchema;
  readonly trace?: boolean;
  readonly hash?: { readonly tree?: boolean; readonly data?: boolean };
}

export interface CompileResult {
  readonly ok: boolean;
  readonly tree: Rdt | undefined;
  readonly diagnostics: readonly Diagnostic[];
  readonly meta: CompileMeta | undefined;
  readonly trace: CompileTrace | undefined;
}

const NO_COMPONENTS: ComponentStore = { get: () => undefined };

function failure(diagnostics: readonly Diagnostic[]): CompileResult {
  return { ok: false, tree: undefined, diagnostics, meta: undefined, trace: undefined };
}

export function compile(options: CompileOptions): CompileResult {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const registry = options.registry ?? createDefaultRegistry();
  const collector = createCollector(limits.maxDiagnostics);
  const stop = (): CompileResult => failure(collector.list());
  const addAll = (diagnostics: readonly Diagnostic[]): void => {
    for (const diagnostic of diagnostics) collector.add(diagnostic);
  };

  const migrated = migrate(options.template, {
    limits,
    ...(options.migrations === undefined ? {} : { registry: options.migrations }),
  });
  addAll(migrated.diagnostics);
  if (migrated.template === undefined) return stop();

  const validation = validateTemplate(migrated.template, {
    limits,
    registry,
    ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
    ...(options.dataSchema === undefined ? {} : { dataSchema: options.dataSchema }),
  });
  addAll(validation.diagnostics);
  const template = validation.template;
  if (template === undefined) return stop();

  const dataProblems = checkJsonData(options.data, limits);
  addAll(dataProblems);
  const data = options.data;
  if (dataProblems.length > 0 || !isJsonValue(data)) return stop();

  let application: ApplicationConfig | undefined;
  if (options.config !== undefined) {
    const checked = validateApplicationConfig(options.config, { limits });
    addAll(checked.diagnostics);
    if (!checked.valid || !isApplicationConfig(options.config, { limits })) return stop();
    application = options.config;
  }

  const resolution = resolveConfig(
    {
      application,
      template: { config: template.config, styles: template.styles },
    },
    limits,
  );
  addAll(resolution.diagnostics);

  const expansion = expandComponents(template, {
    store: options.components ?? NO_COMPONENTS,
    limits,
    registry,
    ...(options.migrations === undefined ? {} : { migrations: options.migrations }),
    ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
  });
  addAll(expansion.diagnostics);

  const formatters =
    options.formatters ?? createFormatterRegistry({ locale: resolution.config.locale });
  const binder = createBinder({
    policy: resolution.config.missingData,
    limits,
    formatters,
    trace: options.trace === true,
  });
  const env = createEnv(binder, limits, collector);
  const root: Ctx = {
    scope: rootScope(data),
    config: resolution.scope,
    resolver: env.resolverFor(resolution.scope),
    frame: undefined,
    suffix: '',
    inherited: undefined,
  };

  const region = (
    source:
      { readonly height: number; readonly children: Parameters<typeof renderNodes>[1] } | undefined,
  ): RdtRegion | undefined => {
    if (source === undefined) return undefined;
    const children: RdtNode[] = [];
    renderNodes(env, source.children, root, children);
    return { height: source.height, children };
  };
  const header = region(expansion.expanded.header);
  const footer = region(expansion.expanded.footer);
  const conditionalRegions: RdtPageRegion[] = expansion.expanded.regions.map((source) => {
    const children: RdtNode[] = [];
    renderNodes(env, source.children, root, children);
    return {
      id: source.id,
      slot: source.slot,
      show: source.show,
      height: source.height,
      gap: source.gap,
      children,
    };
  });
  const body: RdtNode[] = [];
  renderNodes(env, expansion.expanded.body, root, body);

  const sourceWatermark = template.page?.watermark;
  const watermark: RdtWatermark | undefined =
    sourceWatermark === undefined
      ? undefined
      : (() => {
          const resolvedStyle =
            sourceWatermark.style === undefined
              ? undefined
              : root.resolver.resolve(
                  { style: sourceWatermark.style },
                  '/page/watermark/style',
                  NEVER_CONDITION,
                  undefined,
                );
          if (resolvedStyle !== undefined) env.forward(resolvedStyle.diagnostics);
          const inherited = inheritedStyleOf(resolvedStyle?.style ?? {});
          return {
            runs: textRuns(env, sourceWatermark.text, '/page/watermark/text', root, inherited),
            opacity: sourceWatermark.opacity ?? 0.12,
            rotate: sourceWatermark.rotate ?? -30,
            ...(resolvedStyle === undefined ? {} : { style: resolvedStyle.style }),
          };
        })();
  addAll(binder.report().diagnostics);

  const config = resolution.config;
  const dimensions = resolvePageDimensions(config.page);
  const page: RdtPage = {
    width: dimensions.width,
    height: dimensions.height,
    orientation: config.page.orientation,
    margins: config.page.margins,
    direction: config.page.direction,
    mode: config.page.mode,
    locale: config.locale,
    ...(config.page.background === undefined ? {} : { background: config.page.background }),
  };
  const tree: Rdt = {
    rdtVersion: RDT_VERSION,
    page,
    ...(header === undefined ? {} : { header }),
    ...(footer === undefined ? {} : { footer }),
    ...(conditionalRegions.length === 0 ? {} : { regions: conditionalRegions }),
    ...(watermark === undefined ? {} : { watermark }),
    body,
  };
  const hashOf = (value: unknown, bound: Limits, what: string): string | undefined => {
    const hashed = hashValue(value, bound);
    if (hashed.ok) return hashed.hash;
    collector.add(
      createDiagnostic('LIMIT_EXCEEDED', 'warning', `the ${what} hash could not be computed`, ''),
    );
    return undefined;
  };
  const templateHash = hashOf(migrated.template, limits, 'template');
  const treeHash = options.hash?.tree === false ? undefined : hashOf(tree, LIMIT_CEILINGS, 'tree');
  const dataHash = options.hash?.data === true ? hashOf(data, limits, 'data') : undefined;
  const diagnostics = collector.list();
  const meta: CompileMeta = {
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
  const trace: CompileTrace | undefined =
    options.trace === true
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
