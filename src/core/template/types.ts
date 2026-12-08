import type { JsonObject } from '../json.js';

export interface PathExpr {
  readonly path: string;
  readonly fallback?: Expr;
}

export interface CallExpr {
  readonly fn: string;
  readonly args: readonly Expr[];
  readonly of?: Expr;
}

export type Expr = null | boolean | number | string | PathExpr | CallExpr;

export interface TokenRef {
  readonly token: string;
}

export type Color = string | TokenRef;
export type SizeSpec = number | string;
export type TrackSpec = number | string;
export type Spacing = number | readonly number[];
export type Alignment = 'start' | 'center' | 'end';

export type CounterStyle = 'decimal' | 'lowerRoman' | 'upperRoman' | 'lowerAlpha' | 'upperAlpha';

export type BorderLine = 'solid' | 'dashed' | 'dotted' | 'none';

export interface BorderSide {
  readonly width?: number;
  readonly color?: Color;
  readonly style?: BorderLine;
}

export interface Border extends BorderSide {
  readonly radius?: number;
  readonly top?: BorderSide;
  readonly end?: BorderSide;
  readonly bottom?: BorderSide;
  readonly start?: BorderSide;
}

export interface Style {
  readonly fontSize?: number | TokenRef;
  readonly fontWeight?: number | 'normal' | 'bold';
  readonly fontStyle?: 'normal' | 'italic';
  readonly fontFamily?: string | TokenRef;
  readonly color?: Color;
  readonly background?: Color;
  readonly textAlign?: 'start' | 'end' | 'center' | 'justify';
  readonly lineHeight?: number;
  readonly letterSpacing?: number;
  readonly padding?: Spacing;
  readonly margin?: Spacing;
  readonly border?: Border;
  readonly opacity?: number;
  readonly direction?: 'ltr' | 'rtl';
  readonly whiteSpace?: 'normal' | 'nowrap' | 'pre-wrap';
  readonly overflowWrap?: 'normal' | 'anywhere' | 'break-word';
  readonly textDecoration?: 'none' | 'underline' | 'line-through';
}

export interface StyleWhen {
  readonly when: Expr;
  readonly style: Style;
}

export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly w?: number;
  readonly h?: number;
  readonly rotate?: number;
  readonly z?: number;
}

export interface BreakSettings {
  readonly before?: boolean;
  readonly after?: boolean;
  readonly inside?: 'auto' | 'avoid';
}

export interface NodeBase {
  readonly id: string;
  readonly name?: string;
  readonly style?: Style;
  readonly styleRef?: string;
  readonly styleWhen?: readonly StyleWhen[];
  readonly when?: Expr;
  readonly frame?: Frame;
  readonly width?: SizeSpec;
  readonly height?: SizeSpec;
  readonly break?: BreakSettings;
}

export interface StyledRun {
  readonly text: Expr;
  readonly style?: Style;
}

export type TextSegment = Expr | StyledRun;

export interface TextNode extends NodeBase {
  readonly type: 'text';
  readonly content: readonly TextSegment[];
}

export interface CheckboxNode extends NodeBase {
  readonly type: 'checkbox';
  readonly checked: Expr;
}

export interface IconNode extends NodeBase {
  readonly type: 'icon';
  readonly name: string;
  readonly size?: number;
  readonly color?: Color;
  readonly strokeWidth?: number;
  readonly alt?: string;
  readonly mirror?: 'auto' | 'never';
}

export interface ImageNode extends NodeBase {
  readonly type: 'image';
  readonly src: Expr;
  readonly alt?: string;
  readonly fit?: 'contain' | 'cover' | 'fill' | 'none';
}

export interface DividerNode extends NodeBase {
  readonly type: 'divider';
  readonly thickness?: number;
  readonly color?: Color;
  readonly line?: 'solid' | 'dashed' | 'dotted';
}

export interface ShapeNode extends NodeBase {
  readonly type: 'shape';
  readonly shape: 'rect' | 'ellipse' | 'line';
  readonly fill?: Color;
  readonly stroke?: Color;
  readonly strokeWidth?: number;
  readonly radius?: number;
}

export interface StackNode extends NodeBase {
  readonly type: 'stack';
  readonly children: readonly TemplateNode[];
  readonly gap?: number;
  readonly align?: Alignment | 'stretch';
}

export interface RowNode extends NodeBase {
  readonly type: 'row';
  readonly children: readonly TemplateNode[];
  readonly gap?: number;
  readonly align?: Alignment | 'stretch';
  readonly justify?: Alignment | 'between';
}

export interface GridNode extends NodeBase {
  readonly type: 'grid';
  readonly columns: readonly TrackSpec[];
  readonly children: readonly TemplateNode[];
  readonly gap?: number;
}

export interface FixedNode extends NodeBase {
  readonly type: 'fixed';
  readonly size: { readonly w: number; readonly h: number };
  readonly children: readonly TemplateNode[];
}

export interface SectionConfig {
  readonly direction?: 'ltr' | 'rtl';
  readonly tokens?: Readonly<Record<string, string | number>>;
  readonly style?: Style;
}

export interface SectionNode extends NodeBase {
  readonly type: 'section';
  readonly children: readonly TemplateNode[];
  readonly config?: SectionConfig;
}

export interface ColumnWidth {
  readonly mode: 'auto' | 'fixed' | 'percent';
  readonly value?: number;
}

