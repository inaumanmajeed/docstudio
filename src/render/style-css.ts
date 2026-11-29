import type { ResolvedStyle } from '../core/index.js';
import { color, finiteWithin, fontFamilies, formatNumber, length, oneOf } from './css-values.js';

export interface StyleCss {
  readonly declarations: string;
  readonly rejected: readonly string[];
}

const TEXT_ALIGN = ['start', 'end', 'center', 'justify'] as const;
const FONT_STYLE = ['normal', 'italic'] as const;
const WHITE_SPACE = ['normal', 'nowrap', 'pre-wrap'] as const;
const OVERFLOW_WRAP = ['normal', 'anywhere', 'break-word'] as const;
const TEXT_DECORATION = ['none', 'underline', 'line-through'] as const;
const DIRECTION = ['ltr', 'rtl'] as const;
const BORDER_STYLE = ['solid', 'dashed', 'dotted', 'none'] as const;

function box(value: unknown, property: 'padding' | 'margin'): string | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const parts: string[] = [];
  for (const side of value) {
    const rendered = length(side, 'mm', -1000, 1000);
    if (rendered === undefined) return undefined;
    parts.push(rendered);
  }
  const [top, end, bottom, start] = parts;
  return `${property}-block-start:${top ?? '0mm'};${property}-inline-end:${end ?? '0mm'};${property}-block-end:${bottom ?? '0mm'};${property}-inline-start:${start ?? '0mm'}`;
}

function border(value: ResolvedStyle['border']): string | undefined {
  if (value === undefined) return undefined;
  const style = oneOf(value.style, BORDER_STYLE) ?? 'solid';
  const parts: string[] = [];
  if (style === 'none') {
    parts.push('border:none');
  } else {
    const width = length(value.width ?? 0.3, 'mm', 0, 100);
    const edge = color(value.color ?? '#000000');
    if (width !== undefined && edge !== undefined) parts.push(`border:${width} ${style} ${edge}`);
  }
  const radius = length(value.radius, 'mm', 0, 1000);
  if (radius !== undefined) parts.push(`border-radius:${radius}`);
  return parts.length === 0 ? undefined : parts.join(';');
}

export function styleCss(style: ResolvedStyle): StyleCss {
  const declarations: string[] = [];
  const rejected: string[] = [];
  const add = (name: string, rendered: string | undefined, present: boolean): void => {
    if (!present) return;
    if (rendered === undefined) rejected.push(name);
    else declarations.push(rendered);
  };
  const has = (key: keyof ResolvedStyle): boolean => style[key] !== undefined;

  const fontSize = length(style.fontSize, 'pt', 1, 1000);
  add('fontSize', fontSize === undefined ? undefined : `font-size:${fontSize}`, has('fontSize'));
  const weight =
    typeof style.fontWeight === 'number'
      ? finiteWithin(style.fontWeight, 1, 1000)
      : oneOf(style.fontWeight, ['normal', 'bold'] as const);
  add(
    'fontWeight',
    weight === undefined ? undefined : `font-weight:${String(weight)}`,
    has('fontWeight'),
  );
  const fontStyle = oneOf(style.fontStyle, FONT_STYLE);
  add(
    'fontStyle',
    fontStyle === undefined ? undefined : `font-style:${fontStyle}`,
    has('fontStyle'),
  );
  const families = fontFamilies(style.fontFamily);
  add(
    'fontFamily',
    families === undefined ? undefined : `font-family:${families},Arial,Helvetica,sans-serif`,
    has('fontFamily'),
  );
  const text = color(style.color);
  add('color', text === undefined ? undefined : `color:${text}`, has('color'));
  const background = color(style.background);
  add(
    'background',
    background === undefined ? undefined : `background-color:${background}`,
    has('background'),
  );
  const align = oneOf(style.textAlign, TEXT_ALIGN);
  add('textAlign', align === undefined ? undefined : `text-align:${align}`, has('textAlign'));
  const lineHeight = finiteWithin(style.lineHeight, 0.5, 10);
  add(
    'lineHeight',
    lineHeight === undefined ? undefined : `line-height:${formatNumber(lineHeight)}`,
    has('lineHeight'),
  );
  const spacing = length(style.letterSpacing, 'pt', -10, 100);
  add(
    'letterSpacing',
    spacing === undefined ? undefined : `letter-spacing:${spacing}`,
    has('letterSpacing'),
  );
  add('padding', box(style.padding, 'padding'), has('padding'));
  add('margin', box(style.margin, 'margin'), has('margin'));
  add('border', border(style.border), has('border'));
  const opacity = finiteWithin(style.opacity, 0, 1);
  add(
    'opacity',
    opacity === undefined ? undefined : `opacity:${formatNumber(opacity)}`,
    has('opacity'),
  );
  const direction = oneOf(style.direction, DIRECTION);
  add(
    'direction',
    direction === undefined ? undefined : `direction:${direction}`,
    has('direction'),
  );
  const whiteSpace = oneOf(style.whiteSpace, WHITE_SPACE);
  add(
    'whiteSpace',
    whiteSpace === undefined ? undefined : `white-space:${whiteSpace}`,
    has('whiteSpace'),
  );
  const wrap = oneOf(style.overflowWrap, OVERFLOW_WRAP);
  add(
    'overflowWrap',
    wrap === undefined ? undefined : `overflow-wrap:${wrap}`,
    has('overflowWrap'),
  );
  const decoration = oneOf(style.textDecoration, TEXT_DECORATION);
  add(
    'textDecoration',
    decoration === undefined ? undefined : `text-decoration:${decoration}`,
    has('textDecoration'),
  );
  return { declarations: declarations.join(';'), rejected };
}
