export interface ExpressionMessages {
  readonly kind: string;
  readonly literal: string;
  readonly path: string;
  readonly call: string;
  readonly literalText: string;
  readonly literalNumber: string;
  readonly literalBoolean: string;
  readonly literalEmpty: string;
  readonly yes: string;
  readonly no: string;
  readonly literalType: string;
  readonly function: string;
  readonly argument: string;
  readonly addArgument: string;
  readonly removeArgument: string;
  readonly fallback: string;
  readonly fallbackValue: string;
  readonly formatAs: string;
  readonly formatter: string;
  readonly removeFormat: string;
  readonly noDescriptor: string;
  readonly perItem: string;
  readonly unwrap: string;
  readonly wrap: string;
  readonly editJson: string;
  readonly hideJson: string;
  readonly applyJson: string;
  readonly preview: string;
  readonly previewValue: string;
  readonly previewType: string;
  readonly previewBinding: string;
  readonly unknownPath: string;
  readonly invalidNumber: string;
  readonly invalidJson: string;
  readonly groups: Readonly<Record<string, string>>;
}

export interface TableMessages {
  readonly columns: string;
  readonly column: string;
  readonly selectColumn: string;
  readonly header: string;
  readonly cell: string;
  readonly addCellContent: string;
  readonly width: string;
  readonly widthMode: string;
  readonly widthValue: string;
  readonly align: string;
  readonly alignNone: string;
  readonly visible: string;
  readonly addVisible: string;
  readonly removeVisible: string;
  readonly duplicate: string;
  readonly remove: string;
  readonly addColumn: string;
  readonly footer: string;
  readonly footerRow: string;
  readonly addFooterRow: string;
  readonly removeFooterRow: string;
  readonly footerCell: string;
  readonly addFooterCell: string;
  readonly removeFooterCell: string;
  readonly cellText: string;
  readonly cellCalculation: string;
  readonly span: string;
  readonly aggregate: string;
  readonly ofColumn: string;
  readonly applyAggregate: string;
  readonly options: string;
  readonly repeatHeader: string;
  readonly zebra: string;
  readonly rowBreak: string;
  readonly emptyStateMode: string;
  readonly emptyStateText: string;
  readonly moveUp: string;
  readonly moveDown: string;
  readonly style: string;
  readonly quickSetup: string;
  readonly templates: string;
  readonly templateApply: string;
  readonly rowCount: string;
  readonly columnCount: string;
  readonly applySize: string;
  readonly headerRow: string;
  readonly bodyRows: string;
  readonly bodyRow: string;
  readonly addBodyRow: string;
  readonly insertBodyRow: string;
  readonly removeBodyRow: string;
  readonly duplicateBodyRow: string;
  readonly moveBodyRowUp: string;
  readonly moveBodyRowDown: string;
  readonly formatRow: string;
  readonly formatCell: string;
  readonly format: string;
  readonly noBodyRows: string;
  readonly showMoreRows: string;
  readonly cellContent: string;
  readonly moreOptions: string;
  readonly bold: string;
  readonly italic: string;
  readonly textColor: string;
  readonly background: string;
  readonly fontSize: string;
  readonly clearFormat: string;
  readonly allStyleProperties: string;
  readonly rowFormat: string;
  readonly cellFormat: string;
  readonly templateNames: Readonly<Record<string, string>>;
  readonly templateHints: Readonly<Record<string, string>>;
}

export interface LibraryMessages {
  readonly pinsTitle: string;
  readonly components: string;
  readonly newVersionOf: string;
  readonly statusCurrent: string;
  readonly statusNewer: string;
  readonly statusUnknown: string;
  readonly targetVersion: string;
  readonly previewImpact: string;
  readonly upgrade: string;
  readonly rollback: string;
  readonly moveAll: string;
  readonly upgradeAll: string;
  readonly impactTitle: string;
  readonly problemsBefore: string;
  readonly problemsAfter: string;
  readonly newProblems: string;
  readonly resolvedProblems: string;
  readonly majorWarning: string;
  readonly noPins: string;
  readonly applied: string;
  readonly publishTitle: string;
  readonly publishName: string;
  readonly bump: string;
  readonly major: string;
  readonly minor: string;
  readonly patch: string;
  readonly check: string;
  readonly publishAction: string;
  readonly nextVersion: string;
  readonly previousVersion: string;
  readonly dependencies: string;
  readonly none: string;
  readonly versions: string;
  readonly publishedAs: string;
  readonly cannotPublish: string;
  readonly notesLabel: string;
  readonly tab: string;
  readonly search: string;
  readonly empty: string;
  readonly version: string;
  readonly insert: string;
  readonly notes: string;
  readonly hash: string;
  readonly published: string;
  readonly instance: string;
  readonly props: string;
  readonly addProp: string;
  readonly removeProp: string;
  readonly propName: string;
  readonly noProps: string;
  readonly slot: string;
  readonly used: string;
  readonly pinned: string;
}

