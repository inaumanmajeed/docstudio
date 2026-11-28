import { EXPRESSION_FUNCTIONS, isFunctionName, type FunctionName } from '../core/index.js';

export type FunctionGroup =
  'arithmetic' | 'comparison' | 'logic' | 'presence' | 'text' | 'aggregate' | 'format';

export interface FunctionDescriptor {
  readonly group: FunctionGroup;
  readonly label: string;
  readonly help: string;
}

export const FUNCTION_GROUPS: readonly FunctionGroup[] = [
  'arithmetic',
  'comparison',
  'logic',
  'presence',
  'text',
  'aggregate',
  'format',
];

export const FUNCTION_DESCRIPTORS: Readonly<Record<FunctionName, FunctionDescriptor>> = {
  add: { group: 'arithmetic', label: 'Add', help: 'Sum of two or more numbers' },
  sub: { group: 'arithmetic', label: 'Subtract', help: 'First number minus the second' },
  mul: { group: 'arithmetic', label: 'Multiply', help: 'Product of two or more numbers' },
  div: { group: 'arithmetic', label: 'Divide', help: 'First number divided by the second' },
  mod: { group: 'arithmetic', label: 'Remainder', help: 'Remainder of the first by the second' },
  round: { group: 'arithmetic', label: 'Round', help: 'Round to a number of decimals' },
  abs: { group: 'arithmetic', label: 'Absolute value', help: 'Number without its sign' },
  number: { group: 'arithmetic', label: 'To number', help: 'Convert a decimal text to a number' },
  eq: { group: 'comparison', label: 'Equals', help: 'True when both values are equal' },
  ne: { group: 'comparison', label: 'Not equals', help: 'True when the values differ' },
  gt: { group: 'comparison', label: 'Greater than', help: 'True when the first is larger' },
  gte: { group: 'comparison', label: 'At least', help: 'True when the first is not smaller' },
  lt: { group: 'comparison', label: 'Less than', help: 'True when the first is smaller' },
  lte: { group: 'comparison', label: 'At most', help: 'True when the first is not larger' },
  and: { group: 'logic', label: 'All of', help: 'True when every condition is true' },
  or: { group: 'logic', label: 'Any of', help: 'True when at least one condition is true' },
  not: { group: 'logic', label: 'Not', help: 'Reverse a condition' },
  if: { group: 'logic', label: 'If', help: 'Choose between two values by a condition' },
  coalesce: { group: 'logic', label: 'First present', help: 'First value that is present' },
  exists: { group: 'presence', label: 'Exists', help: 'True when the value is present' },
  isEmpty: { group: 'presence', label: 'Is empty', help: 'True for missing, empty or zero values' },
  contains: {
    group: 'presence',
    label: 'Contains',
    help: 'True when a text or list contains a value',
  },
  in: { group: 'presence', label: 'Is one of', help: 'True when the value is in a list' },
  concat: { group: 'text', label: 'Join text', help: 'Join values into one text' },
  upper: { group: 'text', label: 'Uppercase', help: 'Text in capital letters' },
  lower: { group: 'text', label: 'Lowercase', help: 'Text in small letters' },
  trim: { group: 'text', label: 'Trim', help: 'Remove spaces at both ends' },
  length: { group: 'text', label: 'Length', help: 'Number of characters' },
  substr: {
    group: 'text',
    label: 'Part of text',
    help: 'Text from a start position, optionally limited',
  },
  min: { group: 'aggregate', label: 'Smallest', help: 'Smallest of several numbers or of a list' },
  max: { group: 'aggregate', label: 'Largest', help: 'Largest of several numbers or of a list' },
  sum: { group: 'aggregate', label: 'Sum of list', help: 'Total of a list, optionally per item' },
  avg: {
    group: 'aggregate',
    label: 'Average of list',
    help: 'Average of a list, optionally per item',
  },
  count: { group: 'aggregate', label: 'Count', help: 'Number of items, optionally those matching' },
  format: {
    group: 'format',
    label: 'Format',
    help: 'Show a value as date, number, currency or percent',
  },
};

export const OF_FUNCTIONS: ReadonlySet<string> = new Set(['sum', 'avg', 'count', 'min', 'max']);

export function arityOf(name: string): { readonly min: number; readonly max: number } {
  if (!isFunctionName(name)) return { min: 0, max: 64 };
  const [min, max] = EXPRESSION_FUNCTIONS[name];
  return { min, max };
}

export function functionsIn(group: FunctionGroup): readonly FunctionName[] {
  return Object.keys(FUNCTION_DESCRIPTORS)
    .filter(isFunctionName)
    .filter((name) => FUNCTION_DESCRIPTORS[name].group === group);
}

export type OptionKind = 'select' | 'text' | 'integer';

export interface FormatOption {
  readonly key: string;
  readonly label: string;
  readonly kind: OptionKind;
  readonly options?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly required: boolean;
  readonly pattern?: string;
  readonly fallback?: string | number;
}

export type FormatValueKind = 'date' | 'number' | 'boolean';

export interface FormatterDescriptor {
  readonly name: string;
  readonly label: string;
  readonly valueKind: FormatValueKind;
  readonly options: readonly FormatOption[];
}

export const BUILTIN_FORMATTER_DESCRIPTORS: readonly FormatterDescriptor[] = [
  {
    name: 'date',
    label: 'Date',
    valueKind: 'date',
    options: [
      {
        key: 'style',
        label: 'Style',
        kind: 'select',
        options: ['short', 'medium', 'long', 'full', 'iso'],
        required: false,
        fallback: 'medium',
      },
      { key: 'timeZone', label: 'Time zone', kind: 'text', required: false, fallback: 'UTC' },
    ],
  },
  {
    name: 'number',
    label: 'Number',
    valueKind: 'number',
    options: [
      { key: 'decimals', label: 'Decimals', kind: 'integer', min: 0, max: 20, required: false },
    ],
  },
  {
    name: 'currency',
    label: 'Currency',
    valueKind: 'number',
    options: [
      {
        key: 'code',
        label: 'Currency code',
        kind: 'text',
        required: true,
        pattern: '^[A-Z]{3}$',
        fallback: 'USD',
      },
      { key: 'decimals', label: 'Decimals', kind: 'integer', min: 0, max: 20, required: false },
    ],
  },
  {
    name: 'percent',
    label: 'Percent',
    valueKind: 'number',
    options: [
      { key: 'decimals', label: 'Decimals', kind: 'integer', min: 0, max: 20, required: false },
    ],
  },
  {
    name: 'boolean',
    label: 'Yes or no',
    valueKind: 'boolean',
    options: [
      { key: 'trueText', label: 'Text for true', kind: 'text', required: false, fallback: 'Yes' },
      { key: 'falseText', label: 'Text for false', kind: 'text', required: false, fallback: 'No' },
    ],
  },
];

export function describeFormatter(
  name: string,
  extra: readonly FormatterDescriptor[] = [],
): FormatterDescriptor | undefined {
  return [...BUILTIN_FORMATTER_DESCRIPTORS, ...extra].find((entry) => entry.name === name);
}
