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
export { HASH_PREFIX, hashValue } from './hash.js';

export type {
  Alignment,
  BarcodeNode,
  Border,
  BreakSettings,
  CallExpr,
  Color,
  ColumnWidth,
  ComponentNode,
  DividerNode,
  Expr,
  FixedNode,
  Frame,
  GridNode,
  ImageNode,
  ImportRef,
  NodeBase,
  NodeType,
  PageConfig,
  PageFurniture,
  PageNumberNode,
  PageRegion,
  PageSize,
  PathExpr,
  QrNode,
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
  TableFooterCell,
  TableFooterRow,
  TableNode,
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
export { validateTemplateStructure } from './validation/structure.js';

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
