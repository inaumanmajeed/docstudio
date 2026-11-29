import { createDiagnostic } from '../diagnostics.js';
import { appendPointer } from '../pointer.js';
import { PATTERNS } from '../template/schema.js';
const COLOR = new RegExp(PATTERNS.color);
const FONT_FAMILY = new RegExp(PATTERNS.fontFamily);
function isTokenRef(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value) && 'token' in value;
}
export function normalizeSpacing(spacing) {
    if (typeof spacing === 'number')
        return Number.isFinite(spacing) ? [spacing, spacing, spacing, spacing] : undefined;
    const [a, b, c, d] = spacing;
    if (a === undefined || spacing.length > 4 || !spacing.every(Number.isFinite))
        return undefined;
    if (spacing.length === 1)
        return [a, a, a, a];
    if (spacing.length === 2 && b !== undefined)
        return [a, b, a, b];
    if (spacing.length === 3 && b !== undefined && c !== undefined)
        return [a, b, c, b];
    if (b !== undefined && c !== undefined && d !== undefined)
        return [a, b, c, d];
    return undefined;
}
function pointerOf(base, key) {
    return key === '' ? base : appendPointer(base, key);
}
function reject(ctx, code, message, base, key) {
    ctx.diagnostics.push(createDiagnostic(code, 'warning', message, pointerOf(base, key)));
}
function lookupToken(ctx, ref, base, key) {
    if (typeof ref.token !== 'string' || !Object.hasOwn(ctx.tokens, ref.token)) {
        reject(ctx, 'UNKNOWN_TOKEN', `unknown token "${ref.token}"`, base, key);
        return undefined;
    }
    return ctx.tokens[ref.token];
}
function colorAt(value, ctx, base, key) {
    const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
    if (raw === undefined)
        return undefined;
    if (typeof raw !== 'string' || !COLOR.test(raw)) {
        reject(ctx, 'INVALID_STYLE_VALUE', 'value is not a valid colour', base, key);
        return undefined;
    }
    return raw;
}
export function resolveColorValue(value, ctx, pointer) {
    return colorAt(value, ctx, pointer, '');
}
function fontSizeAt(value, ctx, base, key) {
    const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
    if (raw === undefined)
        return undefined;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1 || raw > 1000) {
        reject(ctx, 'INVALID_STYLE_VALUE', 'font size must be a number from 1 to 1000', base, key);
        return undefined;
    }
    return raw;
}
function fontFamilyAt(value, ctx, base, key) {
    const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
    if (raw === undefined)
        return undefined;
    if (typeof raw !== 'string' || !FONT_FAMILY.test(raw)) {
        reject(ctx, 'INVALID_STYLE_VALUE', 'font family contains characters that are not allowed', base, key);
        return undefined;
    }
    return raw;
}
function permitted(ctx, base, key, sub) {
    if (!ctx.enforceLocks || ctx.locks.patterns.length === 0)
        return true;
    const path = sub === undefined ? ['style', key] : ['style', key, sub];
    if (!ctx.locks.isLocked(path))
        return true;
    reject(ctx, 'LOCKED_PROPERTY', `${path.join('.')} is locked and cannot be overridden here`, sub === undefined ? base : appendPointer(base, key), sub === undefined ? key : sub);
    return false;
}
function finiteNumber(value) {
    return value !== undefined && Number.isFinite(value) ? value : undefined;
}
export function resolveStyleLayer(layer, ctx, pointer) {
    const out = {};
    const allowed = (key) => permitted(ctx, pointer, key);
    if (layer.fontSize !== undefined && allowed('fontSize')) {
        const value = fontSizeAt(layer.fontSize, ctx, pointer, 'fontSize');
        if (value !== undefined)
            out.fontSize = value;
    }
    if (layer.fontWeight !== undefined && allowed('fontWeight'))
        out.fontWeight = layer.fontWeight;
    if (layer.fontStyle !== undefined && allowed('fontStyle'))
        out.fontStyle = layer.fontStyle;
    if (layer.fontFamily !== undefined && allowed('fontFamily')) {
        const value = fontFamilyAt(layer.fontFamily, ctx, pointer, 'fontFamily');
        if (value !== undefined)
            out.fontFamily = value;
    }
    if (layer.color !== undefined && allowed('color')) {
        const value = colorAt(layer.color, ctx, pointer, 'color');
        if (value !== undefined)
            out.color = value;
    }
    if (layer.background !== undefined && allowed('background')) {
        const value = colorAt(layer.background, ctx, pointer, 'background');
        if (value !== undefined)
            out.background = value;
    }
    if (layer.textAlign !== undefined && allowed('textAlign'))
        out.textAlign = layer.textAlign;
    if (layer.lineHeight !== undefined && allowed('lineHeight')) {
        const value = finiteNumber(layer.lineHeight);
        if (value !== undefined)
            out.lineHeight = value;
    }
    if (layer.letterSpacing !== undefined && allowed('letterSpacing')) {
        const value = finiteNumber(layer.letterSpacing);
        if (value !== undefined)
            out.letterSpacing = value;
    }
    if (layer.padding !== undefined && allowed('padding')) {
        const value = normalizeSpacing(layer.padding);
        if (value !== undefined)
            out.padding = value;
        else
            reject(ctx, 'INVALID_STYLE_VALUE', 'padding must be one to four numbers', pointer, 'padding');
    }
    if (layer.margin !== undefined && allowed('margin')) {
        const value = normalizeSpacing(layer.margin);
        if (value !== undefined)
            out.margin = value;
        else
            reject(ctx, 'INVALID_STYLE_VALUE', 'margin must be one to four numbers', pointer, 'margin');
    }
    if (layer.border !== undefined && allowed('border')) {
        const border = {};
        const borderPointer = pointerOf(pointer, 'border');
        const sub = (key) => permitted(ctx, pointer, 'border', key);
        if (layer.border.width !== undefined && sub('width')) {
            const value = finiteNumber(layer.border.width);
            if (value !== undefined)
                border.width = value;
        }
        if (layer.border.color !== undefined && sub('color')) {
            const value = colorAt(layer.border.color, ctx, borderPointer, 'color');
            if (value !== undefined)
                border.color = value;
        }
        if (layer.border.style !== undefined && sub('style'))
            border.style = layer.border.style;
        if (layer.border.radius !== undefined && sub('radius')) {
            const value = finiteNumber(layer.border.radius);
            if (value !== undefined)
                border.radius = value;
        }
        if (border.width !== undefined ||
            border.color !== undefined ||
            border.style !== undefined ||
            border.radius !== undefined) {
            out.border = border;
        }
    }
    if (layer.opacity !== undefined && allowed('opacity')) {
        const value = finiteNumber(layer.opacity);
        if (value !== undefined)
            out.opacity = value;
    }
    if (layer.direction !== undefined && allowed('direction'))
        out.direction = layer.direction;
    if (layer.whiteSpace !== undefined && allowed('whiteSpace'))
        out.whiteSpace = layer.whiteSpace;
    if (layer.overflowWrap !== undefined && allowed('overflowWrap'))
        out.overflowWrap = layer.overflowWrap;
    if (layer.textDecoration !== undefined && allowed('textDecoration')) {
        out.textDecoration = layer.textDecoration;
    }
    return out;
}
export function mergeResolved(base, overlay) {
    const merged = { ...base, ...overlay };
    if (base.border !== undefined && overlay.border !== undefined) {
        merged.border = { ...base.border, ...overlay.border };
    }
    return merged;
}
export function freezeStyle(style) {
    if (style.padding !== undefined)
        Object.freeze(style.padding);
    if (style.margin !== undefined)
        Object.freeze(style.margin);
    if (style.border !== undefined)
        Object.freeze(style.border);
    return Object.freeze(style);
}
const NO_DIAGNOSTICS = Object.freeze([]);
export function createStyleResolver(scope) {
    const byNode = new WeakMap();
    const byReference = new Map();
    const named = new Map();
    const reported = new Set();
    const resolveNamed = (name) => {
        const cached = named.get(name);
        if (cached !== undefined)
            return cached;
        if (!Object.hasOwn(scope.styles, name))
            return undefined;
        const entry = scope.styles[name];
        if (entry === undefined)
            return undefined;
        const diagnostics = [];
        const style = freezeStyle(resolveStyleLayer(entry.style, { tokens: scope.tokens, locks: scope.locks, enforceLocks: entry.enforceLocks, diagnostics }, entry.pointer));
        const resolution = { style, diagnostics };
        named.set(name, resolution);
        return resolution;
    };
    const quiet = (style) => ({ style, diagnostics: NO_DIAGNOSTICS });
    return {
        resolve(node, pointer, evaluate) {
            const hasConditions = node.styleWhen !== undefined && node.styleWhen.length > 0;
            const reference = !hasConditions && node.style === undefined ? node.styleRef : undefined;
            if (!hasConditions) {
                const hit = byNode.get(node);
                if (hit !== undefined)
                    return hit;
                if (reference !== undefined) {
                    const shared = byReference.get(reference);
                    if (shared !== undefined) {
                        byNode.set(node, shared);
                        return shared;
                    }
                }
            }
            const diagnostics = [];
            let style = scope.style;
            let missingReference = false;
            if (node.styleRef !== undefined) {
                const resolution = resolveNamed(node.styleRef);
                if (resolution === undefined) {
                    missingReference = true;
                    diagnostics.push(createDiagnostic('UNKNOWN_STYLE', 'warning', `unknown named style "${node.styleRef}"`, appendPointer(pointer, 'styleRef')));
                }
                else {
                    style = mergeResolved(style, resolution.style);
                    if (!reported.has(node.styleRef)) {
                        reported.add(node.styleRef);
                        for (const d of resolution.diagnostics)
                            diagnostics.push(d);
                    }
                }
            }
            const ctx = {
                tokens: scope.tokens,
                locks: scope.locks,
                enforceLocks: true,
                diagnostics,
            };
            if (node.style !== undefined) {
                style = mergeResolved(style, resolveStyleLayer(node.style, ctx, appendPointer(pointer, 'style')));
            }
            if (node.styleWhen !== undefined) {
                node.styleWhen.forEach((entry, index) => {
                    const entryPointer = appendPointer(appendPointer(pointer, 'styleWhen'), index);
                    if (evaluate(entry.when, appendPointer(entryPointer, 'when'))) {
                        style = mergeResolved(style, resolveStyleLayer(entry.style, ctx, appendPointer(entryPointer, 'style')));
                    }
                });
            }
            const finalStyle = style === scope.style ? style : freezeStyle(style);
            const resolution = {
                style: finalStyle,
                diagnostics: diagnostics.length === 0 ? NO_DIAGNOSTICS : diagnostics,
            };
            if (!hasConditions) {
                const reusable = quiet(finalStyle);
                byNode.set(node, reusable);
                if (reference !== undefined && !missingReference) {
                    byReference.set(reference, reusable);
                }
            }
            return resolution;
        },
    };
}