export interface MigrationMessages {
  readonly title: string;
  readonly migratedFrom: string;
  readonly to: string;
  readonly failed: string;
  readonly accept: string;
  readonly keep: string;
  readonly kept: string;
  readonly steps: string;
  readonly messages: string;
  readonly accepted: string;
  readonly pendingNote: string;
}

export interface ContentMessages {
  readonly segments: string;
  readonly segment: string;
  readonly moveUp: string;
  readonly moveDown: string;
  readonly remove: string;
  readonly addText: string;
  readonly addBinding: string;
  readonly condition: string;
  readonly addCondition: string;
  readonly removeCondition: string;
  readonly hiddenByCondition: string;
  readonly conditionalStyles: string;
  readonly rule: string;
  readonly addRule: string;
  readonly removeRule: string;
  readonly addProperty: string;
  readonly removeProperty: string;
  readonly emptyState: string;
  readonly addEmptyText: string;
  readonly repeaterRows: string;
}

export interface ActionMessages {
  readonly group: string;
  readonly view: string;
  readonly print: string;
  readonly submit: string;
  readonly previewTitle: string;
  readonly close: string;
  readonly cannotRender: string;
  readonly warnings: string;
  readonly printed: string;
  readonly printFailed: string;
  readonly submitted: string;
  readonly submitFailed: string;
  readonly submitting: string;
}

export interface UiMessages {
  readonly togglePanelStart: string;
  readonly togglePanelEnd: string;
  readonly zoomIn: string;
  readonly zoomOut: string;
  readonly viewScreen: string;
  readonly viewPrint: string;
  readonly viewPdf: string;
  readonly saved: string;
  readonly unsaved: string;
  readonly categoryData: string;
  readonly categoryOther: string;
  readonly emptyCanvasTitle: string;
  readonly emptyCanvasHint: string;
  readonly rulerHorizontal: string;
  readonly rulerVertical: string;
  readonly fitWidth: string;
  readonly fitPage: string;
  readonly dropInside: string;
  readonly tipScreen: string;
  readonly tipPrint: string;
  readonly tipPdf: string;
  readonly addTo: string;
  readonly marginNote: string;
  readonly groupContent: string;
  readonly groupLayout: string;
  readonly groupLogic: string;
  readonly fixedPosition: string;
  readonly flowPosition: string;
}

export interface Messages {
  readonly insp: Readonly<Record<string, string>>;
  readonly ui: UiMessages;
  readonly content: ContentMessages;
  readonly migration: MigrationMessages;
  readonly library: LibraryMessages;
  readonly actions: ActionMessages;
  readonly table: TableMessages;
  readonly expression: ExpressionMessages;
  readonly undo: string;
  readonly redo: string;
  readonly delete: string;
  readonly duplicate: string;
  readonly toolbox: string;
  readonly layers: string;
  readonly inspector: string;
  readonly json: string;
  readonly problems: string;
  readonly canvas: string;
  readonly page: string;
  readonly regions: string;
  readonly header: string;
  readonly footer: string;
  readonly body: string;
  readonly noSelection: string;
  readonly noProblems: string;
  readonly apply: string;
  readonly revert: string;
  readonly zoom: string;
  readonly target: string;
  readonly style: string;
  readonly frame: string;
  readonly size: string;
  readonly properties: string;
  readonly name: string;
  readonly wrap: string;
  readonly unwrap: string;
  readonly moveUp: string;
  readonly moveDown: string;
  readonly indent: string;
  readonly outdent: string;
  readonly locked: string;
  readonly refused: string;
  readonly inserted: string;
  readonly moved: string;
  readonly deleted: string;
  readonly undone: string;
  readonly redone: string;
  readonly invalidJson: string;
  readonly applied: string;
  readonly dragHandle: string;
  readonly bindValue: string;
  readonly noBindablePaths: string;
  readonly noTheme: string;
  readonly data: string;
  readonly sampleData: string;
  readonly schemaSupplied: string;
  readonly schemaInferred: string;
  readonly schemaNone: string;
  readonly bindingPaths: string;
  readonly missingData: string;
  readonly canvasTruncated: string;
  readonly loadFile: string;
  readonly sampleInvalid: string;
  readonly resizeLayers: string;
  readonly resizeInspector: string;
  readonly nodeTypes: Readonly<Record<string, string>>;
}

