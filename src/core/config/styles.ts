import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { appendPointer } from '../pointer.js';
import { PATTERNS } from '../template/schema.js';
import type {
  BorderSide,
  Color,
  Expr,
  Spacing,
  Style,
  StyleWhen,
  TokenRef,
} from '../template/types.js';
import type { LockSet } from './locks.js';
import type {
  ConfigScope,
  ResolvedBorder,
  ResolvedBorderSide,
  ResolvedStyle,
  SpacingBox,
  TokenMap,
} from './types.js';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const COLOR = new RegExp(PATTERNS.color);
const FONT_FAMILY = new RegExp(PATTERNS.fontFamily);

export interface StyleContext {
  readonly tokens: TokenMap;
  readonly locks: LockSet;
  readonly enforceLocks: boolean;
  readonly diagnostics: Diagnostic[];
}

function isTokenRef(value: unknown): value is TokenRef {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && 'token' in value;
}

export function normalizeSpacing(spacing: Spacing): SpacingBox | undefined {
  if (typeof spacing === 'number')
    return Number.isFinite(spacing) ? [spacing, spacing, spacing, spacing] : undefined;
  const [a, b, c, d] = spacing;
  if (a === undefined || spacing.length > 4 || !spacing.every(Number.isFinite)) return undefined;
  if (spacing.length === 1) return [a, a, a, a];
  if (spacing.length === 2 && b !== undefined) return [a, b, a, b];
  if (spacing.length === 3 && b !== undefined && c !== undefined) return [a, b, c, b];
  if (b !== undefined && c !== undefined && d !== undefined) return [a, b, c, d];
  return undefined;
}

function pointerOf(base: string, key: string): string {
  return key === '' ? base : appendPointer(base, key);
}

function reject(
  ctx: StyleContext,
  code: 'INVALID_STYLE_VALUE' | 'UNKNOWN_TOKEN' | 'LOCKED_PROPERTY',
  message: string,
  base: string,
  key: string,
): void {
  ctx.diagnostics.push(createDiagnostic(code, 'warning', message, pointerOf(base, key)));
}

function lookupToken(
  ctx: StyleContext,
  ref: TokenRef,
  base: string,
  key: string,
): string | number | undefined {
  if (typeof ref.token !== 'string' || !Object.hasOwn(ctx.tokens, ref.token)) {
    reject(ctx, 'UNKNOWN_TOKEN', `unknown token "${ref.token}"`, base, key);
    return undefined;
  }
  return ctx.tokens[ref.token];
}

function colorAt(value: Color, ctx: StyleContext, base: string, key: string): string | undefined {
  const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !COLOR.test(raw)) {
    reject(ctx, 'INVALID_STYLE_VALUE', 'value is not a valid colour', base, key);
    return undefined;
  }
  return raw;
}

export function resolveColorValue(
  value: Color,
  ctx: StyleContext,
  pointer: string,
): string | undefined {
  return colorAt(value, ctx, pointer, '');
}

function fontSizeAt(
  value: number | TokenRef,
  ctx: StyleContext,
  base: string,
  key: string,
): number | undefined {
  const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
  if (raw === undefined) return undefined;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1 || raw > 1000) {
    reject(ctx, 'INVALID_STYLE_VALUE', 'font size must be a number from 1 to 1000', base, key);
    return undefined;
  }
  return raw;
}

function fontFamilyAt(
  value: string | TokenRef,
  ctx: StyleContext,
  base: string,
  key: string,
): string | undefined {
  const raw = isTokenRef(value) ? lookupToken(ctx, value, base, key) : value;
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !FONT_FAMILY.test(raw)) {
    reject(
      ctx,
      'INVALID_STYLE_VALUE',
      'font family contains characters that are not allowed',
      base,
      key,
    );
    return undefined;
  }
  return raw;
}

