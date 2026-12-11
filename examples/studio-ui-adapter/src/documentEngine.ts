import { compile, type CompileOptions, type Diagnostic } from '../../../src/core/index.js';
import {
  createIconRegistry,
  type IconNodeData,
  type IconRegistry,
} from '../../../src/render/index.js';
import {
  renderDocument,
  type RenderDocumentOptions,
  type RenderedDocument,
} from '../../../src/document.js';

export type {
  CompileOptions,
  Diagnostic,
  IconNodeData,
  IconRegistry,
  RenderDocumentOptions,
  RenderedDocument,
};

export interface TemplateValidation {
  readonly ok: boolean;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly diagnostics: readonly Diagnostic[];
}

export function validateTemplate(template: unknown, data: unknown): TemplateValidation {
  const result = compile({ template, data });
  const errorCount = result.diagnostics.filter((entry) => entry.severity === 'error').length;
  const warningCount = result.diagnostics.filter((entry) => entry.severity === 'warning').length;
  return {
    ok: result.tree !== undefined && errorCount === 0,
    errorCount,
    warningCount,
    diagnostics: result.diagnostics,
  };
}

export function renderPreview(
  template: unknown,
  data: unknown,
  options?: RenderDocumentOptions,
): RenderedDocument {
  return renderDocument(template, data, options);
}

export function createHostIconRegistry(icons: Readonly<Record<string, IconNodeData>> = {}): {
  readonly registry: IconRegistry;
  readonly rejections: readonly { readonly name: string; readonly diagnostic: Diagnostic }[];
} {
  const registry = createIconRegistry();
  const rejections: { readonly name: string; readonly diagnostic: Diagnostic }[] = [];
  for (const [name, icon] of Object.entries(icons)) {
    const diagnostic = registry.register(name, icon);
    if (diagnostic !== undefined) rejections.push({ name, diagnostic });
  }
  return { registry, rejections };
}
