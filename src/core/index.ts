export const CORE_MODULE_ID = 'ds:core' as const;

export type { JsonObject, JsonPrimitive, JsonValue } from './json.js';
export { isJsonValue, isPlainObject } from './json.js';

export type { Diagnostic, DiagnosticCode, DiagnosticCollector, Severity } from './diagnostics.js';
export { createCollector, createDiagnostic, DIAGNOSTIC_CODES } from './diagnostics.js';

export type { LimitName, Limits, NormalizedLimits } from './limits.js';
export { DEFAULT_LIMITS, LIMIT_CEILINGS, LIMIT_NAMES, normalizeLimits } from './limits.js';

export {
  appendPointer,
  escapePointerSegment,
  parsePointer,
  unescapePointerSegment,
} from './pointer.js';

export type { CanonicalResult, ChunkSink } from './canonical.js';
export { canonicalize, canonicalizeTo } from './canonical.js';

export { Sha256, sha256Hex } from './sha256.js';

export type { HashResult } from './hash.js';
export { HASH_PREFIX, hashTemplate, hashValue } from './hash.js';

export type {
  Alignment,
  BarcodeNode,
  Border,
  BorderSide,
  BreakSettings,
  CallExpr,
  Color,
  ColumnWidth,
  ComponentNode,
  CounterStyle,
  DividerNode,
  Expr,
  FieldListItem,
  FieldListNode,
  FixedNode,
  Frame,
  GridNode,
  ImageNode,
  ImportRef,
  NodeBase,
  NodeType,
  PageConditionalRegion,
  PageConfig,
  PageFurniture,
  PageNumberNode,
  PageRegion,
  PageSize,
  PathExpr,
  QrNode,
  RegionShow,
  RegionSlot,
  RepeaterNode,
  RowNode,
  SectionConfig,
  SectionNode,
  ShapeNode,
  SizeSpec,
  Spacing,
  StackNode,
  Style,
  StyleWhen,
  TableColumn,
  TableEmptyState,
  TableBodyRow,
  TableCell,
  TableFooterCell,
  TableFooterRow,
  TableNode,
  TableRules,
  Template,
  TemplateConfig,
  TemplateNode,
  TextNode,
  TokenRef,
  TrackSpec,
} from './template/types.js';
export { NODE_TYPES, TEMPLATE_SCHEMA, TEMPLATE_SCHEMA_VERSION } from './template/schema.js';

export type {
  SchemaCheck,
  SchemaIssue,
  SchemaValidator,
  SchemaValidatorFactory,
} from './validation/port.js';
export { createCfworkerValidator } from './validation/cfworker.js';
export type { StructureOptions, StructureResult } from './validation/structure.js';
export {
  isValidTemplate,
  validateAgainst,
  validateTemplateStructure,
} from './validation/structure.js';

export type { CallNode, CompiledNode, Expression, LiteralNode, PathNode } from './expr/compiled.js';
export type { FunctionName } from './expr/functions.js';
export { EXPRESSION_FUNCTIONS, isFunctionName } from './expr/functions.js';
export type { ParseOptions, ParseResult } from './expr/parse.js';
export { parseExpression } from './expr/parse.js';
export type {
  EvaluationResult,
  Evaluator,
  EvaluatorOptions,
  Formatter,
  FormatterRegistry,
  Scope,
  Value,
} from './expr/evaluate.js';
export { createEvaluator, evaluateExpression, rootScope } from './expr/evaluate.js';

export type {
  ApplicationConfig,
  ApplicationTheme,
  ConfigScope,
  EffectiveConfig,
  EffectivePage,
  NamedStyle,
  ResolvedBorder,
  ResolvedBorderSide,
  ResolvedStyle,
  SpacingBox,
  TokenMap,
} from './config/types.js';
export type { EngineDefaults } from './config/defaults.js';
export { ENGINE_DEFAULTS } from './config/defaults.js';
export type { CompiledLocks, LockSet } from './config/locks.js';
export { compileLocks, EMPTY_LOCKS, LOCK_PATTERN } from './config/locks.js';
export type { PageDimensions } from './config/page.js';
export { resolvePageDimensions } from './config/page.js';
export type { ConfigLayers, ConfigResolution, SectionEntry } from './config/cascade.js';
export { enterSection, resolveConfig } from './config/cascade.js';
export type {
  ConditionEvaluator,
  StyledNode,
  StyleContext,
  StyleResolution,
  StyleResolver,
} from './config/styles.js';
export {
  createStyleResolver,
  mergeResolved,
  normalizeSpacing,
  resolveColorValue,
  resolveStyleLayer,
} from './config/styles.js';
export {
  APPLICATION_CONFIG_SCHEMA,
  isApplicationConfig,
  validateApplicationConfig,
} from './config/application.js';

