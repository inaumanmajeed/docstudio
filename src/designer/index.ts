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
