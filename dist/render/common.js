import { createDiagnostic } from '../core/index.js';
import { familyNames, finiteWithin, formatNumber, length, oneOf, sizeValue } from './css-values.js';
import { escapeHtml, escapeText } from './escape.js';
import { styleCss } from './style-css.js';
export function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function listOf(value) {
    return Array.isArray(value) ? value : [];
}
export function textOf(value) {
    return typeof value === 'string' ? value : '';
}
export function warn(env, code, message, pointer) {
    env.collector.add(createDiagnostic(code, 'warning', message, pointer));
}
function isStyle(value) {
    return isRecord(value);
}
function frameCss(frame) {
    if (!isRecord(frame))
        return undefined;
    const x = length(frame['x'], 'mm', -10000, 10000);
    const y = length(frame['y'], 'mm', -10000, 10000);
    if (x === undefined || y === undefined)
        return undefined;
    const parts = ['position:absolute', `left:${x}`, `top:${y}`];
    const w = length(frame['w'], 'mm', 0, 10000);
    const h = length(frame['h'], 'mm', 0, 10000);
    if (w !== undefined)
        parts.push(`width:${w}`);
    if (h !== undefined)
        parts.push(`height:${h}`);
    const rotate = finiteWithin(frame['rotate'], -360, 360);
    if (rotate !== undefined && rotate !== 0)
        parts.push(`transform:rotate(${formatNumber(rotate)}deg)`);
    const z = finiteWithin(frame['z'], -1000, 1000);
    if (z !== undefined && Number.isInteger(z))
        parts.push(`z-index:${String(z)}`);
    return parts.join(';');
}
function breakCss(value) {
    if (!isRecord(value))
        return undefined;
    const parts = [];
    if (value['before'] === true)
        parts.push('break-before:page');
    if (value['after'] === true)
        parts.push('break-after:page');
    const inside = oneOf(value['inside'], ['auto', 'avoid']);
    if (inside !== undefined)
        parts.push(`break-inside:${inside}`);
    return parts.length === 0 ? undefined : parts.join(';');
}
export function prepare(env, node, pointer, parentKind) {
    const css = [];
    const style = node['style'];
    if (isStyle(style)) {
        const result = styleCss(style);
        if (result.declarations !== '')
            css.push(result.declarations);
        const names = familyNames(style.fontFamily);
        for (const family of names)
            env.families.add(family);
        const lineHeight = typeof style.lineHeight === 'number' ? style.lineHeight : 0;
        if (names.some((name) => /nastaliq/i.test(name)) && lineHeight < 2)
            css.push('line-height:2');
        for (const property of result.rejected) {
            warn(env, 'UNSAFE_STYLE_VALUE', `style property "${property}" was rejected`, `${pointer}/style/${property}`);
        }
    }
    const width = sizeValue(node['width']);
    const height = sizeValue(node['height']);
    if (width !== undefined)
        css.push(`width:${width}`);
    if (height !== undefined)
        css.push(`height:${height}`);
    const breaks = breakCss(node['break']);
    if (breaks !== undefined)
        css.push(breaks);
    if (node['frame'] !== undefined) {
        const frame = frameCss(node['frame']);
        if (parentKind === 'fixed' && frame !== undefined)
            css.push(frame);
    }
    return { css, name: typeof node['name'] === 'string' ? node['name'] : '' };
}
export function classAttr(env, hook, css) {
    const declarations = css.filter((part) => part !== '').join(';');
    return declarations === ''
        ? `class="${hook}"`
        : `class="${hook} ${env.sheet.className(declarations)}"`;
}
export function idAttr(node) {
    const id = node['id'];
    return typeof id === 'string' && id.length > 0 ? ` data-ds-id="${escapeHtml(id)}"` : '';
}
export function renderRuns(runs) {
    let html = '';
    for (const run of runs) {
        if (!isRecord(run))
            continue;
        const text = textOf(run['text']);
        if (text === '')
            continue;
        html += run['bound'] === true ? `<bdi>${escapeText(text)}</bdi>` : escapeText(text);
    }
    return html;
}
export function escapeCell(text, bound) {
    return bound ? `<bdi>${escapeText(text)}</bdi>` : escapeText(text);
}
