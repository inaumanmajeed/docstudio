import type { Diagnostic } from '../diagnostics.js';
import type { JsonObject } from '../json.js';
import type {
  BarcodeNode,
  CheckboxNode,
  ComponentNode,
  DividerNode,
  FieldListNode,
  FixedNode,
  GridNode,
  IconNode,
  ImageNode,
  PageNumberNode,
  QrNode,
  RegionShow,
  RegionSlot,
  RepeaterNode,
  RowNode,
  SectionNode,
  ShapeNode,
  StackNode,
  TableNode,
  Template,
  TextNode,
} from '../template/types.js';

export interface ComponentRecord {
  readonly template: unknown;
}

export interface ComponentStore {
  get(name: string, version: string): ComponentRecord | undefined;
}

export interface ComponentRef {
  readonly ref: string;
  readonly name: string;
  readonly version: string | undefined;
  readonly alias: string | undefined;
  readonly imported: boolean;
  readonly used: boolean;
}

export interface ComponentLock {
  readonly ref: string;
  readonly name: string;
  readonly version: string;
  readonly hash: string;
}

interface Origin {
  readonly origin: string;
}

export type ExpandedLeaf = (
  | TextNode
  | ImageNode
  | DividerNode
  | ShapeNode
  | TableNode
  | PageNumberNode
  | QrNode
  | BarcodeNode
  | FieldListNode
  | CheckboxNode
  | IconNode
) &
  Origin;

interface Expanded {
  readonly children: readonly ExpandedNode[];
}

export type ExpandedContainer = (
  | (Omit<StackNode, 'children'> & Expanded)
  | (Omit<RowNode, 'children'> & Expanded)
  | (Omit<GridNode, 'children'> & Expanded)
  | (Omit<FixedNode, 'children'> & Expanded)
  | (Omit<SectionNode, 'children'> & Expanded)
) &
  Origin;

export type ExpandedRepeater = Omit<RepeaterNode, 'children' | 'empty'> &
  Expanded & { readonly empty?: readonly ExpandedNode[] } & Origin;

export type ExpandedComponentScope = Omit<ComponentNode, 'type' | 'slots'> &
  Expanded & { readonly type: 'componentScope'; readonly props?: JsonObject } & Origin;

export interface ExpandedSlotContent extends Expanded, Origin {
  readonly type: 'slotContent';
  readonly id: string;
  readonly name: string;
}

export type ExpandedNode =
  | ExpandedLeaf
  | ExpandedContainer
  | ExpandedRepeater
  | ExpandedComponentScope
  | ExpandedSlotContent;

export interface ExpandedRegion {
  readonly height: number;
  readonly children: readonly ExpandedNode[];
}

export interface ExpandedPageRegion {
  readonly id: string;
  readonly slot: RegionSlot;
  readonly show: RegionShow;
  readonly height: number | 'auto';
  readonly gap: number;
  readonly children: readonly ExpandedNode[];
}

export interface ExpandedTemplate {
  readonly source: Template;
  readonly body: readonly ExpandedNode[];
  readonly header: ExpandedRegion | undefined;
  readonly footer: ExpandedRegion | undefined;
  readonly regions: readonly ExpandedPageRegion[];
}

export interface ExpansionResult {
  readonly expanded: ExpandedTemplate;
  readonly locks: readonly ComponentLock[];
  readonly diagnostics: readonly Diagnostic[];
}
