import { fontFaceCss } from '../lib/fonts.js';

const WORDS = [
  'assessment',
  'quarterly',
  'balance',
  'schedule',
  'reference',
  'material',
  'allocation',
  'summary',
  'variance',
  'forecast',
  'approval',
  'delivery',
  'inventory',
  'adjustment',
  'statement',
  'obligation',
];

function sentence(seed: number, words: number): string {
  const out: string[] = [];
  for (let i = 0; i < words; i += 1) out.push(WORDS[(seed * 7 + i * 3) % WORDS.length] ?? 'word');
  return out.join(' ');
}

export interface G1Options {
  readonly rows: number;
  readonly hugeRowIndex: number | null;
}

export const HEADER_TEXT = 'DocStudio Validation Report';
export const KEEP_BLOCKS = 8;

export function buildDocument(options: G1Options): string {
  const keep = Array.from({ length: KEEP_BLOCKS }, (_, k) => {
    const lines = Array.from(
      { length: 9 + (k % 3) * 2 },
      (_, l) => `<p>${sentence(k * 11 + l, 14)}.</p>`,
    ).join('');
    return `<section class="keep"><h3>KEEP-${String(k)}-START Block ${String(k)}</h3>${lines}<p class="sig">KEEP-${String(k)}-END signature line</p></section>`;
  }).join('');

  const rows = Array.from({ length: options.rows }, (_, i) => {
    const id = `R-${String(i + 1).padStart(4, '0')}`;
    const isHuge = options.hugeRowIndex === i;
    const isLong = !isHuge && i % 37 === 5;
    const words = isHuge ? 900 : isLong ? 70 : 8;
    const description = `${sentence(i, words)} ~${String(i + 1)}~`;
    return `<tr><td>${id}</td><td>Item ${String(i + 1)}</td><td>${description}</td><td class="n">${String((i % 9) + 1)}</td><td class="n">${((i * 37.31) % 1000).toFixed(2)}</td></tr>`;
  }).join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaceCss(['DS Sans'])}
@page { size: A4; margin: 22mm 15mm 18mm 15mm; }
html { font-family: 'DS Sans', sans-serif; font-size: 10pt; line-height: 1.4; }
body { margin: 0; }
h1 { font-size: 18pt; margin: 0 0 4mm; }
h2 { font-size: 13pt; margin: 6mm 0 3mm; }
h3 { font-size: 11pt; margin: 0 0 2mm; }
p { margin: 0 0 2mm; }
.keep { break-inside: avoid; border: 0.3mm solid #444; padding: 3mm; margin: 0 0 5mm; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
thead { display: table-header-group; }
th, td { border: 0.2mm solid #888; padding: 1.2mm 1.6mm; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
th { background: #e8e8e8; }
tr { break-inside: avoid; }
td.n, th.n { text-align: right; }
col.c1 { width: 16%; } col.c2 { width: 16%; } col.c3 { width: 44%; } col.c4 { width: 10%; } col.c5 { width: 14%; }
.appendix { break-before: page; }
</style></head><body>
<h1>Quarterly Operations Report</h1>
<p>${sentence(1, 60)}.</p>
<h2>Summary blocks</h2>
${keep}
<h2>Detail table</h2>
<table><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"></colgroup>
<thead><tr><th>Ref</th><th>Item</th><th>Description</th><th class="n">Qty</th><th class="n">Amount</th></tr></thead>
<tbody>${rows}</tbody></table>
<h2 class="appendix">APPENDIX-START</h2>
<p>${sentence(3, 40)}.</p>
</body></html>`;
}

export const HEADER_TEMPLATE = `<style>${fontFaceCss(['DS Sans'])}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;padding:0 15mm;display:flex;justify-content:space-between;color:#333"><span>${HEADER_TEXT}</span><span>Confidential</span></div>`;

export const FOOTER_TEMPLATE = `<style>${fontFaceCss(['DS Sans'])}</style><div style="font-family:'DS Sans',sans-serif;font-size:8pt;width:100%;padding:0 15mm;text-align:center;color:#333">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`;