export const DEFAULT_EXPRESSION_MESSAGES: ExpressionMessages = {
  kind: 'Value kind',
  literal: 'Fixed value',
  path: 'Data path',
  call: 'Function',
  literalText: 'Text',
  literalNumber: 'Number',
  literalBoolean: 'Yes or no',
  literalEmpty: 'Empty',
  yes: 'Yes',
  no: 'No',
  literalType: 'Type of fixed value',
  function: 'Function',
  argument: 'Argument',
  addArgument: 'Add argument',
  removeArgument: 'Remove argument',
  fallback: 'Use a fallback',
  fallbackValue: 'Fallback value',
  formatAs: 'Format as',
  formatter: 'Formatter',
  removeFormat: 'Remove format',
  noDescriptor: 'This formatter has no description; edit it in the function tree',
  perItem: 'Per item',
  unwrap: 'Remove function',
  wrap: 'Wrap in function',
  editJson: 'Edit as JSON',
  hideJson: 'Hide JSON',
  applyJson: 'Apply JSON',
  preview: 'Preview',
  previewValue: 'Value',
  previewType: 'Type',
  previewBinding: 'Binding',
  unknownPath: 'Not in the data schema',
  invalidNumber: 'Enter a number',
  invalidJson: 'Not a valid expression',
  groups: {
    arithmetic: 'Arithmetic',
    comparison: 'Comparison',
    logic: 'Logic',
    presence: 'Presence',
    text: 'Text',
    aggregate: 'Lists',
    format: 'Format',
  },
};

export const DEFAULT_CONTENT_MESSAGES: ContentMessages = {
  segments: 'Text content',
  segment: 'Segment',
  moveUp: 'Move up',
  moveDown: 'Move down',
  remove: 'Remove',
  addText: 'Add text',
  addBinding: 'Add binding',
  condition: 'Condition',
  addCondition: 'Add condition',
  removeCondition: 'Remove condition',
  hiddenByCondition: 'hidden by condition',
  conditionalStyles: 'Conditional styles',
  rule: 'Rule',
  addRule: 'Add rule',
  removeRule: 'Remove rule',
  addProperty: 'Add style property',
  removeProperty: 'Remove',
  emptyState: 'Empty state',
  addEmptyText: 'Add text to the empty state',
  repeaterRows: 'Rows in the sample data',
};

