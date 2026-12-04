import type { LockSet } from './locks.js';
import type { PageSize, Style, TemplateConfig } from '../template/types.js';

export type TokenMap = Readonly<Record<string, string | number>>;

export type SpacingBox = readonly [number, number, number, number];

export interface ResolvedBorderSide {
  readonly width?: number;
  readonly color?: string;
  readonly style?: 'solid' | 'dashed' | 'dotted' | 'none';
}

export interface ResolvedBorder extends ResolvedBorderSide {
  readonly radius?: number;
  readonly top?: ResolvedBorderSide;
  readonly end?: ResolvedBorderSide;
  readonly bottom?: ResolvedBorderSide;
  readonly start?: ResolvedBorderSide;
}

export interface ResolvedStyle {
  readonly fontSize?: number;
  readonly fontWeight?: number | 'normal' | 'bold';
  readonly fontStyle?: 'normal' | 'italic';
  readonly fontFamily?: string;
  readonly color?: string;
  readonly background?: string;
  readonly textAlign?: 'start' | 'end' | 'center' | 'justify';
  readonly lineHeight?: number;
  readonly letterSpacing?: number;
  readonly padding?: SpacingBox;
  readonly margin?: SpacingBox;
  readonly border?: ResolvedBorder;
  readonly opacity?: number;
  readonly direction?: 'ltr' | 'rtl';
  readonly whiteSpace?: 'normal' | 'nowrap' | 'pre-wrap';
  readonly overflowWrap?: 'normal' | 'anywhere' | 'break-word';
  readonly textDecoration?: 'none' | 'underline' | 'line-through';
}

export interface ApplicationTheme {
  readonly tokens: TokenMap;
}

export interface ApplicationConfig extends TemplateConfig {
  readonly style?: Style;
  readonly styles?: Readonly<Record<string, Style>>;
  readonly themes?: Readonly<Record<string, ApplicationTheme>>;
  readonly locks?: readonly string[];
}

export interface EffectivePage {
  readonly size: PageSize;
  readonly orientation: 'portrait' | 'landscape';
  readonly margins: SpacingBox;
  readonly direction: 'ltr' | 'rtl';
  readonly mode: 'flow' | 'fixed';
  readonly background?: string;
}

export interface EffectiveConfig {
  readonly page: EffectivePage;
  readonly locale: string;
  readonly missingData: 'blank' | 'placeholder' | 'warn' | 'error';
  readonly theme?: string;
  readonly tokens: TokenMap;
  readonly style: ResolvedStyle;
  readonly styles: Readonly<Record<string, Style>>;
}

export interface NamedStyle {
  readonly style: Style;
  readonly enforceLocks: boolean;
  readonly pointer: string;
}

export interface ConfigScope {
  readonly tokens: TokenMap;
  readonly style: ResolvedStyle;
  readonly styles: Readonly<Record<string, NamedStyle>>;
  readonly locks: LockSet;
}
