import { compile } from './core/index.js';
import { render } from './render/index.js';
export function renderDocument(template, data, options = {}) {
    const compiled = compile({ ...options.compile, template, data });
    if (compiled.tree === undefined) {
        return { ok: false, html: '', diagnostics: compiled.diagnostics };
    }
    const rendered = render(compiled.tree, {
        target: options.target ?? 'print',
        ...(options.title === undefined ? {} : { title: options.title }),
        ...(options.lang === undefined ? {} : { lang: options.lang }),
        ...(options.assets === undefined ? {} : { assets: options.assets }),
        ...(options.maxImageBytes === undefined ? {} : { maxImageBytes: options.maxImageBytes }),
        ...(options.fonts === undefined ? {} : { fonts: options.fonts }),
    });
    const diagnostics = [...compiled.diagnostics, ...rendered.diagnostics];
    return {
        ok: !diagnostics.some((entry) => entry.severity === 'error'),
        html: rendered.html,
        diagnostics,
    };
}
