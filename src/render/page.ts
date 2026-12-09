import type { CounterStyle } from '../core/index.js';
import { counterStyleCss } from './counter-style.js';
import { color, length } from './css-values.js';

export interface PageBox {
  readonly width: number;
  readonly height: number;
  readonly margins: readonly [number, number, number, number];
  readonly background: string | undefined;
}

function boundedNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? value
    : fallback;
}

export function pageBoxOf(page: Readonly<Record<string, unknown>>): PageBox {
  const margins = Array.isArray(page['margins']) ? page['margins'] : [];
  const side = (index: number): number => boundedNumber(margins[index], 0, 500, 15);
  return {
    width: boundedNumber(page['width'], 1, 5000, 210),
    height: boundedNumber(page['height'], 1, 5000, 297),
    margins: [side(0), side(1), side(2), side(3)],
    background: color(page['background']),
  };
}

function mm(value: number): string {
  return length(value, 'mm', 0, 100000) ?? '0mm';
}

export function pageRule(
  box: PageBox,
  reservedTop: number,
  reservedBottom: number,
  boxes: string,
): string {
  const [top, right, bottom, left] = box.margins;
  return `@page{size:${mm(box.width)} ${mm(box.height)};margin:${mm(top + reservedTop)} ${mm(right)} ${mm(bottom + reservedBottom)} ${mm(left)}${boxes}}`;
}

export function pageRulesByKind(
  box: PageBox,
  evenMargins: { readonly top: number; readonly bottom: number },
  firstMargins: { readonly top: number; readonly bottom: number },
  oddMargins: { readonly top: number; readonly bottom: number },
  oddSelector: ':right' | ':left',
): string {
  const [top, right, bottom, left] = box.margins;
  const base = `@page{size:${mm(box.width)} ${mm(box.height)};margin:${mm(top + evenMargins.top)} ${mm(right)} ${mm(bottom + evenMargins.bottom)} ${mm(left)}}`;
  const first = `@page :first{margin-top:${mm(top + firstMargins.top)};margin-bottom:${mm(bottom + firstMargins.bottom)}}`;
  const odd = `@page ${oddSelector}{margin-top:${mm(top + oddMargins.top)};margin-bottom:${mm(bottom + oddMargins.bottom)}}`;
  return base + first + odd;
}

export function screenCss(box: PageBox): string {
  const [top, right, bottom, left] = box.margins;
  const background = box.background ?? '#ffffff';
  return `html{background-color:#e6e6e6}body{margin:0;padding:8mm 0}.ds-sheet{box-sizing:border-box;width:${mm(box.width)};min-height:${mm(box.height)};margin:0 auto;padding:${mm(top)} ${mm(right)} ${mm(bottom)} ${mm(left)};background-color:${background};box-shadow:0 0 3mm rgba(0,0,0,0.25);display:flex;flex-direction:column}.ds-sheet>.ds-content{flex:1 1 auto}`;
}

export function printColorCss(box: PageBox): string {
  const background = box.background === undefined ? '' : `;background-color:${box.background}`;
  return `html{-webkit-print-color-adjust:exact;print-color-adjust:exact${background}}`;
}

export const TEMPLATE_INSET_MM = 5.29;

export const FRAME_CSS =
  '.ds-frame{width:100%;border-collapse:collapse}.ds-frame>thead{display:table-header-group}.ds-frame>tfoot{display:table-footer-group}.ds-frame>thead>tr>td,.ds-frame>tbody>tr>td,.ds-frame>tfoot>tr>td{padding:0}';

const REPLACEMENT_CHARACTER = '\ufffd';

function cssStringText(text: string): string {
  let escaped = '';
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0xd800 && code <= 0xdfff) escaped += REPLACEMENT_CHARACTER;
    else if (
      code < 0x20 ||
      code === 0x7f ||
      character === '"' ||
      character === '\\' ||
      character === '<' ||
      character === '>' ||
      character === '&'
    ) {
      escaped += `\\${code.toString(16)} `;
    } else escaped += character;
  }
  return escaped;
}

function marginContent(format: string, counterStyle: CounterStyle): string {
  const suffix = counterStyle === 'decimal' ? '' : `,${counterStyleCss(counterStyle)}`;
  const parts = format.split(/(\{n\}|\{total\})/);
  const items: string[] = [];
  for (const part of parts) {
    if (part === '{n}') items.push(`counter(page${suffix})`);
    else if (part === '{total}') items.push(`counter(pages${suffix})`);
    else if (part !== '') items.push(`"${cssStringText(part)}"`);
  }
  return items.length === 0 ? '""' : items.join(' ');
}

export interface PageNumberContent {
  readonly format: string;
  readonly counterStyle: CounterStyle;
}

export function marginBoxes(
  header: PageNumberContent | undefined,
  footer: PageNumberContent | undefined,
): string {
  let css = '';
  if (header !== undefined) {
    css += `;@top-center{content:${marginContent(header.format, header.counterStyle)}}`;
  }
  if (footer !== undefined) {
    css += `;@bottom-center{content:${marginContent(footer.format, footer.counterStyle)}}`;
  }
  return css;
}

export const TEMPLATE_BASE_CSS =
  '*,*::before,*::after{box-sizing:border-box}html,body{margin:0;padding:0}p{margin:0}.ds-tpl{width:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
