export const DESIGNER_MODULE_ID = 'ds:designer' as const;

export type { ApplyResult, Patch, PatchOp, PatchResult } from './json-patch.js';
export { applyOp, applyPatch } from './json-patch.js';

export type { ContainerRef, NodeEntry, NodeIndex } from './model.js';
export { buildIndex, containerPointer, isDescendantOrSelf, mapRdtId } from './model.js';

export type { NodeDefaults } from './factory.js';
export { DEFAULT_FRAME, DEFAULT_NODE_FACTORIES } from './factory.js';

export type { Command, Plan, PlanContext, SetTarget } from './commands.js';
export { planCommand } from './commands.js';

export type {
  Editor,
  EditorOptions,
  EditorState,
  ExecuteOptions,
  ExecuteResult,
} from './editor.js';
export { createEditor } from './editor.js';

export type { DesignerProps } from './Designer.js';
export { Designer } from './Designer.js';
export type { Messages } from './messages.js';
export { DEFAULT_MESSAGES } from './messages.js';
export type { Box, DropTarget, Dragged, Geometry, GeoItem, Point } from './geometry.js';
export { insertionIndex, moveCommandIndex, resolveDrop } from './geometry.js';
export type { FrameValue, Guide, Handle, SnapResult, SnapTargets } from './frame-math.js';
export {
  moveFrame,
  nudgeFrame,
  resizeFrame,
  rotateFrame,
  snapMove,
  snapTargetsFor,
} from './frame-math.js';
export type { FieldKind, FieldSpec, ParsedValue } from './schema-fields.js';
export { nodeFields, parseFieldValue, styleFields } from './schema-fields.js';
export type { CanvasInput, CanvasOutput } from './canvas-html.js';
export { buildCanvasHtml } from './canvas-html.js';
export type {
  FormatOption,
  FormatterDescriptor,
  FunctionDescriptor,
  FunctionGroup,
} from './descriptors.js';
export {
  BUILTIN_FORMATTER_DESCRIPTORS,
  FUNCTION_DESCRIPTORS,
  FUNCTION_GROUPS,
  OF_FUNCTIONS,
  arityOf,
  describeFormatter,
  functionsIn,
} from './descriptors.js';
export type { EditResult, ExprAt, ExprKind, ExprStep } from './expression-edit.js';
export {
  addArg,
  defaultCall,
  exprAt,
  isExpr,
  isValidExpression,
  kindOf,
  removeArg,
  replaceAt,
  setFallback,
  setFunction,
  setLiteral,
  setOf,
  setPath,
  unwrapCall,
  wrapInCall,
} from './expression-edit.js';
export type {
  CappedSample,
  DataContext,
  DataContextOptions,
  NodeScope,
  PathChoice,
  SchemaScope,
  SchemaSource,
  ScopeSite,
  Truncation,
} from './data-context.js';
export {
  capSample,
  createDataContext,
  filterChoices,
  pathChoices,
  scopeFor,
  unknownPathIn,
} from './data-context.js';
export type {
  Preview,
  PreviewOptions,
  PreviewPurpose,
  PreviewState,
} from './expression-preview.js';
export { previewExpression, summarize } from './expression-preview.js';
export type { MappedColumn } from './table-map.js';
export { allColumns, columnAtPosition, visibleColumns } from './table-map.js';
export type {
  Bump,
  ComponentLibrary,
  ComponentSummary,
  PublishOutcome,
  PublishRequest,
  PublishedComponent,
  VersionInfo,
} from './library.js';
export {
  COMPONENT_NAME,
  bumpVersion,
  contentHash,
  createMemoryLibrary,
  latestVersion,
  libraryStore,
  sortVersions,
} from './library.js';
export type { PlanResult, PublishInput, PublishPlan } from './publish-plan.js';
export { executePublish, planPublish } from './publish-plan.js';
export type { Catalog, CatalogEntry, Dependent, RewriteResult } from './references.js';
export {
  addImport,
  findDependents,
  referencesOf,
  repin,
  repinAll,
  rewriteReferences,
  uniqueAlias,
} from './references.js';
export type { Impact, ImpactInput, PinStatus } from './upgrade.js';
export { libraryEntries, pinStatuses, previewRepin, upgradeAllToLatest } from './upgrade.js';
export { declaredSlots, importsOf, planInstance, propNames, slotNames } from './component-info.js';
export { COMPONENT_NODE_FACTORIES } from './factory.js';
export type { MigrationOutcome, MigrationStatus } from './migration.js';
export { isPending, prepareTemplate } from './migration.js';
