import { imageSource } from './assets.js';
import { barcodeBars, barcodeSvg, BARCODE_MAX_LENGTH, type BarcodeFormat } from './barcode.js';
import {
  classAttr,
  furniturePageNumberMarker,
  furnitureTotalPagesMarker,
  idAttr,
  isRecord,
  listOf,
  prepare,
  renderRuns,
  textOf,
  warn,
  type Env,
  type Record2,
} from './common.js';
import { formatCounter } from './counter-style.js';
import { color, finiteWithin, formatNumber, length, oneOf, trackValue } from './css-values.js';
import { escapeHtml, escapeText } from './escape.js';
import { renderFieldList } from './field-list.js';
import type { IconElement, IconNodeData } from './icons.js';
import { encodeQr, qrSvg } from './qr.js';
import { renderTable } from './table.js';

const COUNTER_STYLES = ['decimal', 'lowerRoman', 'upperRoman', 'lowerAlpha', 'upperAlpha'] as const;

const MAX_DEPTH = 64;
const DIVIDER_LINES = ['solid', 'dashed', 'dotted'] as const;
const ALIGN: Readonly<Record<string, string>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
};
const JUSTIFY: Readonly<Record<string, string>> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
};

function flexCss(node: Record2, direction: 'column' | 'row'): string[] {
  const css = ['display:flex', `flex-direction:${direction}`];
  const gap = length(node['gap'], 'mm', 0, 1000);
  if (gap !== undefined) css.push(`gap:${gap}`);
  const align = typeof node['align'] === 'string' ? ALIGN[node['align']] : undefined;
  if (align !== undefined) css.push(`align-items:${align}`);
  const justify = typeof node['justify'] === 'string' ? JUSTIFY[node['justify']] : undefined;
  if (justify !== undefined) css.push(`justify-content:${justify}`);
  return css;
}

function children(env: Env, node: Record2, pointer: string, kind: string, depth: number): string {
  let html = '';
  listOf(node['children']).forEach((child, index) => {
    html += renderNode(env, child, `${pointer}/children/${String(index)}`, kind, depth + 1);
  });
  return html;
}

function checkboxSvg(checked: boolean): string {
  const box =
    '<rect x="1" y="1" width="18" height="18" rx="2" fill="none" stroke="#000" stroke-width="2"/>';
  const mark = checked
    ? '<path d="M5 10l4 4 6-8" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" role="img" aria-label="${checked ? 'checked' : 'unchecked'}">${box}${mark}</svg>`;
}

function iconElementSvg(element: IconElement): string {
  const attrs = Object.entries(element.attrs)
    .map(
      ([key, value]) =>
        `${key}="${typeof value === 'number' ? formatNumber(value) : escapeHtml(value)}"`,
    )
    .join(' ');
  return `<${element.tag} ${attrs}/>`;
}

function iconSvg(
  icon: IconNodeData,
  iconColor: string,
  strokeWidth: number,
  mirror: boolean,
  alt: string,
): string {
  const mode = icon.mode ?? 'stroke';
  const fill = mode === 'fill' ? iconColor : 'none';
  const stroke = mode === 'stroke' ? iconColor : 'none';
  const style = mirror ? ' style="transform:scaleX(-1)"' : '';
  const viewBox = escapeHtml(icon.viewBox ?? '0 0 24 24');
  const elements = icon.elements.map(iconElementSvg).join('');
  const accessible =
    alt === '' ? ' aria-hidden="true"' : ` role="img" aria-label="${escapeHtml(alt)}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%" fill="${fill}" stroke="${stroke}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"${style}${accessible}>${elements}</svg>`;
}

function symbolBox(node: Record2, defaultSize: string, existing: readonly string[]): string[] {
  const css: string[] = ['display:block'];
  const size = length(node['size'], 'mm', 1, 1000);
  const sized = (property: string): boolean =>
    existing.some((part) => part.split(';').some((entry) => entry.startsWith(`${property}:`)));
  if (!sized('width')) css.push(`width:${size ?? defaultSize}`);
  if (!sized('height')) css.push(`height:${size ?? defaultSize}`);
  return css;
}