function permitted(ctx: StyleContext, base: string, key: string, sub?: string): boolean {
  if (!ctx.enforceLocks || ctx.locks.patterns.length === 0) return true;
  const path = sub === undefined ? ['style', key] : ['style', key, sub];
  if (!ctx.locks.isLocked(path)) return true;
  reject(
    ctx,
    'LOCKED_PROPERTY',
    `${path.join('.')} is locked and cannot be overridden here`,
    sub === undefined ? base : appendPointer(base, key),
    sub === undefined ? key : sub,
  );
  return false;
}

function finiteNumber(value: number | undefined): number | undefined {
  return value !== undefined && Number.isFinite(value) ? value : undefined;
}

const BORDER_SIDES = ['top', 'end', 'bottom', 'start'] as const;

export function resolveBorderLine(
  value: BorderSide,
  ctx: StyleContext,
  pointer: string,
): ResolvedBorderSide | undefined {
  const line = borderLineAt(value, ctx, pointer, () => true);
  return Object.keys(line).length > 0 ? line : undefined;
}

function borderLineAt(
  value: BorderSide,
  ctx: StyleContext,
  pointer: string,
  allowed: (key: string) => boolean,
): Mutable<ResolvedBorderSide> {
  const line: Mutable<ResolvedBorderSide> = {};
  if (value.width !== undefined && allowed('width')) {
    const width = finiteNumber(value.width);
    if (width !== undefined) line.width = width;
  }
  if (value.color !== undefined && allowed('color')) {
    const color = colorAt(value.color, ctx, pointer, 'color');
    if (color !== undefined) line.color = color;
  }
  if (value.style !== undefined && allowed('style')) line.style = value.style;
  return line;
}

export function resolveStyleLayer(layer: Style, ctx: StyleContext, pointer: string): ResolvedStyle {
  const out: Mutable<ResolvedStyle> = {};
  const allowed = (key: string): boolean => permitted(ctx, pointer, key);

  if (layer.fontSize !== undefined && allowed('fontSize')) {
    const value = fontSizeAt(layer.fontSize, ctx, pointer, 'fontSize');
    if (value !== undefined) out.fontSize = value;
  }
  if (layer.fontWeight !== undefined && allowed('fontWeight')) out.fontWeight = layer.fontWeight;
  if (layer.fontStyle !== undefined && allowed('fontStyle')) out.fontStyle = layer.fontStyle;
  if (layer.fontFamily !== undefined && allowed('fontFamily')) {
    const value = fontFamilyAt(layer.fontFamily, ctx, pointer, 'fontFamily');
    if (value !== undefined) out.fontFamily = value;
  }
  if (layer.color !== undefined && allowed('color')) {
    const value = colorAt(layer.color, ctx, pointer, 'color');
    if (value !== undefined) out.color = value;
  }
  if (layer.background !== undefined && allowed('background')) {
    const value = colorAt(layer.background, ctx, pointer, 'background');
    if (value !== undefined) out.background = value;
  }
  if (layer.textAlign !== undefined && allowed('textAlign')) out.textAlign = layer.textAlign;
  if (layer.lineHeight !== undefined && allowed('lineHeight')) {
    const value = finiteNumber(layer.lineHeight);
    if (value !== undefined) out.lineHeight = value;
  }
  if (layer.letterSpacing !== undefined && allowed('letterSpacing')) {
    const value = finiteNumber(layer.letterSpacing);
    if (value !== undefined) out.letterSpacing = value;
  }
  if (layer.padding !== undefined && allowed('padding')) {
    const value = normalizeSpacing(layer.padding);
    if (value !== undefined) out.padding = value;
    else
      reject(ctx, 'INVALID_STYLE_VALUE', 'padding must be one to four numbers', pointer, 'padding');
  }
  if (layer.margin !== undefined && allowed('margin')) {
    const value = normalizeSpacing(layer.margin);
    if (value !== undefined) out.margin = value;
    else
      reject(ctx, 'INVALID_STYLE_VALUE', 'margin must be one to four numbers', pointer, 'margin');
  }
  if (layer.border !== undefined && allowed('border')) {
    const borderPointer = pointerOf(pointer, 'border');
    const sub = (key: string): boolean => permitted(ctx, pointer, 'border', key);
    const border: Mutable<ResolvedBorder> = borderLineAt(layer.border, ctx, borderPointer, sub);
    if (layer.border.radius !== undefined && sub('radius')) {
      const value = finiteNumber(layer.border.radius);
      if (value !== undefined) border.radius = value;
    }
    for (const side of BORDER_SIDES) {
      const value = layer.border[side];
      if (value === undefined || !sub(side)) continue;
      const resolved = borderLineAt(value, ctx, pointerOf(borderPointer, side), () => true);
      if (Object.keys(resolved).length > 0) border[side] = resolved;
    }
    if (Object.keys(border).length > 0) out.border = border;
  }
  if (layer.opacity !== undefined && allowed('opacity')) {
    const value = finiteNumber(layer.opacity);
    if (value !== undefined) out.opacity = value;
  }
  if (layer.direction !== undefined && allowed('direction')) out.direction = layer.direction;
  if (layer.whiteSpace !== undefined && allowed('whiteSpace')) out.whiteSpace = layer.whiteSpace;
  if (layer.overflowWrap !== undefined && allowed('overflowWrap'))
    out.overflowWrap = layer.overflowWrap;
  if (layer.textDecoration !== undefined && allowed('textDecoration')) {
    out.textDecoration = layer.textDecoration;
  }
  return out;
}

