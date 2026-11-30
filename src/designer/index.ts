export const DESIGNER_MODULE_ID = 'ds:designer' as const;

export type { ApplyResult, Patch, PatchOp, PatchResult } from './json-patch.js';
export { applyOp, applyPatch } from './json-patch.js';

export type { ContainerRef, NodeEntry, NodeIndex } from './model.js';
export { buildIndex } from './model.js';

export type { NodeDefaults } from './factory.js';
export { DEFAULT_NODE_FACTORIES } from './factory.js';

export type { Command, SetTarget } from './commands.js';

export type {
  Editor,
  EditorOptions,
  EditorState,
  ExecuteOptions,
  ExecuteResult,
} from './editor.js';
export { createEditor } from './editor.js';

export type { DesignerProps } from './Designer.js';
export type { ActionHandlers, ActionOption, DesignerActions, DocumentPayload } from './actions.js';
export { Designer } from './Designer.js';
export type { Messages } from './messages.js';
export { DEFAULT_MESSAGES } from './messages.js';

export type { CanvasInput, CanvasOutput } from './canvas-html.js';
export { buildCanvasHtml } from './canvas-html.js';
export type { FormatOption, FormatterDescriptor, FunctionDescriptor } from './descriptors.js';
export {
  BUILTIN_FORMATTER_DESCRIPTORS,
  FUNCTION_DESCRIPTORS,
  describeFormatter,
} from './descriptors.js';
export type { EditResult } from './expression-edit.js';
export {
  addArg,
  defaultCall,
  isValidExpression,
  removeArg,
  replaceAt,
  setFallback,
  setFunction,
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
  SchemaSource,
  Truncation,
} from './data-context.js';
export { capSample, createDataContext, pathChoices, scopeFor } from './data-context.js';
export type {
  Preview,
  PreviewOptions,
  PreviewPurpose,
  PreviewState,
} from './expression-preview.js';
export { previewExpression } from './expression-preview.js';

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
} from './references.js';
export type { Impact, ImpactInput, PinStatus } from './upgrade.js';
export { libraryEntries, pinStatuses, previewRepin, upgradeAllToLatest } from './upgrade.js';
export { declaredSlots, planInstance, propNames, slotNames } from './component-info.js';
export { COMPONENT_NODE_FACTORIES } from './factory.js';
export type { MigrationOutcome, MigrationStatus } from './migration.js';
export { isPending, prepareTemplate } from './migration.js';