export function renderNode(
  env: Env,
  input: unknown,
  pointer: string,
  parentKind: string,
  depth: number,
): string {
  if (env.exhausted) return '';
  if (!isRecord(input) || typeof input['kind'] !== 'string') {
    warn(env, 'INVALID_RDT', 'a node without a kind was skipped', pointer);
    return '';
  }
  if (depth > MAX_DEPTH) {
    warn(env, 'LIMIT_EXCEEDED', `nodes are nested deeper than ${String(MAX_DEPTH)}`, pointer);
    return '';
  }
  env.nodes += 1;
  if (env.nodes > env.maxNodes) {
    env.exhausted = true;
    warn(env, 'LIMIT_EXCEEDED', `the tree has more than ${String(env.maxNodes)} nodes`, pointer);
    return '';
  }
  const kind = input['kind'];
  const prepared = prepare(env, input, pointer, parentKind);
  const css = prepared.css;
  const id = idAttr(input);
  switch (kind) {
    case 'text':
      return `<p ${classAttr(env, 'ds-text', css)}${id}>${renderRuns(env, listOf(input['runs']), `${pointer}/runs`)}</p>`;
    case 'image':
      return renderImage(env, input, pointer, css, id);
    case 'divider': {
      const thickness = length(input['thickness'] ?? 0.3, 'mm', 0, 100) ?? '0.3mm';
      const edge = color(input['color']) ?? '#000000';
      return `<hr ${classAttr(env, 'ds-divider', [...css, 'border:0', `border-top:${thickness} ${oneOf(input['line'], DIVIDER_LINES) ?? 'solid'} ${edge}`, 'margin-inline:0'])}${id}>`;
    }
    case 'shape':
      return renderShape(env, input, css, id);
    case 'pageNumber': {
      const format = textOf(input['format']) === '' ? '{n}' : textOf(input['format']);
      const counterStyle = oneOf(input['counterStyle'], COUNTER_STYLES) ?? 'decimal';
      if (env.region !== undefined && env.target === 'pdf' && env.overlay) {
        const html = format
          .split(/(\{n\}|\{total\})/)
          .map((part) =>
            part === '{n}'
              ? furniturePageNumberMarker(counterStyle)
              : part === '{total}'
                ? furnitureTotalPagesMarker(counterStyle)
                : escapeText(part),
          )
          .join('');
        return `<div ${classAttr(env, 'ds-pagenumber', css)}${id}>${html}</div>`;
      }
      if (env.region !== undefined && env.target === 'pdf') {
        const html = format
          .split(/(\{n\}|\{total\})/)
          .map((part) =>
            part === '{n}'
              ? '<span class="pageNumber"></span>'
              : part === '{total}'
                ? '<span class="totalPages"></span>'
                : escapeText(part),
          )
          .join('');
        return `<div ${classAttr(env, 'ds-pagenumber', css)}${id}>${html}</div>`;
      }
      if (env.region !== undefined && env.target === 'print') {
        env.pageNumbers.push({ format, counterStyle });
        return '';
      }
      const one = formatCounter(1, counterStyle);
      return `<div ${classAttr(env, 'ds-pagenumber', css)}${id}>${escapeText(format.replaceAll('{n}', one).replaceAll('{total}', one))}</div>`;
    }
    case 'qr': {
      const value = textOf(input['value']);
      const symbol = encodeQr(value);
      if (symbol === undefined) {
        warn(env, 'INVALID_RDT', 'the QR value is empty or too long to encode', `${pointer}/value`);
        return '';
      }
      return `<div ${classAttr(env, 'ds-qr', [...css, ...symbolBox(input, '25mm', css)])}${id}>${qrSvg(symbol, escapeHtml(value.slice(0, 64)))}</div>`;
    }
    case 'barcode': {
      const value = textOf(input['value']);
      const format = oneOf(input['format'], ['code128', 'code39', 'ean13'] as const);
      const bars =
        format === undefined ? undefined : barcodeBars(format satisfies BarcodeFormat, value);
      if (bars === undefined) {
        warn(
          env,
          'INVALID_RDT',
          `the barcode value cannot be encoded (up to ${String(BARCODE_MAX_LENGTH)} characters of the format's alphabet)`,
          `${pointer}/value`,
        );
        return '';
      }
      const sized = (property: string): boolean =>
        css.some((part) => part.split(';').some((entry) => entry.startsWith(`${property}:`)));
      const defaults = [
        'display:block',
        ...(sized('width') ? [] : ['width:50mm']),
        ...(sized('height') ? [] : ['height:15mm']),
      ];
      return `<div ${classAttr(env, 'ds-barcode', [...css, ...defaults])}${id}>${barcodeSvg(bars, escapeHtml(value.slice(0, 64)))}</div>`;
    }
    case 'stack':
      return `<div ${classAttr(env, 'ds-stack', [...flexCss(input, 'column'), ...css])}${id}>${children(env, input, pointer, 'stack', depth)}</div>`;
    case 'row':
      return `<div ${classAttr(env, 'ds-row', [...flexCss(input, 'row'), ...css])}${id}>${children(env, input, pointer, 'row', depth)}</div>`;
    case 'grid': {
      const tracks = listOf(input['columns'])
        .map(trackValue)
        .filter((track): track is string => track !== undefined);
      const grid = [
        'display:grid',
        `grid-template-columns:${tracks.length === 0 ? 'auto' : tracks.join(' ')}`,
      ];
      const gap = length(input['gap'], 'mm', 0, 1000);
      if (gap !== undefined) grid.push(`gap:${gap}`);
      return `<div ${classAttr(env, 'ds-grid', [...grid, ...css])}${id}>${children(env, input, pointer, 'grid', depth)}</div>`;
    }
    case 'fixed': {
      const size = isRecord(input['size']) ? input['size'] : {};
      const w = length(size['w'], 'mm', 0, 10000) ?? '0mm';
      const h = length(size['h'], 'mm', 0, 10000) ?? '0mm';
      return `<div ${classAttr(env, 'ds-fixed', ['position:relative', `width:${w}`, `height:${h}`, ...css])}${id}>${children(env, input, pointer, 'fixed', depth)}</div>`;
    }
    case 'section':
      return `<section ${classAttr(env, 'ds-section', css)}${id}>${children(env, input, pointer, 'section', depth)}</section>`;
    case 'table':
      return renderTable(env, input, pointer, css, id);
    case 'fieldList':
      return renderFieldList(env, input, pointer, css, id);
    case 'checkbox':
      return `<div ${classAttr(env, 'ds-checkbox', [...css, ...symbolBox(input, '5mm', css)])}${id}>${checkboxSvg(input['checked'] === true)}</div>`;
    case 'icon': {
      const name = textOf(input['name']);
      const icon = env.icons?.get(name);
      if (icon === undefined) {
        warn(env, 'ICON_NOT_FOUND', `icon "${name}" was not found`, `${pointer}/name`);
        return '';
      }
      const iconColor = color(input['color']) ?? 'currentColor';
      const strokeWidth = finiteWithin(input['strokeWidth'], 0, 100) ?? 2;
      const mirrorSetting = oneOf(input['mirror'], ['auto', 'never'] as const) ?? 'auto';
      const nodeStyle = input['style'];
      const rtl = isRecord(nodeStyle) && nodeStyle['direction'] === 'rtl';
      const mirror = mirrorSetting === 'auto' && icon.directional === true && rtl;
      const alt = textOf(input['alt']);
      const svg = iconSvg(icon, iconColor, strokeWidth, mirror, alt);
      return `<div ${classAttr(env, 'ds-icon', [...css, ...symbolBox(input, '5mm', css)])}${id}>${svg}</div>`;
    }
    default:
      warn(env, 'INVALID_RDT', 'a node of an unknown kind was skipped', pointer);
      return '';
  }
}

