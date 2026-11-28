import {
  compile,
  type Diagnostic,
  type FormatterRegistry,
  type Limits,
  type Registry,
  type Template,
} from '../core/index.js';
import { render, type RenderTarget } from '../render/index.js';

export interface CanvasInput {
  readonly template: Template | undefined;
  readonly data: unknown;
  readonly target: RenderTarget;
  readonly registry?: Registry;
  readonly formatters?: FormatterRegistry;
  readonly limits?: Limits;
  readonly lang?: string;
}

export interface CanvasOutput {
  readonly html: string;
  readonly ok: boolean;
  readonly diagnostics: readonly Diagnostic[];
}

const EMPTY_PAGE =
  '<!doctype html><html><head><meta charset="utf-8"><title></title></head><body></body></html>';

export function buildCanvasHtml(input: CanvasInput): CanvasOutput {
  if (input.template === undefined) return { html: EMPTY_PAGE, ok: false, diagnostics: [] };
  const compiled = compile({
    template: input.template,
    data: input.data ?? {},
    ...(input.registry === undefined ? {} : { registry: input.registry }),
    ...(input.formatters === undefined ? {} : { formatters: input.formatters }),
    ...(input.limits === undefined ? {} : { limits: input.limits }),
  });
  if (compiled.tree === undefined) {
    return { html: EMPTY_PAGE, ok: false, diagnostics: compiled.diagnostics };
  }
  const rendered = render(compiled.tree, {
    target: input.target,
    ...(input.lang === undefined ? {} : { lang: input.lang }),
  });
  return {
    html: rendered.html,
    ok: compiled.ok,
    diagnostics: [...compiled.diagnostics, ...rendered.diagnostics],
  };
}

export const FRAME_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src data:";