export type {
  BinderReport,
  BindingOutcome,
  BindingState,
  CollectionResult,
  MissingPolicy,
  TextResult,
  TraceEntry,
  ValueType,
} from './binding/types.js';
export type { Binder, BinderOptions } from './binding/binder.js';
export { createBinder, DEFAULT_PLACEHOLDER } from './binding/binder.js';
export type { ItemCursor } from './binding/scopes.js';
export { createItemCursor, enterItem, enterProps } from './binding/scopes.js';
export { checkJsonData } from './binding/data.js';
export { isTruthy } from './expr/evaluate.js';

export type {
  ComponentCategory,
  ComponentDefinition,
  Registry,
  ResolveFacet,
} from './registry/types.js';
export type { Registration } from './registry/registry.js';
export { createRegistry, registerComponent } from './registry/registry.js';
export { BUILTIN_TYPES, builtinDefinitions, createDefaultRegistry } from './registry/builtins.js';
export type { FormatterMap, FormatterOptions } from './registry/formatters.js';
export { createFormatterRegistry, registerFormatter } from './registry/formatters.js';

export type { SemanticOptions } from './validation/semantic.js';
export { validateTemplateSemantics } from './validation/semantic.js';
export type { TemplateValidation, ValidateTemplateOptions } from './validation/template.js';
export { validateTemplate } from './validation/template.js';

export { cloneJson } from './clone.js';
export type { SchemaVersion } from './migration/version.js';
export { compareVersions, formatVersion, parseVersion } from './migration/version.js';
export type { Migration, MigrationRegistry } from './migration/registry.js';
export { createMigrationRegistry } from './migration/registry.js';
export type { AppliedMigration, MigrateOptions, MigrationResult } from './migration/migrate.js';
export { migrate } from './migration/migrate.js';

export type {
  ComponentLock,
  ComponentRecord,
  ComponentRef,
  ComponentStore,
  ExpandedComponentScope,
  ExpandedContainer,
  ExpandedLeaf,
  ExpandedNode,
  ExpandedRegion,
  ExpandedRepeater,
  ExpandedSlotContent,
  ExpandedTemplate,
  ExpansionResult,
} from './composite/types.js';
export { parseComponentRef } from './composite/refs.js';
export { extractDependencies } from './composite/dependencies.js';
export type { ExpandOptions } from './composite/expand.js';
export { expandComponents } from './composite/expand.js';

export type {
  Rdt,
  RdtBarcode,
  RdtBase,
  RdtCell,
  RdtColumn,
  RdtContainerBase,
  RdtDivider,
  RdtFieldList,
  RdtFieldListItem,
  RdtFixed,
  RdtFooterCell,
  RdtFooterRow,
  RdtGrid,
  RdtImage,
  RdtNode,
  RdtPage,
  RdtPageNumber,
  RdtPageRegion,
  RdtQr,
  RdtRegion,
  RdtRow,
  RdtRun,
  RdtSection,
  RdtShape,
  RdtStack,
  RdtTable,
  RdtTableRow,
  RdtTableRules,
  RdtText,
} from './rdt/types.js';
export { RDT_VERSION } from './rdt/types.js';
export type { CompileOptions, CompileResult } from './compile/compile.js';
export { compile } from './compile/compile.js';

export type { CompileMeta, CompileStats, CompileTrace } from './compile/meta.js';

export type { DataSchema } from './schema-assist/schema.js';
export { resolveSegments, closestName } from './schema-assist/schema.js';
export type { InferOptions } from './schema-assist/infer.js';
export { inferDataSchema, mergeSchemas } from './schema-assist/infer.js';
export type { BindingPath, ListPathsOptions } from './schema-assist/paths.js';
export { listBindingPaths, resolveSchemaPath } from './schema-assist/paths.js';
export type { CheckBindingsOptions } from './schema-assist/bindings.js';
export { checkBindings } from './schema-assist/bindings.js';
export { isRdt } from './rdt/guard.js';
export type {
  KindMargins,
  MinimalPage,
  PageKind,
  ResolvedPageRegions,
  ResolvedSlotRegion,
} from './rdt/regions.js';
export {
  marginsByKind,
  marginsForKind,
  matchesRegionShow,
  PAGE_KINDS,
  resolveRegionsForPage,
  tooTallKinds,
} from './rdt/regions.js';