export function mergeResolved(base: ResolvedStyle, overlay: ResolvedStyle): ResolvedStyle {
  const merged: Mutable<ResolvedStyle> = { ...base, ...overlay };
  if (base.border !== undefined && overlay.border !== undefined) {
    const border: Mutable<ResolvedBorder> = { ...base.border, ...overlay.border };
    for (const side of BORDER_SIDES) {
      const under = base.border[side];
      const over = overlay.border[side];
      if (under !== undefined && over !== undefined) border[side] = { ...under, ...over };
    }
    merged.border = border;
  }
  return merged;
}

export function freezeStyle(style: ResolvedStyle): ResolvedStyle {
  if (style.padding !== undefined) Object.freeze(style.padding);
  if (style.margin !== undefined) Object.freeze(style.margin);
  if (style.border !== undefined) {
    for (const side of BORDER_SIDES) Object.freeze(style.border[side]);
    Object.freeze(style.border);
  }
  return Object.freeze(style);
}

export interface StyledNode {
  readonly style?: Style | undefined;
  readonly styleRef?: string | undefined;
  readonly styleWhen?: readonly StyleWhen[] | undefined;
}

export interface StyleResolution {
  readonly style: ResolvedStyle;
  readonly diagnostics: readonly Diagnostic[];
}

export type ConditionEvaluator = (condition: Expr, pointer: string) => boolean;

export interface StyleResolver {
  resolve(
    node: StyledNode,
    pointer: string,
    evaluate: ConditionEvaluator,
    inherited?: ResolvedStyle,
  ): StyleResolution;
}

const INHERITED_KEYS = [
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fontFamily',
  'color',
  'textAlign',
  'lineHeight',
  'letterSpacing',
  'direction',
  'whiteSpace',
  'overflowWrap',
  'textDecoration',
] as const satisfies readonly (keyof ResolvedStyle)[];

const inheritedByStyle = new WeakMap<ResolvedStyle, ResolvedStyle>();

export function inheritedStyleOf(style: ResolvedStyle): ResolvedStyle {
  const known = inheritedByStyle.get(style);
  if (known !== undefined) return known;
  const picked: Mutable<ResolvedStyle> = {};
  for (const key of INHERITED_KEYS) {
    const value = style[key];
    if (value !== undefined) Object.assign(picked, { [key]: value });
  }
  const result = Object.freeze(picked);
  inheritedByStyle.set(style, result);
  return result;
}

export function mergeInherited(
  outer: ResolvedStyle | undefined,
  layer: ResolvedStyle | undefined,
): ResolvedStyle | undefined {
  if (layer === undefined) return outer;
  const added = inheritedStyleOf(layer);
  if (Object.keys(added).length === 0) return outer;
  return outer === undefined ? added : Object.freeze({ ...outer, ...added });
}

