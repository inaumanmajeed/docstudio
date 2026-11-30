import { compile, } from '../core/index.js';
import { render } from '../render/index.js';
const EMPTY_PAGE = '<!doctype html><html><head><meta charset="utf-8"><title></title></head><body></body></html>';
export const PREVIEW_INSTANCE = 'preview';
export const PREVIEW_NAME = 'previewComponent';
export const PREVIEW_VERSION = '1.0.0';
const PREVIEW_REF = `${PREVIEW_NAME}@${PREVIEW_VERSION}`;
function previewHost(sampleProps) {
    const props = {};
    if (typeof sampleProps === 'object' && sampleProps !== null && !Array.isArray(sampleProps)) {
        for (const [key, value] of Object.entries(sampleProps)) {
            if (value === null || ['string', 'number', 'boolean'].includes(typeof value))
                props[key] = value;
        }
    }
    return {
        schemaVersion: '1.0.0',
        imports: [{ alias: PREVIEW_INSTANCE, ref: PREVIEW_REF }],
        body: [{ id: PREVIEW_INSTANCE, type: 'component', ref: PREVIEW_REF, props }],
    };
}
function previewStore(document, inner) {
    return {
        get(name, version) {
            if (name === PREVIEW_NAME && version === PREVIEW_VERSION)
                return { template: document };
            return inner?.get(name, version);
        },
    };
}
const CANVAS_CHROME = '<style data-designer-canvas>html{background:none!important;overflow:hidden!important}body{padding:0!important}.ds-sheet{box-shadow:none!important}</style>';
function withCanvasChrome(html) {
    const at = html.indexOf('</head>');
    return at < 0 ? html : `${html.slice(0, at)}${CANVAS_CHROME}${html.slice(at)}`;
}
function runPipeline(input) {
    const compiled = compile({
        template: input.template,
        data: input.data,
        ...(input.registry === undefined ? {} : { registry: input.registry }),
        ...(input.formatters === undefined ? {} : { formatters: input.formatters }),
        ...(input.limits === undefined ? {} : { limits: input.limits }),
        ...(input.components === undefined ? {} : { components: input.components }),
        ...(input.migrations === undefined ? {} : { migrations: input.migrations }),
    });
    if (compiled.tree === undefined) {
        return { html: undefined, compiledOk: false, diagnostics: compiled.diagnostics };
    }
    const rendered = render(compiled.tree, {
        target: input.target,
        ...(input.lang === undefined ? {} : { lang: input.lang }),
    });
    return {
        html: rendered.html,
        compiledOk: compiled.ok,
        diagnostics: [...compiled.diagnostics, ...rendered.diagnostics],
    };
}
export function buildCanvasHtml(input) {
    if (input.template === undefined)
        return { html: EMPTY_PAGE, ok: false, diagnostics: [] };
    const componentDocument = input.componentDocument;
    const result = runPipeline({
        template: componentDocument === undefined ? input.template : previewHost(input.sampleProps),
        data: input.data ?? {},
        target: input.target,
        ...(input.registry === undefined ? {} : { registry: input.registry }),
        ...(input.formatters === undefined ? {} : { formatters: input.formatters }),
        ...(input.limits === undefined ? {} : { limits: input.limits }),
        ...(componentDocument === undefined
            ? input.components === undefined
                ? {}
                : { components: input.components }
            : { components: previewStore(componentDocument, input.components) }),
        ...(input.migrations === undefined ? {} : { migrations: input.migrations }),
        ...(input.lang === undefined ? {} : { lang: input.lang }),
    });
    if (result.html === undefined) {
        return { html: EMPTY_PAGE, ok: false, diagnostics: result.diagnostics };
    }
    return {
        html: withCanvasChrome(result.html),
        ok: result.compiledOk,
        diagnostics: result.diagnostics,
    };
}
export function buildDocumentOutput(template, data, options) {
    const result = runPipeline({ template, data, target: 'print', ...options });
    if (result.html === undefined)
        return { ok: false, html: '', diagnostics: result.diagnostics };
    return {
        ok: !result.diagnostics.some((entry) => entry.severity === 'error'),
        html: result.html,
        diagnostics: result.diagnostics,
    };
}
export const FRAME_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:";