export const DEFAULT_TABLE_MESSAGES: TableMessages = {
  columns: 'Columns',
  column: 'Column',
  selectColumn: 'Select column',
  header: 'Header',
  cell: 'Cell content',
  addCellContent: 'Add cell content',
  width: 'Width',
  widthMode: 'Width mode',
  widthValue: 'Width value',
  align: 'Alignment',
  alignNone: 'Default',
  visible: 'Visible when',
  addVisible: 'Add visibility condition',
  removeVisible: 'Remove visibility condition',
  duplicate: 'Duplicate',
  remove: 'Remove',
  addColumn: 'Add column',
  footer: 'Footer rows',
  footerRow: 'Footer row',
  addFooterRow: 'Add footer row',
  removeFooterRow: 'Remove footer row',
  footerCell: 'Footer cell',
  addFooterCell: 'Add footer cell',
  removeFooterCell: 'Remove footer cell',
  cellText: 'Text',
  cellCalculation: 'Calculation',
  span: 'Columns spanned',
  aggregate: 'Aggregate',
  ofColumn: 'of column',
  applyAggregate: 'Use aggregate',
  options: 'Table options',
  repeatHeader: 'Repeat header on each page',
  zebra: 'Striped rows',
  rowBreak: 'Row breaks',
  emptyStateMode: 'When there are no rows',
  emptyStateText: 'Message',
  moveUp: 'Move up',
  moveDown: 'Move down',
  style: 'Style',
  quickSetup: 'Quick setup',
  templates: 'Table templates',
  templateApply: 'Apply template',
  rowCount: 'Number of rows',
  columnCount: 'Number of columns',
  applySize: 'Apply size',
  headerRow: 'Header row',
  bodyRows: 'Body rows',
  bodyRow: 'Row',
  addBodyRow: 'Add row',
  insertBodyRow: 'Insert row below',
  removeBodyRow: 'Remove row',
  duplicateBodyRow: 'Duplicate row',
  moveBodyRowUp: 'Move row up',
  moveBodyRowDown: 'Move row down',
  formatRow: 'Format row',
  formatCell: 'Format cell',
  format: 'Format',
  showMoreRows: 'Show more rows',
  noBodyRows: 'No fixed rows. Rows from the data source are shown below the header.',
  cellContent: 'Cell',
  moreOptions: 'More options',
  bold: 'Bold',
  italic: 'Italic',
  textColor: 'Text color',
  background: 'Background',
  fontSize: 'Font size',
  clearFormat: 'Clear formatting',
  allStyleProperties: 'All style properties',
  rowFormat: 'Row formatting',
  cellFormat: 'Cell formatting',
  templateNames: {
    blank: 'Blank',
    grid: 'Grid',
    striped: 'Striped',
    dark: 'Dark header',
    accent: 'Accent',
    minimal: 'Minimal',
    totals: 'With totals',
    data: 'Data list',
  },
  templateHints: {
    blank: 'Empty rows and columns without lines',
    grid: 'Lines around every cell and a gray header',
    striped: 'Alternating row shading',
    dark: 'Dark header with light lines',
    accent: 'Blue header with soft lines',
    minimal: 'Bold header, no lines',
    totals: 'Grid with a total row',
    data: 'Rows come from the data',
  },
};

export const DEFAULT_LIBRARY_MESSAGES: LibraryMessages = {
  pinsTitle: 'Pinned components',
  components: 'Components',
  newVersionOf: 'New version of',
  statusCurrent: 'Up to date',
  statusNewer: 'Newer version available',
  statusUnknown: 'Not in the library',
  targetVersion: 'Target version',
  previewImpact: 'Preview impact',
  upgrade: 'Upgrade',
  rollback: 'Roll back',
  moveAll: 'Move all pins',
  upgradeAll: 'Upgrade all to latest',
  impactTitle: 'Impact',
  problemsBefore: 'Problems before',
  problemsAfter: 'Problems after',
  newProblems: 'New problems',
  resolvedProblems: 'Resolved problems',
  majorWarning: 'Dependents of the previous version',
  noPins: 'This document uses no components',
  applied: 'Applied',
  publishTitle: 'Publish this component',
  publishName: 'Component name',
  bump: 'Version change',
  major: 'Major (breaking)',
  minor: 'Minor (additions)',
  patch: 'Patch (fixes)',
  check: 'Check',
  publishAction: 'Publish',
  nextVersion: 'Next version',
  previousVersion: 'Previous version',
  dependencies: 'Depends on',
  none: 'none',
  versions: 'Versions',
  publishedAs: 'Published',
  cannotPublish: 'Publishing is only available when editing a component',
  notesLabel: 'Release notes',
  tab: 'Library',
  search: 'Search components',
  empty: 'No components in the library',
  version: 'Version',
  insert: 'Insert',
  notes: 'Notes',
  hash: 'Hash',
  published: 'Published',
  instance: 'Component instance',
  props: 'Properties',
  addProp: 'Add property',
  removeProp: 'Remove property',
  propName: 'Property name',
  noProps: 'This component reads no properties',
  slot: 'Slot',
  used: 'Used properties',
  pinned: 'Pinned to',
};

export const DEFAULT_MIGRATION_MESSAGES: MigrationMessages = {
  title: 'Schema migration',
  migratedFrom: 'Migrated from',
  to: 'to',
  failed: 'This template could not be migrated and is open read only',
  accept: 'Accept the migrated template',
  keep: 'Keep the original (read only)',
  kept: 'Keeping the original, read only',
  steps: 'Steps',
  messages: 'Messages',
  accepted: 'Migration accepted',
  pendingNote: 'The template is read only until you accept the migration',
};

