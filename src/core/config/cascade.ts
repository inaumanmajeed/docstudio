import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { hashValue } from '../hash.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { appendPointer } from '../pointer.js';
import type { SectionConfig, Style, TemplateConfig } from '../template/types.js';
import { ENGINE_DEFAULTS } from './defaults.js';
import { compileLocks, type LockSet } from './locks.js';
import {
  freezeStyle,
  mergeResolved,
  normalizeSpacing,
  resolveColorValue,
  resolveStyleLayer,
  type StyleContext,
} from './styles.js';
import type {
  ApplicationConfig,
  ConfigScope,
  EffectiveConfig,
  EffectivePage,
  NamedStyle,
  ResolvedStyle,
  SpacingBox,
  TokenMap,
} from './types.js';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export interface ConfigLayers {
  readonly application?: ApplicationConfig | undefined;
  readonly template?:
    | {
        readonly config?: TemplateConfig | undefined;
        readonly styles?: Readonly<Record<string, Style>> | undefined;
      }
    | undefined;
}

export interface ConfigResolution {
  readonly config: EffectiveConfig;
  readonly scope: ConfigScope;
  readonly hash: string | undefined;
  readonly diagnostics: readonly Diagnostic[];
}

function emptyMap<T>(): Record<string, T> {
  const map: Record<string, T> = {};
  Object.setPrototypeOf(map, null);
  return map;
}

function lockedWarning(path: string, pointer: string): Diagnostic {
  return createDiagnostic(
    'LOCKED_PROPERTY',
    'warning',
    `${path} is locked and cannot be overridden here`,
    pointer,
  );
}

export function resolveConfig(
  layers: ConfigLayers,
  limits: Limits = DEFAULT_LIMITS,
): ConfigResolution {
  const diagnostics: Diagnostic[] = [];
  const application = layers.application;
  const template = layers.template;
  const compiled = compileLocks(application?.locks, '/application/locks');
  const locks = compiled.locks;
  for (const d of compiled.diagnostics) diagnostics.push(d);

  const takeTemplate = (path: readonly string[], pointer: string): boolean => {
    if (!locks.isLocked(path)) return true;
    diagnostics.push(lockedWarning(path.join('.'), pointer));
    return false;
  };

  const pageApp = application?.page;
  const pageTpl = template?.config?.page;
  const pick = <K extends keyof NonNullable<typeof pageApp>>(key: K) => {
    let value = pageApp?.[key];
    const own = pageTpl?.[key];
    if (own !== undefined && takeTemplate(['page', key], `/config/page/${key}`)) value = own;
    return value;
  };

  const tokens = emptyMap<string | number>();
  for (const [name, value] of Object.entries(application?.tokens ?? {})) tokens[name] = value;

  let theme = application?.theme;
  const templateTheme = template?.config?.theme;
  if (templateTheme !== undefined && takeTemplate(['theme'], '/config/theme'))
    theme = templateTheme;
  if (theme !== undefined) {
    const themes = application?.themes;
    if (themes !== undefined && Object.hasOwn(themes, theme)) {
      for (const [name, value] of Object.entries(themes[theme]?.tokens ?? {})) tokens[name] = value;
    } else {
      diagnostics.push(
        createDiagnostic(
          'UNKNOWN_THEME',
          'warning',
          `unknown theme "${theme}"`,
          templateTheme === theme ? '/config/theme' : '/application/theme',
        ),
      );
    }
  }
  for (const [name, value] of Object.entries(template?.config?.tokens ?? {})) {
    if (takeTemplate(['tokens', name], appendPointer('/config/tokens', name))) tokens[name] = value;
  }
  Object.freeze(tokens);

  const styleCtx: StyleContext = { tokens, locks, enforceLocks: false, diagnostics };
  const direction = pick('direction') ?? ENGINE_DEFAULTS.page.direction;
  let base = resolveStyleLayer(ENGINE_DEFAULTS.style, styleCtx, '/engine/style');
  if (application?.style !== undefined) {
    base = mergeResolved(
      base,
      resolveStyleLayer(application.style, styleCtx, '/application/style'),
    );
  }
  base = freezeStyle(mergeResolved({ direction }, base));

  const margins: SpacingBox = normalizeSpacing(pick('margins') ?? ENGINE_DEFAULTS.page.margins) ?? [
    15, 15, 15, 15,
  ];
  const backgroundValue = pick('background');
  const background =
    backgroundValue === undefined
      ? undefined
      : resolveColorValue(backgroundValue, styleCtx, '/config/page/background');
  const page: Mutable<EffectivePage> = {
    size: pick('size') ?? ENGINE_DEFAULTS.page.size,
    orientation: pick('orientation') ?? ENGINE_DEFAULTS.page.orientation,
    margins: Object.freeze(margins),
    direction,
    mode: pick('mode') ?? ENGINE_DEFAULTS.page.mode,
  };
  if (background !== undefined) page.background = background;

  let locale = application?.locale ?? ENGINE_DEFAULTS.locale;
  let localePointer = '/application/locale';
  const templateLocale = template?.config?.locale;
  if (templateLocale !== undefined && takeTemplate(['locale'], '/config/locale')) {
    locale = templateLocale;
    localePointer = '/config/locale';
  }
  if (!isUsableLocale(locale)) {
    diagnostics.push(
      createDiagnostic(
        'SCHEMA_VIOLATION',
        'warning',
        `"${locale}" is not a valid language tag; "${ENGINE_DEFAULTS.locale}" is used`,
        localePointer,
      ),
    );
    locale = ENGINE_DEFAULTS.locale;
  }
  let missingData = application?.missingData ?? ENGINE_DEFAULTS.missingData;
  const templateMissing = template?.config?.missingData;
  if (templateMissing !== undefined && takeTemplate(['missingData'], '/config/missingData')) {
    missingData = templateMissing;
  }

  const styles = emptyMap<Style>();
  const scopeStyles = emptyMap<NamedStyle>();
  for (const [name, style] of Object.entries(application?.styles ?? {})) {
    styles[name] = style;
    scopeStyles[name] = {
      style,
      enforceLocks: false,
      pointer: appendPointer('/application/styles', name),
    };
  }
  for (const [name, style] of Object.entries(template?.styles ?? {})) {
    if (takeTemplate(['styles', name], appendPointer('/styles', name))) {
      styles[name] = style;
      scopeStyles[name] = { style, enforceLocks: true, pointer: appendPointer('/styles', name) };
    }
  }
  Object.freeze(styles);
  Object.freeze(scopeStyles);

  const config: Mutable<EffectiveConfig> = {
    page: Object.freeze(page),
    locale,
    missingData,
    tokens,
    style: base,
    styles,
  };
  if (theme !== undefined) config.theme = theme;
  Object.freeze(config);
  const hash = hashValue(config, limits);
  const scope: ConfigScope = Object.freeze({ tokens, style: base, styles: scopeStyles, locks });
  return {
    config,
    scope,
    hash: hash.ok ? hash.hash : undefined,
    diagnostics: [...diagnostics, ...(hash.ok ? [] : hash.diagnostics)],
  };
}

