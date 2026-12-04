import { renderDocument } from '../../../src/index.js';
import { record, type GateResult } from '../../lib/result.js';

const LOCALES = [
  'ar',
  'ar-EG',
  'ar-SA',
  'ur',
  'ur-PK',
  'ar-u-nu-arab',
  'ur-u-nu-arabext',
  'ar-u-nu-latn',
];

export type DigitSystem = 'latin' | 'arabic-indic' | 'extended-arabic-indic' | 'none';

export function digitSystem(text: string): DigitSystem {
  if (/[٠-٩]/u.test(text)) return 'arabic-indic';
  if (/[۰-۹]/u.test(text)) return 'extended-arabic-indic';
  if (/[0-9]/u.test(text)) return 'latin';
  return 'none';
}

export interface DigitRow {
  readonly locale: string;
  readonly number: string;
  readonly percent: string;
  readonly currency: string;
  readonly date: string;
  readonly system: DigitSystem;
}

function intlRow(locale: string): DigitRow {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(1234567.891);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' }).format(0.256);
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: 'SAR' }).format(
    1234.5,
  );
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 11, 4)),
  );
  return {
    locale,
    number,
    percent,
    currency,
    date,
    system: digitSystem(`${number}${percent}${date}`),
  };
}

function templateFor(locale: string): unknown {
  const line = (id: string, prefix: string, args: readonly unknown[]): unknown => ({
    id,
    type: 'text',
    content: [`${prefix}|`, { fn: 'format', args }],
  });
  return {
    schemaVersion: '1.0.0',
    config: { locale },
    body: [
      line('n', 'N', ['number', 1234567.891, 2]),
      line('p', 'P', ['percent', 0.256, 1]),
      line('c', 'C', ['currency', 1234.5, 'SAR']),
      line('d', 'D', ['date', '2026-12-04', 'medium']),
    ],
  };
}

function field(html: string, prefix: string): string {
  const match = new RegExp(`>${prefix}\\|<bdi>([^<]*)</bdi>`, 'u').exec(html);
  return match?.[1] ?? '';
}

export function runDigits(result: GateResult): { intl: DigitRow[]; docstudio: DigitRow[] } {
  const intl = LOCALES.map(intlRow);
  const docstudio: DigitRow[] = [];
  for (const locale of LOCALES) {
    const rendered = renderDocument(templateFor(locale), {}, { target: 'print' });
    const number = field(rendered.html, 'N');
    const percent = field(rendered.html, 'P');
    const currency = field(rendered.html, 'C');
    const date = field(rendered.html, 'D');
    docstudio.push({
      locale,
      number,
      percent,
      currency,
      date,
      system: digitSystem(`${number}${percent}${date}`),
    });
    if (!rendered.ok) {
      record(
        result,
        `docstudio renders locale ${locale}`,
        false,
        JSON.stringify(rendered.diagnostics),
      );
    }
  }
  const arabicIndicWorks =
    intl.find((row) => row.locale === 'ar-u-nu-arab')?.system === 'arabic-indic';
  const extendedWorks =
    intl.find((row) => row.locale === 'ur-u-nu-arabext')?.system === 'extended-arabic-indic';
  record(
    result,
    'runtime Intl gives Arabic-Indic digits with ar-u-nu-arab',
    arabicIndicWorks,
    intl.find((row) => row.locale === 'ar-u-nu-arab')?.number ?? '',
  );
  record(
    result,
    'runtime Intl gives extended Arabic-Indic digits with ur-u-nu-arabext',
    extendedWorks,
    intl.find((row) => row.locale === 'ur-u-nu-arabext')?.number ?? '',
  );
  for (const row of docstudio.filter((r) => r.locale === 'ar' || r.locale === 'ur')) {
    record(
      result,
      `docstudio formatters digits for locale ${row.locale}`,
      row.system !== 'latin',
      `number ${row.number} | percent ${row.percent} | date ${row.date} | system ${row.system}`,
    );
  }
  for (const row of docstudio.filter((r) => r.locale.includes('-u-nu-'))) {
    record(
      result,
      `docstudio accepts the numbering system extension in locale ${row.locale}`,
      row.system !== 'latin' && row.system !== 'none',
      `number ${row.number} | system ${row.system}`,
    );
  }
  result.metrics['node'] = process.version;
  result.metrics['icu'] = process.versions.icu ?? 'unknown';
  result.metrics['cldr'] = process.versions.cldr ?? 'unknown';
  return { intl, docstudio };
}