export const DEFAULT_UI_MESSAGES: UiMessages = {
  togglePanelStart: 'Tools panel',
  togglePanelEnd: 'Properties panel',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  viewScreen: 'Screen',
  viewPrint: 'Print',
  viewPdf: 'PDF',
  saved: 'Saved',
  unsaved: 'Unsaved',
  categoryData: 'Data',
  categoryOther: 'Other',
  emptyCanvasTitle: 'Start designing',
  emptyCanvasHint: 'Drag a component here.',
  rulerHorizontal: 'Horizontal ruler',
  rulerVertical: 'Vertical ruler',
  fitWidth: 'Fit width',
  fitPage: 'Fit page',
  dropInside: 'Drop inside the page',
  tipScreen: 'Screen: on-screen preview',
  tipPrint: 'Print: browser print layout',
  tipPdf: 'PDF: header and footer print in the margins',
  addTo: 'Insert into',
  marginNote: 'Header and footer print in the page margins and are not shown in this preview.',
  groupContent: 'Content',
  groupLayout: 'Layout',
  groupLogic: 'Logic',
  fixedPosition: 'Fixed',
  flowPosition: 'Flow',
};

export const DEFAULT_INSPECTOR_MESSAGES: Readonly<Record<string, string>> = {
  secContent: 'Content',
  secPosition: 'Position and size',
  secLayout: 'Layout',
  secData: 'Data',
  secTypography: 'Typography',
  secAppearance: 'Appearance',
  secBorder: 'Border',
  secSpacing: 'Spacing',
  secConditions: 'Conditions',
  secAdvanced: 'Advanced',
  secPage: 'Page',
  secLanguage: 'Language and data',
  secDocument: 'Document',
  secRegions: 'Header and footer',
  noSelectionTitle: 'No element selected',
  pageTitle: 'Page',
  documentUntitled: 'Untitled document',
  flow: 'Flow',
  fixed: 'Fixed',
  alignStart: 'Align start',
  alignCenter: 'Align center',
  alignEnd: 'Align end',
  alignJustify: 'Justify',
  sides: 'Individual sides',
  allSides: 'All sides',
  top: 'Top',
  right: 'Right',
  bottom: 'Bottom',
  left: 'Left',
  all: 'All',
  borderWidth: 'Border width',
  borderStyle: 'Border style',
  borderColor: 'Border color',
  borderRadius: 'Border radius',
  allStyleProperties: 'More style properties',
  swatch: 'Pick a color',
  mixed: 'Mixed',
  x: 'X',
  y: 'Y',
  w: 'W',
  h: 'H',
  rotate: 'Rotation',
  z: 'Layer order',
  width: 'Width',
  height: 'Height',
  fontFamily: 'Font',
  fontSize: 'Size',
  fontWeight: 'Weight',
  fontStyle: 'Slant',
  lineHeight: 'Line height',
  letterSpacing: 'Letter spacing',
  textAlign: 'Text alignment',
  textDecoration: 'Decoration',
  direction: 'Direction',
  color: 'Text color',
  background: 'Fill',
  opacity: 'Opacity',
  src: 'Image source',
  alt: 'Alternative text',
  fit: 'Fit',
  value: 'Value',
  format: 'Format',
  shape: 'Shape',
  fill: 'Fill',
  stroke: 'Stroke',
  strokeWidth: 'Stroke width',
  radius: 'Corner radius',
  thickness: 'Thickness',
  gap: 'Gap',
  align: 'Align items',
  justify: 'Justify',
  columns: 'Column tracks',
  size: 'Size',
  source: 'Source',
  as: 'Item name',
  name: 'Name',
  description: 'Description',
  locale: 'Locale',
  missingData: 'When data is missing',
  theme: 'Theme',
  orientation: 'Orientation',
  margins: 'Margins',
  mode: 'Mode',
  pageSize: 'Paper size',
  headerHeight: 'Header height',
  footerHeight: 'Footer height',
  config: 'Section settings',
  regionWidth: 'Region width',
  regionHeight: 'Region height',
  multiTitle: 'elements selected',
  alignGroup: 'Align',
  alignLeftEdges: 'Align left edges',
  alignHCenter: 'Align horizontal centers',
  alignRightEdges: 'Align right edges',
  alignTopEdges: 'Align top edges',
  alignVCenter: 'Align vertical centers',
  alignBottomEdges: 'Align bottom edges',
  alignNeedsSize: 'Alignment needs elements with a set width and height in the same fixed region',
  secAlign: 'Align',
  mixedPositions: 'Selected elements have different position types',
  pageBackground: 'Background',
  columnsHint: 'Tracks: a number in mm, auto, N% or Nfr',
};