function isUsableLocale(locale: string): boolean {
  try {
    Intl.getCanonicalLocales(locale);
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export interface SectionEntry {
  readonly scope: ConfigScope;
  readonly diagnostics: readonly Diagnostic[];
  readonly layer?: ResolvedStyle;
}

export function enterSection(
  scope: ConfigScope,
  config: SectionConfig | undefined,
  pointer: string,
): SectionEntry {
  if (config === undefined) return { scope, diagnostics: [] };
  const diagnostics: Diagnostic[] = [];
  let tokens: TokenMap = scope.tokens;
  if (config.tokens !== undefined) {
    const child = emptyMap<string | number>();
    for (const [name, value] of Object.entries(scope.tokens)) child[name] = value;
    for (const [name, value] of Object.entries(config.tokens)) {
      const path = ['tokens', name] as const;
      if (scope.locks.isLocked(path)) {
        diagnostics.push(
          lockedWarning(path.join('.'), appendPointer(appendPointer(pointer, 'tokens'), name)),
        );
      } else {
        child[name] = value;
      }
    }
    tokens = Object.freeze(child);
  }
  const ctx: StyleContext = { tokens, locks: scope.locks, enforceLocks: true, diagnostics };
  let style = scope.style;
  let resolvedLayer: ResolvedStyle | undefined;
  const layer: Mutable<Style> = { ...(config.style ?? {}) };
  if (config.direction !== undefined) {
    if (scope.locks.isLocked(['page', 'direction'])) {
      diagnostics.push(lockedWarning('page.direction', appendPointer(pointer, 'direction')));
    } else {
      layer.direction = config.direction;
    }
  }
  if (Object.keys(layer).length > 0) {
    resolvedLayer = freezeStyle(resolveStyleLayer(layer, ctx, appendPointer(pointer, 'style')));
    style = freezeStyle(mergeResolved(style, resolvedLayer));
  }
  return {
    scope: Object.freeze({ tokens, style, styles: scope.styles, locks: scope.locks }),
    diagnostics,
    ...(resolvedLayer === undefined ? {} : { layer: resolvedLayer }),
  };
}

export type { LockSet };
