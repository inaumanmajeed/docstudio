import { createDiagnostic } from '../diagnostics.js';
import { hashValue } from '../hash.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { appendPointer } from '../pointer.js';
import { ENGINE_DEFAULTS } from './defaults.js';
import { compileLocks } from './locks.js';
import { freezeStyle, mergeResolved, normalizeSpacing, resolveColorValue, resolveStyleLayer, } from './styles.js';
function emptyMap() {
    const map = {};
    Object.setPrototypeOf(map, null);
    return map;
}
function lockedWarning(path, pointer) {
    return createDiagnostic('LOCKED_PROPERTY', 'warning', `${path} is locked and cannot be overridden here`, pointer);
}
export function resolveConfig(layers, limits = DEFAULT_LIMITS) {
    const diagnostics = [];
    const application = layers.application;
    const template = layers.template;
    const compiled = compileLocks(application?.locks, '/application/locks');
    const locks = compiled.locks;
    for (const d of compiled.diagnostics)
        diagnostics.push(d);
    const takeTemplate = (path, pointer) => {
        if (!locks.isLocked(path))
            return true;
        diagnostics.push(lockedWarning(path.join('.'), pointer));
        return false;
    };
    const pageApp = application?.page;
    const pageTpl = template?.config?.page;
    const pick = (key) => {
        let value = pageApp?.[key];
        const own = pageTpl?.[key];
        if (own !== undefined && takeTemplate(['page', key], `/config/page/${key}`))
            value = own;
        return value;
    };
    const tokens = emptyMap();
    for (const [name, value] of Object.entries(application?.tokens ?? {}))
        tokens[name] = value;
    let theme = application?.theme;
    const templateTheme = template?.config?.theme;
    if (templateTheme !== undefined && takeTemplate(['theme'], '/config/theme'))
        theme = templateTheme;
    if (theme !== undefined) {
        const themes = application?.themes;
        if (themes !== undefined && Object.hasOwn(themes, theme)) {
            for (const [name, value] of Object.entries(themes[theme]?.tokens ?? {}))
                tokens[name] = value;
        }
        else {
            diagnostics.push(createDiagnostic('UNKNOWN_THEME', 'warning', `unknown theme "${theme}"`, templateTheme === theme ? '/config/theme' : '/application/theme'));
        }
    }
    for (const [name, value] of Object.entries(template?.config?.tokens ?? {})) {
        if (takeTemplate(['tokens', name], appendPointer('/config/tokens', name)))
            tokens[name] = value;
    }
    Object.freeze(tokens);
    const styleCtx = { tokens, locks, enforceLocks: false, diagnostics };
    const direction = pick('direction') ?? ENGINE_DEFAULTS.page.direction;
    let base = resolveStyleLayer(ENGINE_DEFAULTS.style, styleCtx, '/engine/style');
    if (application?.style !== undefined) {
        base = mergeResolved(base, resolveStyleLayer(application.style, styleCtx, '/application/style'));
    }
    base = freezeStyle(mergeResolved({ direction }, base));
    const margins = normalizeSpacing(pick('margins') ?? ENGINE_DEFAULTS.page.margins) ?? [
        15, 15, 15, 15,
    ];
    const backgroundValue = pick('background');
    const background = backgroundValue === undefined
        ? undefined
        : resolveColorValue(backgroundValue, styleCtx, '/config/page/background');
    const page = {
        size: pick('size') ?? ENGINE_DEFAULTS.page.size,
        orientation: pick('orientation') ?? ENGINE_DEFAULTS.page.orientation,
        margins: Object.freeze(margins),
        direction,
        mode: pick('mode') ?? ENGINE_DEFAULTS.page.mode,
    };
    if (background !== undefined)
        page.background = background;
    let locale = application?.locale ?? ENGINE_DEFAULTS.locale;
    const templateLocale = template?.config?.locale;
    if (templateLocale !== undefined && takeTemplate(['locale'], '/config/locale'))
        locale = templateLocale;
    let missingData = application?.missingData ?? ENGINE_DEFAULTS.missingData;
    const templateMissing = template?.config?.missingData;
    if (templateMissing !== undefined && takeTemplate(['missingData'], '/config/missingData')) {
        missingData = templateMissing;
    }
    const styles = emptyMap();
    const scopeStyles = emptyMap();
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
    const config = {
        page: Object.freeze(page),
        locale,
        missingData,
        tokens,
        style: base,
        styles,
    };
    if (theme !== undefined)
        config.theme = theme;
    Object.freeze(config);
    const hash = hashValue(config, limits);
    const scope = Object.freeze({ tokens, style: base, styles: scopeStyles, locks });
    return {
        config,
        scope,
        hash: hash.ok ? hash.hash : undefined,
        diagnostics: [...diagnostics, ...(hash.ok ? [] : hash.diagnostics)],
    };
}
export function enterSection(scope, config, pointer) {
    if (config === undefined)
        return { scope, diagnostics: [] };
    const diagnostics = [];
    let tokens = scope.tokens;
    if (config.tokens !== undefined) {
        const child = emptyMap();
        for (const [name, value] of Object.entries(scope.tokens))
            child[name] = value;
        for (const [name, value] of Object.entries(config.tokens)) {
            const path = ['tokens', name];
            if (scope.locks.isLocked(path)) {
                diagnostics.push(lockedWarning(path.join('.'), appendPointer(appendPointer(pointer, 'tokens'), name)));
            }
            else {
                child[name] = value;
            }
        }
        tokens = Object.freeze(child);
    }
    const ctx = { tokens, locks: scope.locks, enforceLocks: true, diagnostics };
    let style = scope.style;
    const layer = { ...(config.style ?? {}) };
    if (config.direction !== undefined) {
        if (scope.locks.isLocked(['page', 'direction'])) {
            diagnostics.push(lockedWarning('page.direction', appendPointer(pointer, 'direction')));
        }
        else {
            layer.direction = config.direction;
        }
    }
    if (Object.keys(layer).length > 0) {
        style = freezeStyle(mergeResolved(style, resolveStyleLayer(layer, ctx, appendPointer(pointer, 'style'))));
    }
    return {
        scope: Object.freeze({ tokens, style, styles: scope.styles, locks: scope.locks }),
        diagnostics,
    };
}
