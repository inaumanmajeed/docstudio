import { compile, type CompileOptions, type Diagnostic } from './core/index.js';
import { render, type RenderOptions, type RenderTarget } from './render/index.js';

export interface RenderDocumentOptions {
  readonly target?: RenderTarget;
  readonly title?: string;
  readonly lang?: string;
  readonly assets?: RenderOptions['assets'];
  readonly maxImageBytes?: number;
  readonly fonts?: RenderOptions['fonts'];
  readonly icons?: RenderOptions['icons'];
  readonly compile?: Omit<CompileOptions, 'template' | 'data'>;
}

export interface RenderedDocument {
  readonly ok: boolean;
  readonly html: string;
  readonly diagnostics: readonly Diagnostic[];
}

export function renderDocument(
  template: unknown,
  data: unknown,
  options: RenderDocumentOptions = {},
): RenderedDocument {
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
    ...(options.icons === undefined ? {} : { icons: options.icons }),
  });
  const diagnostics = [...compiled.diagnostics, ...rendered.diagnostics];
  return {
    ok: !diagnostics.some((entry) => entry.severity === 'error'),
    html: rendered.html,
    diagnostics,
  };
}
