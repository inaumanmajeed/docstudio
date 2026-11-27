import { fontFaceCss } from '../lib/fonts.js';

export type Target = 'screen' | 'pdf';

const WORDS = [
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
];

function words(seed: number, count: number): string {
  return Array.from(
    { length: count },
    (_, i) => WORDS[(seed * 5 + i * 3) % WORDS.length] ?? 'word',
  ).join(' ');
}

export const PARAGRAPHS = 12;

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40"><rect width="120" height="40" fill="#1d4ed8"/><circle cx="20" cy="20" r="10" fill="#fff"/><rect x="40" y="14" width="64" height="12" fill="#fff"/></svg>`;

export function buildDocument(target: Target): string {
  const paragraphs = Array.from({ length: PARAGRAPHS }, (_, n) => {
    const count = 14 + ((n * 17) % 60);
    return `<p><span>S${String(n)}</span> ${words(n, count)} <span>E${String(n)}</span></p>`;
  }).join('');
  const rows = Array.from(
    { length: 14 },
    (_, i) =>
      `<tr><td>R${String(i)}</td><td>${words(i, 3 + (i % 4))}</td><td class="n">${String((i * 13.7) % 500)}</td></tr>`,
  ).join('');
  const sheet =
    target === 'screen'
      ? '.sheet { width: 210mm; box-sizing: border-box; padding: 20mm; }'
      : '@page { size: A4; margin: 20mm; } .sheet { width: auto; padding: 0; }';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaceCss(['DS Sans', 'DS Sans Arabic'])}
html { font-family: 'DS Sans', sans-serif; font-size: 10pt; line-height: 1.4; background: #fff; }
body { margin: 0; }
${sheet}
h1 { font-size: 18pt; margin: 0 0 4mm; }
p { margin: 0 0 3mm; text-align: justify; }
.band { background: #fef3c7; border: 0.3mm solid #b45309; padding: 3mm; margin: 4mm 0; }
.rtl { font-family: 'DS Sans Arabic', sans-serif; direction: rtl; }
table { width: 100%; border-collapse: collapse; margin-top: 4mm; }
th, td { border: 0.2mm solid #888; padding: 1.2mm 1.6mm; text-align: left; }
th { background: #e5e7eb; }
td.n, th.n { text-align: right; }
img { display: block; margin-bottom: 4mm; }
</style></head><body><div class="sheet" id="sheet">
<img alt="logo" src="data:image/svg+xml;base64,${Buffer.from(LOGO).toString('base64')}" width="120" height="40">
<h1>Parity document</h1>
${paragraphs}
<div class="band rtl" lang="ar"><p>يهدف هذا التقرير إلى عرض ملخص شامل للعمليات الربع سنوية، بما في ذلك الإيرادات والمصروفات.</p></div>
<table><thead><tr><th>Ref</th><th>Item</th><th class="n">Amount</th></tr></thead><tbody>${rows}</tbody></table>
</div></body></html>`;
}
