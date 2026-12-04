import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type Status = 'SUPPORTED' | 'WORKAROUND' | 'MISSING';

export type DocumentKind = 'invoice' | 'certificate' | 'statement' | 'label' | 'receipt' | 'report';

export interface Capability {
  readonly feature: string;
  readonly status: Status;
  readonly reason: string;
  readonly source: string;
  readonly referenceFiles: number;
  readonly neededBy: readonly DocumentKind[];
}

export const CAPABILITIES: readonly Capability[] = [
  {
    feature: 'Header and footer region repeated on every page',
    status: 'SUPPORTED',
    reason:
      'page.header and page.footer repeat on every page (print: thead and tfoot; PDF: browser templates)',
    source: 'src/render/render.ts',
    referenceFiles: 11,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Per page-type header and footer rules (first, last, odd, even, not first)',
    status: 'MISSING',
    reason:
      'PageRegion has only height and children; the schema rejects a display rule (probe in run.ts)',
    source: 'src/core/template/types.ts',
    referenceFiles: 0,
    neededBy: ['invoice', 'certificate', 'statement', 'report'],
  },
  {
    feature: 'Named running section below the header, repeated on chosen pages',
    status: 'WORKAROUND',
    reason:
      'placing it inside the header region repeats it on every page; page one only means putting it in the body; no rule can pick pages',
    source: 'src/render/render.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'statement', 'report', 'receipt'],
  },
  {
    feature: 'Header and footer height derived from content',
    status: 'MISSING',
    reason: 'PageRegion.height is a required fixed millimetre value used to reserve page margins',
    source: 'src/core/template/types.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'statement', 'report'],
  },
  {
    feature: 'Page number with total pages (Page X of Y)',
    status: 'SUPPORTED',
    reason:
      'pageNumber format with {n} and {total}; verified correct on every page of the long renders',
    source: 'src/render/nodes.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Page number styles, start offset, restart, hide on first page',
    status: 'MISSING',
    reason:
      'pageNumber accepts only format; the schema rejects a numbering option; the print path also strips characters outside a Latin whitelist',
    source: 'src/render/page.ts',
    referenceFiles: 0,
    neededBy: ['statement', 'report', 'certificate'],
  },
  {
    feature: 'Right-to-left script as real text with registered fonts',
    status: 'SUPPORTED',
    reason:
      'font registry with unicodeRange; Nastaliq line height is applied automatically; text layer quality belongs to spike S2',
    source: 'src/render/fonts.ts',
    referenceFiles: 4,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Per node direction and font switch driven by data',
    status: 'SUPPORTED',
    reason: 'styleWhen with a data expression changes fontFamily and direction per line',
    source: 'src/core/template/types.ts',
    referenceFiles: 4,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Fonts for non Latin scripts shipped with the package',
    status: 'MISSING',
    reason: 'the registry is host supplied and the package ships no font data',
    source: 'src/render/fonts.ts',
    referenceFiles: 4,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Linear barcode bound to data',
    status: 'SUPPORTED',
    reason: 'barcode node: code128, code39, ean13; value up to 80 characters',
    source: 'src/render/barcode.ts',
    referenceFiles: 2,
    neededBy: ['invoice', 'label', 'receipt', 'certificate'],
  },
  {
    feature: 'QR code bound to data',
    status: 'SUPPORTED',
    reason: 'qr node, versions 1 to 10 (213 bytes), error correction M only',
    source: 'src/render/qr.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'certificate', 'label', 'receipt', 'statement'],
  },
  {
    feature: 'Choice group with a selected state (checkbox or radio look)',
    status: 'WORKAROUND',
    reason:
      'repeater over options with styleWhen styling the selected item; there is no checkbox or radio glyph node',
    source: 'src/core/template/types.ts',
    referenceFiles: 4,
    neededBy: ['report', 'certificate', 'invoice', 'label'],
  },
  {
    feature: 'Signature line and signer block',
    status: 'SUPPORTED',
    reason: 'divider or border plus text; a signature picture needs a bound image source',
    source: 'src/core/template/types.ts',
    referenceFiles: 6,
    neededBy: ['invoice', 'certificate', 'receipt', 'statement', 'report'],
  },
  {
    feature: 'Image source bound to data (per record picture, logo or signature)',
    status: 'WORKAROUND',
    reason:
      'image.src must be a fixed asset id or https URL; one slot can resolve to different bytes per render through the asset resolver; per row images are impossible',
    source: 'src/render/assets.ts',
    referenceFiles: 3,
    neededBy: ['invoice', 'certificate', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Vector icon node',
    status: 'MISSING',
    reason: 'no icon node type in NODE_TYPES; an SVG asset used as an image is the only route',
    source: 'src/core/template/types.ts',
    referenceFiles: 1,
    neededBy: ['invoice', 'label', 'report', 'statement'],
  },
  {
    feature: 'Page watermark',
    status: 'MISSING',
    reason: 'no watermark option in config.page or page furniture (probe in run.ts)',
    source: 'src/core/template/types.ts',
    referenceFiles: 1,
    neededBy: ['invoice', 'certificate', 'statement', 'receipt', 'report'],
  },
  {
    feature: 'Page background picture (letterhead, frame art)',
    status: 'MISSING',
    reason: 'config.page.background is a colour only',
    source: 'src/core/template/types.ts',
    referenceFiles: 0,
    neededBy: ['certificate', 'invoice', 'statement'],
  },
  {
    feature: 'Conditional blocks and empty list fallback',
    status: 'SUPPORTED',
    reason: 'when on any node; repeater empty and table emptyState',
    source: 'src/core/template/types.ts',
    referenceFiles: 3,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Styled run inside a paragraph (bold label then plain value)',
    status: 'MISSING',
    reason:
      'text.content is a list of expressions with no per run style; a row of text nodes changes wrapping (probe in run.ts)',
    source: 'src/core/template/types.ts',
    referenceFiles: 4,
    neededBy: ['invoice', 'certificate', 'statement', 'report', 'receipt'],
  },
  {
    feature: 'Stored formatted content (rich text from an editor)',
    status: 'MISSING',
    reason:
      'rich text is not part of the node set; the security rules call for a JSON node schema that does not exist yet',
    source: 'src/core/template/types.ts',
    referenceFiles: 1,
    neededBy: ['report', 'statement', 'invoice', 'certificate'],
  },
  {
    feature: 'Repeater over a list of plain strings',
    status: 'MISSING',
    reason:
      'the current item cannot be addressed when it is not an object; data must be reshaped (probe in run.ts)',
    source: 'src/core/expr/path.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'certificate', 'label', 'report', 'statement', 'receipt'],
  },
  {
    feature: 'Border on selected sides and vertical rules',
    status: 'MISSING',
    reason: 'Border sets width, colour, style and radius for all sides only (probe in run.ts)',
    source: 'src/core/template/types.ts',
    referenceFiles: 11,
    neededBy: ['invoice', 'statement', 'certificate', 'report', 'receipt'],
  },
  {
    feature: 'Dashed and dotted borders',
    status: 'SUPPORTED',
    reason: 'Border.style accepts solid, dashed, dotted, none',
    source: 'src/core/template/types.ts',
    referenceFiles: 1,
    neededBy: ['receipt', 'label', 'certificate'],
  },
  {
    feature: 'Table with repeating header, percent widths and row keep together',
    status: 'SUPPORTED',
    reason: 'repeatHeader, ColumnWidth percent, rowBreak avoid, footer rows',
    source: 'src/render/table.ts',
    referenceFiles: 10,
    neededBy: ['invoice', 'statement', 'receipt', 'report'],
  },
  {
    feature: 'Repeater placed directly inside a grid',
    status: 'SUPPORTED',
    reason:
      'repeated items become grid cells; verified by the two column info block of the second document',
    source: 'src/render/nodes.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Table text size and separators set once for the whole table',
    status: 'WORKAROUND',
    reason:
      'table style font size did not reach the cell text in the render; base CSS fixes a solid grey row rule; only per column style can change cell text',
    source: 'src/render/base-css.ts',
    referenceFiles: 10,
    neededBy: ['invoice', 'statement', 'receipt', 'report'],
  },
  {
    feature: 'Keep a block together and force page breaks',
    status: 'SUPPORTED',
    reason: 'NodeBase.break with before, after and inside avoid',
    source: 'src/render/common.ts',
    referenceFiles: 7,
    neededBy: ['invoice', 'certificate', 'statement', 'report', 'receipt'],
  },
  {
    feature: 'Fixed multi column layout',
    status: 'SUPPORTED',
    reason: 'grid with fr and fixed tracks, row with justify and align',
    source: 'src/core/template/types.ts',
    referenceFiles: 10,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Flowing text columns',
    status: 'MISSING',
    reason: 'no column count option on stack or section; not used by the sampled documents',
    source: 'src/core/template/types.ts',
    referenceFiles: 0,
    neededBy: ['report', 'statement'],
  },
  {
    feature: 'Text case transform',
    status: 'MISSING',
    reason:
      'Style has no textTransform; the upper function changes the data instead (probe in run.ts)',
    source: 'src/core/template/types.ts',
    referenceFiles: 0,
    neededBy: ['label', 'invoice', 'report'],
  },
  {
    feature: 'Brand colours and sizes from named tokens',
    status: 'SUPPORTED',
    reason: 'config.tokens with token references in styles',
    source: 'src/core/template/types.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'certificate', 'statement', 'label', 'receipt', 'report'],
  },
  {
    feature: 'Interchangeable header, footer and info block variants',
    status: 'WORKAROUND',
    reason:
      'components with slots and version pins can express variants; the package ships no preset set',
    source: 'src/core/composite/expand.ts',
    referenceFiles: 8,
    neededBy: ['invoice', 'statement', 'report', 'receipt'],
  },
  {
    feature: 'Long word wrapping',
    status: 'SUPPORTED',
    reason: 'style.overflowWrap anywhere replaces the custom word breaking helper',
    source: 'src/render/style-css.ts',
    referenceFiles: 3,
    neededBy: ['invoice', 'label', 'receipt', 'statement', 'report'],
  },
  {
    feature: 'Tagged PDF output',
    status: 'SUPPORTED',
    reason: 'the PDF service enables tagged output by default',
    source: 'src/server/service.ts',
    referenceFiles: 0,
    neededBy: ['invoice', 'certificate', 'statement', 'report'],
  },
];

export function verifySources(): readonly string[] {
  const root = join(import.meta.dirname, '..', '..', '..');
  const missing: string[] = [];
  for (const entry of CAPABILITIES) {
    if (!existsSync(join(root, entry.source))) missing.push(entry.source);
  }
  return missing;
}