function renderImage(
  env: Env,
  node: Record2,
  pointer: string,
  css: readonly string[],
  id: string,
): string {
  const result = imageSource(textOf(node['src']), env.assets, env.maxImageBytes);
  if (!result.ok) {
    warn(env, result.code, result.message, `${pointer}/src`);
    return '';
  }
  const fit = oneOf(node['fit'], ['contain', 'cover', 'fill', 'none'] as const);
  const extra = ['max-width:100%', ...(fit === undefined ? [] : [`object-fit:${fit}`])];
  return `<img ${classAttr(env, 'ds-image', [...extra, ...css])}${id} src="${escapeHtml(result.src)}" alt="${escapeHtml(textOf(node['alt']))}">`;
}

function renderShape(env: Env, node: Record2, css: readonly string[], id: string): string {
  const shape = oneOf(node['shape'], ['rect', 'ellipse', 'line'] as const) ?? 'rect';
  const fill = color(node['fill']);
  const stroke = color(node['stroke']);
  const strokeWidth = length(node['strokeWidth'] ?? 0.3, 'mm', 0, 100) ?? '0.3mm';
  const radius = length(node['radius'], 'mm', 0, 1000);
  const own: string[] = ['display:block', 'box-sizing:border-box'];
  if (shape === 'line') {
    own.push('width:100%', 'height:0', `border-top:${strokeWidth} solid ${stroke ?? '#000000'}`);
  } else {
    own.push('width:20mm', 'height:10mm');
    if (fill !== undefined) own.push(`background-color:${fill}`);
    if (stroke !== undefined) own.push(`border:${strokeWidth} solid ${stroke}`);
    if (shape === 'ellipse') own.push('border-radius:50%');
    else if (radius !== undefined) own.push(`border-radius:${radius}`);
  }
  return `<div ${classAttr(env, 'ds-shape', [...own, ...css])}${id}></div>`;
}