export interface TableColumn {
  readonly id: string;
  readonly header: string;
  readonly cell?: Expr;
  readonly width?: ColumnWidth;
  readonly align?: Alignment;
  readonly visible?: Expr;
  readonly style?: Style;
  readonly headerStyle?: Style;
}

export interface TableCell {
  readonly text?: string;
  readonly expr?: Expr;
  readonly span?: number;
  readonly align?: Alignment;
  readonly style?: Style;
}

export type TableFooterCell = TableCell;

export interface TableBodyRow {
  readonly cells: readonly TableCell[];
  readonly style?: Style;
}

export interface TableFooterRow {
  readonly cells: readonly TableFooterCell[];
  readonly style?: Style;
}

export interface TableEmptyState {
  readonly mode: 'hide' | 'message' | 'showHeader';
  readonly text?: string;
}

export interface TableRules {
  readonly rows?: BorderSide;
  readonly columns?: BorderSide;
  readonly outer?: BorderSide;
  readonly header?: BorderSide;
  readonly footer?: BorderSide;
}

export interface TableNode extends NodeBase {
  readonly type: 'table';
  readonly source?: Expr;
  readonly columns: readonly TableColumn[];
  readonly headerStyle?: Style;
  readonly rows?: readonly TableBodyRow[];
  readonly footer?: readonly TableFooterRow[];
  readonly repeatHeader?: boolean;
  readonly zebra?: boolean;
  readonly emptyState?: TableEmptyState;
  readonly rowBreak?: 'avoid' | 'auto';
  readonly rules?: TableRules;
}

export interface RepeaterNode extends NodeBase {
  readonly type: 'repeater';
  readonly source: Expr;
  readonly as?: string;
  readonly children: readonly TemplateNode[];
  readonly empty?: readonly TemplateNode[];
}

export interface PageNumberNode extends NodeBase {
  readonly type: 'pageNumber';
  readonly format?: string;
  readonly counterStyle?: CounterStyle;
}

export interface QrNode extends NodeBase {
  readonly type: 'qr';
  readonly value: Expr;
  readonly size?: number;
}

export interface BarcodeNode extends NodeBase {
  readonly type: 'barcode';
  readonly value: Expr;
  readonly format: 'code128' | 'code39' | 'ean13';
}

export interface FieldListItem {
  readonly id: string;
  readonly label: readonly TextSegment[];
  readonly value: Expr;
  readonly span?: number;
}

export interface FieldListNode extends NodeBase {
  readonly type: 'fieldList';
  readonly items: readonly FieldListItem[];
  readonly columns?: number;
  readonly gap?: number;
  readonly layout?: 'stacked' | 'inline';
  readonly labelStyle?: Style;
  readonly valueStyle?: Style;
}

export interface SlotNode extends NodeBase {
  readonly type: 'slot';
  readonly slot: string;
}

export interface ComponentNode extends NodeBase {
  readonly type: 'component';
  readonly ref: string;
  readonly props?: JsonObject;
  readonly slots?: Readonly<Record<string, readonly TemplateNode[]>>;
}

export type TemplateNode =
  | TextNode
  | ImageNode
  | DividerNode
  | ShapeNode
  | StackNode
  | RowNode
  | GridNode
  | FixedNode
  | SectionNode
  | TableNode
  | RepeaterNode
  | PageNumberNode
  | QrNode
  | BarcodeNode
  | FieldListNode
  | CheckboxNode
  | IconNode
  | ComponentNode
  | SlotNode;

export type NodeType = TemplateNode['type'];

export type PageSize =
  'A3' | 'A4' | 'A5' | 'A6' | 'Letter' | 'Legal' | { readonly w: number; readonly h: number };

export interface PageConfig {
  readonly size?: PageSize;
  readonly orientation?: 'portrait' | 'landscape';
  readonly margins?: Spacing;
  readonly direction?: 'ltr' | 'rtl';
  readonly mode?: 'flow' | 'fixed';
  readonly background?: Color;
}

export interface TemplateConfig {
  readonly page?: PageConfig;
  readonly locale?: string;
  readonly missingData?: 'blank' | 'placeholder' | 'warn' | 'error';
  readonly tokens?: Readonly<Record<string, string | number>>;
  readonly theme?: string;
}

export interface ImportRef {
  readonly alias: string;
  readonly ref: string;
}

export interface PageRegion {
  readonly height: number;
  readonly children: readonly TemplateNode[];
}

export type RegionSlot = 'header' | 'subheader' | 'footer';

export type RegionShow = 'all' | 'first' | 'notFirst' | 'last' | 'notLast' | 'odd' | 'even';

export interface PageConditionalRegion {
  readonly id: string;
  readonly slot: RegionSlot;
  readonly show?: RegionShow;
  readonly height: number | 'auto';
  readonly gap?: number;
  readonly children: readonly TemplateNode[];
}

export interface Watermark {
  readonly text: readonly TextSegment[];
  readonly opacity?: number;
  readonly rotate?: number;
  readonly style?: Style;
}

export interface PageFurniture {
  readonly header?: PageRegion;
  readonly footer?: PageRegion;
  readonly regions?: readonly PageConditionalRegion[];
  readonly watermark?: Watermark;
}

export interface Template {
  readonly schemaVersion: string;
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly config?: TemplateConfig;
  readonly styles?: Readonly<Record<string, Style>>;
  readonly imports?: readonly ImportRef[];
  readonly page?: PageFurniture;
  readonly body: readonly TemplateNode[];
}