export const DEFAULT_MESSAGES: Messages = {
  insp: DEFAULT_INSPECTOR_MESSAGES,
  ui: DEFAULT_UI_MESSAGES,
  content: DEFAULT_CONTENT_MESSAGES,
  migration: DEFAULT_MIGRATION_MESSAGES,
  library: DEFAULT_LIBRARY_MESSAGES,
  table: DEFAULT_TABLE_MESSAGES,
  expression: DEFAULT_EXPRESSION_MESSAGES,
  undo: 'Undo',
  redo: 'Redo',
  delete: 'Delete',
  duplicate: 'Duplicate',
  toolbox: 'Toolbox',
  layers: 'Layers',
  inspector: 'Inspector',
  json: 'JSON',
  problems: 'Problems',
  canvas: 'Document canvas',
  page: 'Page',
  regions: 'Page regions',
  header: 'Header',
  footer: 'Footer',
  body: 'Body',
  noSelection: 'Select an element to edit it, or edit the page settings below.',
  noProblems: 'No problems found.',
  apply: 'Apply',
  revert: 'Revert',
  zoom: 'Zoom',
  target: 'View',
  style: 'Style',
  frame: 'Frame',
  size: 'Size',
  properties: 'Properties',
  name: 'Name',
  wrap: 'Wrap in stack',
  unwrap: 'Unwrap',
  moveUp: 'Move up',
  moveDown: 'Move down',
  indent: 'Move into previous container',
  outdent: 'Move out of container',
  locked: 'Locked by configuration',
  refused: 'Change refused',
  inserted: 'Inserted',
  moved: 'Moved',
  deleted: 'Deleted',
  undone: 'Undone',
  redone: 'Redone',
  invalidJson: 'The JSON is not valid',
  applied: 'Applied',
  dragHandle: 'Drag to reorder',
  bindValue: 'Bind to a data field',
  noBindablePaths: 'No data fields. Load sample data in the Data tab.',
  noTheme: 'No theme',
  data: 'Data',
  sampleData: 'Sample data',
  schemaSupplied: 'Schema supplied by the host',
  schemaInferred: 'Schema inferred from the sample',
  schemaNone: 'No schema',
  bindingPaths: 'Binding paths',
  missingData: 'Missing data',
  canvasTruncated: 'The canvas shows only the first rows of',
  loadFile: 'Load from file',
  sampleInvalid: 'The sample data is not valid',
  resizeLayers: 'Resize layers panel',
  resizeInspector: 'Resize inspector panel',
  actions: {
    group: 'Document actions',
    view: 'View',
    print: 'Print',
    submit: 'Submit',
    previewTitle: 'Document preview',
    close: 'Close',
    cannotRender: 'The document cannot be rendered',
    warnings: 'warnings',
    printed: 'Sent to the printer',
    printFailed: 'The document could not be printed',
    submitted: 'Submitted',
    submitFailed: 'Submit failed',
    submitting: 'Submitting',
  },
  nodeTypes: {
    text: 'Text',
    image: 'Image',
    divider: 'Divider',
    shape: 'Shape',
    stack: 'Stack',
    row: 'Row',
    grid: 'Grid',
    fixed: 'Fixed region',
    section: 'Section',
    table: 'Table',
    repeater: 'Repeater',
    pageNumber: 'Pg number',
    qr: 'QR code',
    barcode: 'Barcode',
    fieldList: 'Field list',
    checkbox: 'Checkbox',
    icon: 'Icon',
  },
};

export function typeLabel(messages: Messages, type: string): string {
  return messages.nodeTypes[type] ?? type;
}