interface ResolutionCaches {
  readonly byNode: WeakMap<StyledNode, StyleResolution>;
  readonly byReference: Map<string, StyleResolution>;
}

const NO_DIAGNOSTICS: readonly Diagnostic[] = Object.freeze([]);

export function createStyleResolver(scope: ConfigScope): StyleResolver {
  const noBase: ResolutionCaches = { byNode: new WeakMap(), byReference: new Map() };
  const perBase = new WeakMap<ResolvedStyle, ResolutionCaches>();
  const cachesFor = (inherited: ResolvedStyle | undefined): ResolutionCaches => {
    if (inherited === undefined) return noBase;
    let caches = perBase.get(inherited);
    if (caches === undefined) {
      caches = { byNode: new WeakMap(), byReference: new Map() };
      perBase.set(inherited, caches);
    }
    return caches;
  };
  const named = new Map<string, StyleResolution>();
  const reported = new Set<string>();

  const resolveNamed = (name: string): StyleResolution | undefined => {
    const cached = named.get(name);
    if (cached !== undefined) return cached;
    if (!Object.hasOwn(scope.styles, name)) return undefined;
    const entry = scope.styles[name];
    if (entry === undefined) return undefined;
    const diagnostics: Diagnostic[] = [];
    const style = freezeStyle(
      resolveStyleLayer(
        entry.style,
        { tokens: scope.tokens, locks: scope.locks, enforceLocks: entry.enforceLocks, diagnostics },
        entry.pointer,
      ),
    );
    const resolution: StyleResolution = { style, diagnostics };
    named.set(name, resolution);
    return resolution;
  };

  const quiet = (style: ResolvedStyle): StyleResolution => ({ style, diagnostics: NO_DIAGNOSTICS });

  return {
    resolve(
      node: StyledNode,
      pointer: string,
      evaluate: ConditionEvaluator,
      inherited?: ResolvedStyle,
    ): StyleResolution {
      const { byNode, byReference } = cachesFor(inherited);
      const hasConditions = node.styleWhen !== undefined && node.styleWhen.length > 0;
      const reference = !hasConditions && node.style === undefined ? node.styleRef : undefined;
      if (!hasConditions) {
        const hit = byNode.get(node);
        if (hit !== undefined) return hit;
        if (reference !== undefined) {
          const shared = byReference.get(reference);
          if (shared !== undefined) {
            byNode.set(node, shared);
            return shared;
          }
        }
      }
      const diagnostics: Diagnostic[] = [];
      let style = inherited === undefined ? scope.style : mergeResolved(scope.style, inherited);
      let missingReference = false;
      if (node.styleRef !== undefined) {
        const resolution = resolveNamed(node.styleRef);
        if (resolution === undefined) {
          missingReference = true;
          diagnostics.push(
            createDiagnostic(
              'UNKNOWN_STYLE',
              'warning',
              `unknown named style "${node.styleRef}"`,
              appendPointer(pointer, 'styleRef'),
            ),
          );
        } else {
          style = mergeResolved(style, resolution.style);
          if (!reported.has(node.styleRef)) {
            reported.add(node.styleRef);
            for (const d of resolution.diagnostics) diagnostics.push(d);
          }
        }
      }
      const ctx: StyleContext = {
        tokens: scope.tokens,
        locks: scope.locks,
        enforceLocks: true,
        diagnostics,
      };
      if (node.style !== undefined) {
        style = mergeResolved(
          style,
          resolveStyleLayer(node.style, ctx, appendPointer(pointer, 'style')),
        );
      }
      if (node.styleWhen !== undefined) {
        node.styleWhen.forEach((entry, index) => {
          const entryPointer = appendPointer(appendPointer(pointer, 'styleWhen'), index);
          if (evaluate(entry.when, appendPointer(entryPointer, 'when'))) {
            style = mergeResolved(
              style,
              resolveStyleLayer(entry.style, ctx, appendPointer(entryPointer, 'style')),
            );
          }
        });
      }
      const finalStyle = style === scope.style ? style : freezeStyle(style);
      const resolution: StyleResolution = {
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
