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
