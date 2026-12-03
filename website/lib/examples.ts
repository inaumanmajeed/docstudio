import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ExampleMeta {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly description: string;
  readonly demonstrates: readonly string[];
  readonly alt: string;
}

export const EXAMPLES: readonly ExampleMeta[] = [
  {
    slug: 'invoice',
    title: 'Invoice',
    summary: 'Seller and customer blocks, a line item table and calculated totals.',
    description:
      'An invoice template for DocStudio: line items from JSON, currency formatting, calculated subtotal, tax and total, and page numbers. Includes the full source.',
    demonstrates: [
      'A row with justified columns for the seller and the invoice details',
      'A table bound to the lines array with a repeating header',
      'Footer rows that calculate subtotal, tax and total with sum and mul',
      'The date and currency formatters',
    ],
    alt: 'A rendered invoice with a line item table, subtotal, tax and total due',
  },
  {
    slug: 'laboratory-report',
    title: 'Laboratory report',
    summary: 'Patient details in a grid, a results table with computed flags and a sample barcode.',
    description:
      'A laboratory report template for DocStudio: patient grid, results table with reference ranges, flags computed from the numbers, and a Code 128 sample barcode.',
    demonstrates: [
      'A three column grid for the patient and sample details',
      'A results table with a flag column computed by nested if expressions',
      'A footer row that counts the results',
      'A Code 128 barcode bound to the sample identifier',
    ],
    alt: 'A rendered laboratory report with a patient grid, a results table with High and Low flags, and a barcode',
  },
  {
    slug: 'business-report',
    title: 'Business report',
    summary:
      'KPI tiles, a results table with attainment percentages and a bulleted highlights list.',
    description:
      'A quarterly business report template for DocStudio: KPI tiles calculated from JSON, a regional results table with percentages and a repeater for highlights.',
    demonstrates: [
      'KPI tiles calculated with sum, avg and count over a data array',
      'A table with a percent formatter and a totals row',
      'A repeater that renders one paragraph per highlight',
      'A running header and page numbers',
    ],
    alt: 'A rendered quarterly business report with three KPI tiles, a regional table and a highlights list',
  },
  {
    slug: 'financial-statement',
    title: 'Financial statement',
    summary: 'An income statement built from fixed table rows with expressions in every cell.',
    description:
      'An income statement template for DocStudio: fixed table rows with calculated subtotals, comparative columns and operating income, all driven by JSON.',
    demonstrates: [
      'Fixed table rows with spanning section headings',
      'Cell expressions that add and subtract values from nested JSON',
      'A footer row for operating income',
      'The number formatter with zero decimals',
    ],
    alt: 'A rendered income statement with revenue, operating expenses and operating income for two years',
  },
  {
    slug: 'certificate',
    title: 'Certificate',
    summary: 'A landscape page in a fixed region with shapes, a QR code and centred text.',
    description:
      'A certificate template for DocStudio: a landscape fixed region with absolute positioning, border shapes, centred text, a QR code and a signature line.',
    demonstrates: [
      'A fixed region with absolutely positioned frames',
      'Rectangle and line shapes for borders and rules',
      'A QR code built with concat from a verification URL and an identifier',
      'Landscape A4 with zero margins',
    ],
    alt: 'A rendered certificate of completion with a double border, a recipient name, a QR code and a signature line',
  },
  {
    slug: 'inventory-report',
    title: 'Inventory report',
    summary: 'A long table that continues across pages with a repeating header and a totals row.',
    description:
      'An inventory report template for DocStudio: a table of stock levels that spans pages with a repeating header, zebra rows, reorder status and totals.',
    demonstrates: [
      'A 46 row table that continues onto a second page in print and PDF output',
      'repeatHeader, zebra and rowBreak avoid',
      'A status column computed by comparing quantity with a reorder level',
      'Totals for quantity and stock value in the footer',
    ],
    alt: 'The first page of a rendered inventory report with a stock table',
  },
];

const root = join(process.cwd(), 'content', 'examples');

export function exampleSource(slug: string): { template: string; data: string } {
  return {
    template: readFileSync(join(root, slug, 'template.json'), 'utf8').trimEnd(),
    data: readFileSync(join(root, slug, 'data.json'), 'utf8').trimEnd(),
  };
}

export function getExample(slug: string): ExampleMeta | undefined {
  return EXAMPLES.find((example) => example.slug === slug);
}

export function exampleImageSize(slug: string): {
  readonly width: number;
  readonly height: number;
} {
  return slug === 'certificate' ? { width: 2246, height: 1588 } : { width: 1588, height: 2246 };
}
