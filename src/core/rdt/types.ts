import type { ResolvedBorderSide, ResolvedStyle, SpacingBox } from '../config/types.js';
import type {
  Alignment,
  BreakSettings,
  ColumnWidth,
  CounterStyle,
  Frame,
  RegionShow,
  RegionSlot,
  SizeSpec,
  TrackSpec,
} from '../template/types.js';

export const RDT_VERSION = '1';

export interface RdtRun {
  readonly text: string;
  readonly bound: boolean;
  readonly style?: ResolvedStyle;
}

export interface RdtWatermark {
  readonly runs: readonly RdtRun[];
  readonly opacity: number;
  readonly rotate: number;
  readonly style?: ResolvedStyle;
}

export interface RdtPage {
  readonly width: number;
  readonly height: number;
  readonly orientation: 'portrait' | 'landscape';
  readonly margins: SpacingBox;
  readonly direction: 'ltr' | 'rtl';
  readonly mode: 'flow' | 'fixed';
  readonly locale: string;
  readonly background?: string;
}

export interface RdtBase {
  readonly id: string;
  readonly name?: string;
  readonly style: ResolvedStyle;
  readonly width?: SizeSpec;
  readonly height?: SizeSpec;
  readonly frame?: Frame;
  readonly break?: BreakSettings;
}

export interface RdtText extends RdtBase {
  readonly kind: 'text';
  readonly runs: readonly RdtRun[];
}

export interface RdtImage extends RdtBase {
  readonly kind: 'image';
  readonly src: string;
  readonly alt?: string;
  readonly fit?: 'contain' | 'cover' | 'fill' | 'none';
}

export interface RdtDivider extends RdtBase {
  readonly kind: 'divider';
  readonly thickness?: number;
  readonly color?: string;
  readonly line?: 'solid' | 'dashed' | 'dotted';
}

export interface RdtShape extends RdtBase {
  readonly kind: 'shape';
  readonly shape: 'rect' | 'ellipse' | 'line';
  readonly fill?: string;
  readonly stroke?: string;
  readonly strokeWidth?: number;
  readonly radius?: number;
}

export interface RdtPageNumber extends RdtBase {
  readonly kind: 'pageNumber';
  readonly format?: string;
  readonly counterStyle?: CounterStyle;
}

export interface RdtQr extends RdtBase {
  readonly kind: 'qr';
  readonly value: string;
  readonly size?: number;
}

export interface RdtBarcode extends RdtBase {
  readonly kind: 'barcode';
  readonly value: string;
  readonly format: 'code128' | 'code39' | 'ean13';
}

export interface RdtContainerBase extends RdtBase {
  readonly children: readonly RdtNode[];
  readonly gap?: number;
  readonly align?: Alignment | 'stretch';
}

export interface RdtStack extends RdtContainerBase {
  readonly kind: 'stack';
}

export interface RdtRow extends RdtContainerBase {
  readonly kind: 'row';
  readonly justify?: Alignment | 'between';
}

export interface RdtGrid extends RdtContainerBase {
  readonly kind: 'grid';
  readonly columns: readonly TrackSpec[];
}

export interface RdtFixed extends RdtContainerBase {
  readonly kind: 'fixed';
  readonly size: { readonly w: number; readonly h: number };
}

export interface RdtSection extends RdtContainerBase {
  readonly kind: 'section';
}

export interface RdtColumn {
  readonly id: string;
  readonly header: string;
  readonly width?: ColumnWidth;
  readonly align?: Alignment;
  readonly style: ResolvedStyle;
  readonly headerStyle?: ResolvedStyle;
}

export interface RdtCell {
  readonly text: string;
  readonly bound: boolean;
  readonly span?: number;
  readonly align?: Alignment;
  readonly style?: ResolvedStyle;
}

export interface RdtTableRow {
  readonly cells: readonly RdtCell[];
  readonly style?: ResolvedStyle;
}

export interface RdtFooterCell extends RdtCell {
  readonly span: number;
}

export interface RdtFooterRow {
  readonly cells: readonly RdtFooterCell[];
  readonly style?: ResolvedStyle;
}

export interface RdtTableRules {
  readonly rows?: ResolvedBorderSide;
  readonly columns?: ResolvedBorderSide;
  readonly outer?: ResolvedBorderSide;
  readonly header?: ResolvedBorderSide;
  readonly footer?: ResolvedBorderSide;
}

export interface RdtTable extends RdtBase {
  readonly kind: 'table';
  readonly columns: readonly RdtColumn[];
  readonly headerStyle?: ResolvedStyle;
  readonly rows: readonly RdtTableRow[];
  readonly footer: readonly RdtFooterRow[];
  readonly repeatHeader: boolean;
  readonly zebra: boolean;
  readonly rowBreak: 'avoid' | 'auto';
  readonly emptyText?: string;
  readonly rules?: RdtTableRules;
}

export interface RdtFieldListItem {
  readonly id: string;
  readonly label: readonly RdtRun[];
  readonly value: RdtRun;
  readonly span: number;
}

export interface RdtFieldList extends RdtBase {
  readonly kind: 'fieldList';
  readonly items: readonly RdtFieldListItem[];
  readonly columns: number;
  readonly gap: number;
  readonly layout: 'stacked' | 'inline';
  readonly labelStyle?: ResolvedStyle;
  readonly valueStyle?: ResolvedStyle;
}

export interface RdtCheckbox extends RdtBase {
  readonly kind: 'checkbox';
  readonly checked: boolean;
}

export interface RdtIcon extends RdtBase {
  readonly kind: 'icon';
  readonly name: string;
  readonly size: number;
  readonly strokeWidth: number;
  readonly mirror: 'auto' | 'never';
  readonly color?: string;
  readonly alt?: string;
}

export type RdtNode =
  | RdtText
  | RdtImage
  | RdtDivider
  | RdtShape
  | RdtPageNumber
  | RdtQr
  | RdtBarcode
  | RdtStack
  | RdtRow
  | RdtGrid
  | RdtFixed
  | RdtSection
  | RdtTable
  | RdtFieldList
  | RdtCheckbox
  | RdtIcon;

export interface RdtRegion {
  readonly height: number;
  readonly children: readonly RdtNode[];
}

export interface RdtPageRegion {
  readonly id: string;
  readonly slot: RegionSlot;
  readonly show: RegionShow;
  readonly height: number | 'auto';
  readonly gap: number;
  readonly children: readonly RdtNode[];
}

export interface Rdt {
  readonly rdtVersion: typeof RDT_VERSION;
  readonly page: RdtPage;
  readonly header?: RdtRegion;
  readonly footer?: RdtRegion;
  readonly regions?: readonly RdtPageRegion[];
  readonly watermark?: RdtWatermark;
  readonly body: readonly RdtNode[];
}
