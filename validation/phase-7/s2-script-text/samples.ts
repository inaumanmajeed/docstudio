import type { FontFamilyName } from '../../lib/fonts.js';

export interface Sample {
  readonly id: string;
  readonly lang: 'ar' | 'ur';
  readonly text: string;
}

export const SAMPLES: readonly Sample[] = [
  { id: 'ar-short', lang: 'ar', text: 'بسم الله الرحمن الرحيم' },
  {
    id: 'ar-paragraph',
    lang: 'ar',
    text: 'تقرير المختبر السريري للمريض. جميع النتائج ضمن المعدل الطبيعي ولا حاجة لإجراء فحوصات إضافية في الوقت الحالي، وينصح بالمتابعة بعد ستة أشهر.',
  },
  {
    id: 'ar-mixed',
    lang: 'ar',
    text: 'المريض Ahmed Khan رقم الملف 12345 تاريخ الزيارة 2026-12-04 والنتيجة 5.4 mmol/L',
  },
  { id: 'ur-short', lang: 'ur', text: 'یہ ایک آزمائشی دستاویز ہے' },
  {
    id: 'ur-long',
    lang: 'ur',
    text: 'مریض کو ہسپتال میں داخل کیا گیا اور ابتدائی معائنے کے بعد خون کے ٹیسٹ تجویز کیے گئے۔ تمام نتائج معمول کی حد میں پائے گئے اور مریض کی حالت تسلی بخش ہے۔ ڈاکٹر نے ہدایت کی ہے کہ دوا باقاعدگی سے استعمال کی جائے اور چھ ماہ بعد دوبارہ معائنہ کروایا جائے۔ مریض کو ہلکی غذا اور مناسب آرام کا مشورہ دیا گیا ہے۔ کسی بھی ہنگامی صورت میں فوری طور پر ہسپتال سے رجوع کریں۔',
  },
  {
    id: 'ur-mixed',
    lang: 'ur',
    text: 'مریض Ahmed Khan فائل نمبر 12345 تاریخ 2026-12-04 نتیجہ 5.4 mmol/L',
  },
];

export interface FontCase {
  readonly key: string;
  readonly family: string;
  readonly bundled: FontFamilyName | undefined;
  readonly lineHeight: number;
}

export const FONT_CASES: readonly FontCase[] = [
  { key: 'naskh', family: 'DS Naskh', bundled: 'DS Naskh', lineHeight: 1.8 },
  { key: 'nastaliq', family: 'DS Nastaliq', bundled: 'DS Nastaliq', lineHeight: 2.4 },
  { key: 'sansArabic', family: 'DS Sans Arabic', bundled: 'DS Sans Arabic', lineHeight: 1.8 },
  { key: 'geezaPro', family: 'Geeza Pro', bundled: undefined, lineHeight: 1.8 },
  { key: 'arial', family: 'Arial', bundled: undefined, lineHeight: 1.8 },
  { key: 'timesNewRoman', family: 'Times New Roman', bundled: undefined, lineHeight: 1.8 },
];

export interface PdfFlags {
  readonly tagged?: boolean;
  readonly outline?: boolean;
}

export interface Variant {
  readonly key: string;
  readonly css: string;
  readonly pdf: PdfFlags;
}

export const VARIANTS: readonly Variant[] = [
  { key: 'baseline', css: '', pdf: {} },
  { key: 'ligaturesNone', css: 'font-variant-ligatures:none;', pdf: {} },
  {
    key: 'featuresLigaOff',
    css: 'font-feature-settings:"liga" 0,"clig" 0,"rlig" 0,"calt" 0;',
    pdf: {},
  },
  { key: 'featuresKernOff', css: 'font-feature-settings:"kern" 0,"mark" 0,"mkmk" 0;', pdf: {} },
  { key: 'featuresLocalOff', css: 'font-feature-settings:"locl" 0,"ccmp" 0;', pdf: {} },
  { key: 'geometricPrecision', css: 'text-rendering:geometricPrecision;', pdf: {} },
  { key: 'optimizeSpeed', css: 'text-rendering:optimizeSpeed;', pdf: {} },
  { key: 'letterSpacing', css: 'letter-spacing:0.001px;', pdf: {} },
  { key: 'tagged', css: '', pdf: { tagged: true } },
  { key: 'outline', css: '', pdf: { outline: true } },
  { key: 'taggedOutline', css: '', pdf: { tagged: true, outline: true } },
  {
    key: 'combined',
    css: 'font-variant-ligatures:none;text-rendering:geometricPrecision;',
    pdf: { tagged: true },
  },
];
