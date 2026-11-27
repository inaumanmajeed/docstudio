import { fontFaceCss } from '../lib/fonts.js';

export const SAMPLES = {
  arabicShort: 'مرحبا بكم في تقرير العمليات',
  urduShort: 'خوش آمدید سہ ماہی رپورٹ میں',
  arabicMixed: 'رقم الفاتورة INV-1001 تبلغ 1,250.50 دولار بتاريخ 2026-11-27',
  urduMixed: 'مریض Ali Ahmed کا بل نمبر INV-1001 کل رقم 1,250.50 روپے',
  arabicLong:
    'يهدف هذا التقرير إلى عرض ملخص شامل للعمليات الربع سنوية، بما في ذلك الإيرادات والمصروفات والأرصدة المتبقية، مع بيان الفروقات الجوهرية وخطط التحسين المقترحة للفترة القادمة.',
  urduLong:
    'اس رپورٹ کا مقصد سہ ماہی کارروائیوں کا مکمل خلاصہ پیش کرنا ہے، جس میں آمدنی، اخراجات اور بقایا جات شامل ہیں، اور آئندہ مدت کے لیے تجویز کردہ بہتری کے منصوبے بھی بیان کیے گئے ہیں۔',
  arabicIndicDigits: 'الإجمالي: ٠١٢٣٤٥٦٧٨٩ (٣٫١٤) ؟',
  urduDigits: 'کل رقم: ۰۱۲۳۴۵۶۷۸۹ (۳٫۱۴) ؟',
} as const;

const TABLE_ROWS_AR = [
  ['قلم حبر', '٣', '12.50'],
  ['دفتر ملاحظات', '10', '4.75'],
  ['حقيبة ورقية', '٢', '30.00'],
];

const TABLE_ROWS_UR = [
  ['قلم', '۳', '12.50'],
  ['کاپی', '10', '4.75'],
  ['فائل', '۲', '30.00'],
];

function table(lang: string, head: string[], rows: string[][]): string {
  const th = head.map((h) => `<th>${h}</th>`).join('');
  const tr = rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
  return `<table dir="rtl" lang="${lang}"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

export function buildDocument(): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaceCss(['DS Sans', 'DS Sans Arabic', 'DS Naskh', 'DS Nastaliq'])}
@page { size: A4; margin: 18mm 20mm; }
html { font-family: 'DS Sans', sans-serif; font-size: 12pt; line-height: 1.5; }
body { margin: 0; }
h2 { font: 700 10pt 'DS Sans'; margin: 5mm 0 1.5mm; color: #555; }
.box { border: 0.2mm solid #999; padding: 2mm; }
.sans-ar { font-family: 'DS Sans Arabic', 'DS Sans', sans-serif; }
.naskh { font-family: 'DS Naskh', 'DS Sans', sans-serif; }
.nastaliq { font-family: 'DS Nastaliq', 'DS Sans', sans-serif; }
.tight { line-height: 1.4; }
.roomy { line-height: 2.2; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 0.2mm solid #888; padding: 1.5mm 2mm; text-align: start; }
th { background: #eee; }
.pb { break-before: page; }
</style></head><body>
<h2>A1 Arabic, Noto Sans Arabic, short and long</h2>
<div class="box sans-ar" dir="rtl" lang="ar" id="a1"><p>${SAMPLES.arabicShort}</p><p>${SAMPLES.arabicLong}</p></div>
<h2>A2 Arabic, Noto Naskh Arabic</h2>
<div class="box naskh" dir="rtl" lang="ar"><p>${SAMPLES.arabicShort}</p><p>${SAMPLES.arabicLong}</p></div>
<h2>U1 Urdu, Noto Naskh Arabic (initial supported Urdu font)</h2>
<div class="box naskh" dir="rtl" lang="ur"><p>${SAMPLES.urduShort}</p><p>${SAMPLES.urduLong}</p></div>
<h2>U2 Urdu, Noto Nastaliq Urdu, line-height 1.4</h2>
<div class="box nastaliq tight" dir="rtl" lang="ur"><p>${SAMPLES.urduShort}</p><p>${SAMPLES.urduLong}</p></div>
<h2>U3 Urdu, Noto Nastaliq Urdu, line-height 2.2</h2>
<div class="box nastaliq roomy" dir="rtl" lang="ur"><p>${SAMPLES.urduShort}</p><p>${SAMPLES.urduLong}</p></div>
<h2 class="pb">M1 Mixed English and Arabic, RTL paragraph</h2>
<div class="box sans-ar" dir="rtl" lang="ar"><p>${SAMPLES.arabicMixed}</p></div>
<h2>M2 Mixed English and Urdu, RTL paragraph</h2>
<div class="box naskh" dir="rtl" lang="ur"><p>${SAMPLES.urduMixed}</p></div>
<h2>M3 Mixed, LTR paragraph containing Arabic</h2>
<div class="box sans-ar" dir="ltr"><p>Invoice number: ${SAMPLES.arabicShort} (ref 2026-11-27)</p></div>
<h2>M4 Date inside an RTL paragraph, isolated versus not isolated</h2>
<div class="box sans-ar" dir="rtl" lang="ar"><p>التاريخ المعزول: <bdi dir="ltr">2031-12-05</bdi></p><p>التاريخ العادي: 2032-01-06</p></div>
<h2>N1 Digits and punctuation</h2>
<div class="box sans-ar" dir="rtl" lang="ar"><p>${SAMPLES.arabicIndicDigits}</p></div>
<div class="box naskh" dir="rtl" lang="ur"><p>${SAMPLES.urduDigits}</p></div>
<h2>T1 RTL table, Arabic</h2>
<div class="sans-ar">${table('ar', ['البند', 'الكمية', 'السعر'], TABLE_ROWS_AR)}</div>
<h2>T2 RTL table, Urdu</h2>
<div class="naskh">${table('ur', ['شے', 'مقدار', 'قیمت'], TABLE_ROWS_UR)}</div>
</body></html>`;
}
