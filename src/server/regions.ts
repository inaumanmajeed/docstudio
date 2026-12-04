import { createDiagnostic, type Diagnostic } from '../core/index.js';
import type { PdfLayout } from '../render/index.js';

const PX_PER_MM = 96 / 25.4;
const TOLERANCE_MM = 0.5;

export function regionMeasureScript(layout: PdfLayout): string | undefined {
  if (layout.headerTemplate === undefined && layout.footerTemplate === undefined) {
    return undefined;
  }
  const header = JSON.stringify(layout.headerTemplate ?? null);
  const footer = JSON.stringify(layout.footerTemplate ?? null);
  return `(() => {
  const measure = (html) => {
    if (typeof html !== 'string') return null;
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden;width:${String(layout.width)}mm';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.append(document.createRange().createContextualFragment(html));
    document.body.append(host);
    const template = shadow.querySelector('.ds-tpl');
    let result = null;
    if (template !== null) {
      const style = getComputedStyle(template);
      result = template.scrollHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    }
    host.remove();
    return result;
  };
  return [measure(${header}), measure(${footer})];
})()`;
}

function overflow(
  name: 'header' | 'footer',
  declared: number | undefined,
  measured: unknown,
): Diagnostic | undefined {
  if (declared === undefined || typeof measured !== 'number' || !Number.isFinite(measured)) {
    return undefined;
  }
  const height = measured / PX_PER_MM;
  if (height <= declared + TOLERANCE_MM) return undefined;
  return createDiagnostic(
    'REGION_OVERFLOW',
    'warning',
    `${name} content is ${height.toFixed(1)} mm tall but the ${name} height is ${String(declared)} mm, so it overlaps the page body`,
    `/page/${name}`,
  );
}

export function regionDiagnostics(layout: PdfLayout, measured: unknown): readonly Diagnostic[] {
  if (!Array.isArray(measured)) return [];
  const found: Diagnostic[] = [];
  const header = overflow('header', layout.headerHeight, measured[0]);
  const footer = overflow('footer', layout.footerHeight, measured[1]);
  if (header !== undefined) found.push(header);
  if (footer !== undefined) found.push(footer);
  return found;
}
