import type { JsonObject, JsonValue } from '../json.js';

export const TEMPLATE_SCHEMA_VERSION = '1.1.0';

export const NODE_TYPES = [
  'text',
  'image',
  'divider',
  'shape',
  'stack',
  'row',
  'grid',
  'fixed',
  'section',
  'table',
  'repeater',
  'pageNumber',
  'qr',
  'barcode',
  'fieldList',
  'checkbox',
  'icon',
  'component',
  'slot',
] as const;

const ref = (name: string): JsonObject => ({ $ref: `#/$defs/${name}` });
const string = (extra: JsonObject = {}): JsonObject => ({ type: 'string', ...extra });
const number = (extra: JsonObject = {}): JsonObject => ({ type: 'number', ...extra });
const integer = (extra: JsonObject = {}): JsonObject => ({ type: 'integer', ...extra });
const boolean: JsonObject = { type: 'boolean' };
const choice = (...values: string[]): JsonObject => ({ enum: values });
const arrayOf = (items: JsonObject, extra: JsonObject = {}): JsonObject => ({
  type: 'array',
  items,
  ...extra,
});
const closed = (properties: Record<string, JsonValue>, required: string[] = []): JsonObject => ({
  type: 'object',
  properties,
  ...(required.length > 0 ? { required } : {}),
  additionalProperties: false,
});

const IDENTIFIER = '^[A-Za-z][A-Za-z0-9_-]{0,63}$';
const NODE_ID = '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$';
const COLOR = '^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[A-Za-z]{3,20})$';
const FONT_FAMILY = '^[A-Za-z0-9 _,-]{1,128}$';
const TOKEN_NAME = '^[A-Za-z0-9_.-]{1,128}$';
const SIZE = '^(auto|[0-9]+(\\.[0-9]+)?%)$';
const TRACK = '^(auto|[0-9]+(\\.[0-9]+)?(%|fr))$';
const COMPONENT_REF = '^[A-Za-z][A-Za-z0-9_-]{0,63}(@[0-9]+\\.[0-9]+\\.[0-9]+)?$';
const SEMVER = '^[0-9]+\\.[0-9]+\\.[0-9]+$';
const ASSET_REFERENCE = '^(asset:[A-Za-z0-9_./-]{1,200}|https://[^\\s"\'<>\\\\]{1,2000})$';
const LOCALE = '^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$';

const nodeProperties = (
  type: string,
  own: Record<string, JsonValue>,
): Record<string, JsonValue> => ({
  id: string({ pattern: NODE_ID }),
  type: { const: type },
  name: string({ maxLength: 256 }),
  style: ref('style'),
  styleRef: string({ pattern: IDENTIFIER }),
  styleWhen: arrayOf(closed({ when: ref('expr'), style: ref('style') }, ['when', 'style']), {
    maxItems: 32,
  }),
  when: ref('expr'),
  frame: ref('frame'),
  width: ref('size'),
  height: ref('size'),
  break: ref('breakSettings'),
  ...own,
});

const nodeDef = (
  type: string,
  own: Record<string, JsonValue>,
  required: string[] = [],
): JsonObject => closed(nodeProperties(type, own), ['id', 'type', ...required]);

const children = (): JsonObject => arrayOf(ref('node'), { maxItems: 5000 });

const NODE_DEFINITIONS: Record<string, JsonObject> = {
  text: nodeDef('text', { content: arrayOf(ref('textSegment'), { maxItems: 1000 }) }, ['content']),
  image: nodeDef(
    'image',
    {
      src: ref('expr'),
      alt: string({ maxLength: 1024 }),
      fit: choice('contain', 'cover', 'fill', 'none'),
    },
    ['src'],
  ),
  divider: nodeDef('divider', {
    thickness: number({ minimum: 0, maximum: 100 }),
    color: ref('color'),
    line: choice('solid', 'dashed', 'dotted'),
  }),
  shape: nodeDef(
    'shape',
    {
      shape: choice('rect', 'ellipse', 'line'),
      fill: ref('color'),
      stroke: ref('color'),
      strokeWidth: number({ minimum: 0, maximum: 100 }),
      radius: number({ minimum: 0, maximum: 1000 }),
    },
    ['shape'],
  ),
  stack: nodeDef(
    'stack',
    {
      children: children(),
      gap: number({ minimum: 0, maximum: 1000 }),
      align: choice('start', 'center', 'end', 'stretch'),
    },
    ['children'],
  ),
  row: nodeDef(
    'row',
    {
      children: children(),
      gap: number({ minimum: 0, maximum: 1000 }),
      align: choice('start', 'center', 'end', 'stretch'),
      justify: choice('start', 'center', 'end', 'between'),
    },
    ['children'],
  ),
  grid: nodeDef(
    'grid',
    {
      columns: arrayOf(ref('track'), { minItems: 1, maxItems: 64 }),
      children: children(),
      gap: number({ minimum: 0, maximum: 1000 }),
    },
    ['columns', 'children'],
  ),
  fixed: nodeDef(
    'fixed',
    {
      size: closed(
        {
          w: number({ exclusiveMinimum: 0, maximum: 10000 }),
          h: number({ exclusiveMinimum: 0, maximum: 10000 }),
        },
        ['w', 'h'],
      ),
      children: children(),
    },
    ['size', 'children'],
  ),
  section: nodeDef(
    'section',
    {
      children: children(),
      config: closed({
        direction: choice('ltr', 'rtl'),
        tokens: ref('tokens'),
        style: ref('style'),
      }),
    },
    ['children'],
  ),
  table: nodeDef(
    'table',
    {
      source: ref('expr'),
      columns: arrayOf(ref('tableColumn'), { minItems: 1, maxItems: 200 }),
      headerStyle: ref('style'),
      rows: arrayOf(
        closed({ cells: arrayOf(ref('tableCell'), { maxItems: 200 }), style: ref('style') }, [
          'cells',
        ]),
        { maxItems: 1000 },
      ),
      footer: arrayOf(
        closed({ cells: arrayOf(ref('tableCell'), { maxItems: 200 }), style: ref('style') }, [
          'cells',
        ]),
        {
          maxItems: 100,
        },
      ),
      repeatHeader: boolean,
      zebra: boolean,
      emptyState: closed(
        { mode: choice('hide', 'message', 'showHeader'), text: string({ maxLength: 1024 }) },
        ['mode'],
      ),
      rowBreak: choice('avoid', 'auto'),
      rules: closed({
        rows: ref('borderLine'),
        columns: ref('borderLine'),
        outer: ref('borderLine'),
        header: ref('borderLine'),
        footer: ref('borderLine'),
      }),
    },
    ['columns'],
  ),
  repeater: nodeDef(
    'repeater',
    {
      source: ref('expr'),
      as: string({ pattern: IDENTIFIER }),
      children: children(),
      empty: children(),
    },
    ['source', 'children'],
  ),
  pageNumber: nodeDef('pageNumber', {
    format: string({ maxLength: 256 }),
    counterStyle: choice('decimal', 'lowerRoman', 'upperRoman', 'lowerAlpha', 'upperAlpha'),
  }),
  qr: nodeDef('qr', { value: ref('expr'), size: number({ exclusiveMinimum: 0, maximum: 1000 }) }, [
    'value',
  ]),
  barcode: nodeDef(
    'barcode',
    {
      value: ref('expr'),
      format: choice('code128', 'code39', 'ean13'),
    },
    ['value', 'format'],
  ),
  fieldList: nodeDef(
    'fieldList',
    {
      items: arrayOf(ref('fieldListItem'), { minItems: 1, maxItems: 100 }),
      columns: integer({ minimum: 1, maximum: 12 }),
      gap: number({ minimum: 0, maximum: 1000 }),
      layout: choice('stacked', 'inline'),
      labelStyle: ref('style'),
      valueStyle: ref('style'),
    },
    ['items'],
  ),
  checkbox: nodeDef('checkbox', { checked: ref('expr') }, ['checked']),
  icon: nodeDef(
    'icon',
    {
      name: string({ pattern: IDENTIFIER }),
      size: number({ exclusiveMinimum: 0, maximum: 1000 }),
      color: ref('color'),
      strokeWidth: number({ minimum: 0, maximum: 100 }),
      alt: string({ maxLength: 1024 }),
      mirror: choice('auto', 'never'),
    },
    ['name'],
  ),
  slot: nodeDef('slot', { slot: string({ pattern: IDENTIFIER }) }, ['slot']),
  component: nodeDef(
    'component',
    {
      ref: string({ pattern: COMPONENT_REF }),
      props: { type: 'object' },
      slots: { type: 'object', additionalProperties: arrayOf(ref('node'), { maxItems: 5000 }) },
    },
    ['ref'],
  ),
};

const nodeDefinitionEntries: Record<string, JsonObject> = Object.fromEntries(
  Object.entries(NODE_DEFINITIONS).map(([type, definition]) => [`node_${type}`, definition]),
);

const DISCRIMINATION_ORDER: readonly (typeof NODE_TYPES)[number][] = [
  'text',
  'stack',
  'row',
  'table',
  'image',
  'divider',
  'grid',
  'fixed',
  'section',
  'repeater',
  'shape',
  'pageNumber',
  'qr',
  'barcode',
  'fieldList',
  'checkbox',
  'icon',
  'component',
  'slot',
];

const discriminate = (types: readonly string[]): JsonObject => {
  const [type, ...rest] = types;
  if (type === undefined) return {};
  const branch: JsonObject = {
    if: { required: ['type'], properties: { type: { const: type } } },
    then: ref(`node_${type}`),
  };
  return rest.length === 0 ? branch : { ...branch, else: discriminate(rest) };
};

const NODE: JsonObject = {
  type: 'object',
  required: ['id', 'type'],
  properties: { type: { enum: [...NODE_TYPES] } },
  ...discriminate(DISCRIMINATION_ORDER),
};

const EXPR: JsonObject = {
  if: { type: 'object' },
  then: {
    if: { required: ['path'] },
    then: ref('pathExpr'),
    else: ref('callExpr'),
  },
  else: { type: ['null', 'boolean', 'number', 'string'] },
};

const colorValue: JsonObject = ref('color');

const STYLE: JsonObject = closed({
  fontSize: { anyOf: [number({ minimum: 1, maximum: 1000 }), ref('tokenRef')] },
  fontWeight: { anyOf: [number({ minimum: 100, maximum: 900 }), choice('normal', 'bold')] },
  fontStyle: choice('normal', 'italic'),
  fontFamily: { anyOf: [string({ pattern: FONT_FAMILY }), ref('tokenRef')] },
  color: colorValue,
  background: colorValue,
  textAlign: choice('start', 'end', 'center', 'justify'),
  lineHeight: number({ minimum: 0.5, maximum: 10 }),
  letterSpacing: number({ minimum: -100, maximum: 100 }),
  padding: ref('spacing'),
  margin: ref('spacing'),
  border: closed({
    width: number({ minimum: 0, maximum: 100 }),
    color: colorValue,
    style: choice('solid', 'dashed', 'dotted', 'none'),
    radius: number({ minimum: 0, maximum: 1000 }),
    top: ref('borderLine'),
    end: ref('borderLine'),
    bottom: ref('borderLine'),
    start: ref('borderLine'),
  }),
  opacity: number({ minimum: 0, maximum: 1 }),
  direction: choice('ltr', 'rtl'),
  whiteSpace: choice('normal', 'nowrap', 'pre-wrap'),
  overflowWrap: choice('normal', 'anywhere', 'break-word'),
  textDecoration: choice('none', 'underline', 'line-through'),
});

const DEFINITIONS: Record<string, JsonObject> = {
  node: NODE,
  ...nodeDefinitionEntries,
  expr: EXPR,
  pathExpr: closed({ path: string({ minLength: 1, maxLength: 256 }), fallback: ref('expr') }, [
    'path',
  ]),
  callExpr: closed(
    {
      fn: string({ pattern: IDENTIFIER }),
      args: arrayOf(ref('expr'), { maxItems: 64 }),
      of: ref('expr'),
    },
    ['fn', 'args'],
  ),
  tokenRef: closed({ token: string({ pattern: TOKEN_NAME }) }, ['token']),
  color: { anyOf: [string({ pattern: COLOR }), ref('tokenRef')] },
  size: { anyOf: [number({ minimum: 0, maximum: 10000 }), string({ pattern: SIZE })] },
  track: { anyOf: [number({ minimum: 0, maximum: 10000 }), string({ pattern: TRACK })] },
  spacing: {
    anyOf: [
      number({ minimum: 0, maximum: 1000 }),
      arrayOf(number({ minimum: 0, maximum: 1000 }), { minItems: 1, maxItems: 4 }),
    ],
  },
  style: STYLE,
  textSegment: {
    anyOf: [ref('expr'), closed({ text: ref('expr'), style: ref('style') }, ['text'])],
  },
  frame: closed(
    {
      x: number({ minimum: -10000, maximum: 10000 }),
      y: number({ minimum: -10000, maximum: 10000 }),
      w: number({ minimum: 0, maximum: 10000 }),
      h: number({ minimum: 0, maximum: 10000 }),
      rotate: number({ minimum: -360, maximum: 360 }),
      z: integer({ minimum: -1000, maximum: 1000 }),
    },
    ['x', 'y'],
  ),
  breakSettings: closed({
    before: boolean,
    after: boolean,
    inside: choice('auto', 'avoid'),
  }),
  tokens: {
    type: 'object',
    additionalProperties: { anyOf: [string({ maxLength: 1024 }), number()] },
  },
  borderLine: closed({
    width: number({ minimum: 0, maximum: 100 }),
    color: colorValue,
    style: choice('solid', 'dashed', 'dotted', 'none'),
  }),
  tableColumn: closed(
    {
      id: string({ pattern: IDENTIFIER }),
      header: string({ maxLength: 1024 }),
      cell: ref('expr'),
      width: closed(
        {
          mode: choice('auto', 'fixed', 'percent'),
          value: number({ exclusiveMinimum: 0, maximum: 10000 }),
        },
        ['mode'],
      ),
      align: choice('start', 'center', 'end'),
      visible: ref('expr'),
      style: ref('style'),
      headerStyle: ref('style'),
    },
    ['id', 'header'],
  ),
  tableCell: closed({
    text: string({ maxLength: 1024 }),
    expr: ref('expr'),
    span: integer({ minimum: 1, maximum: 200 }),
    align: choice('start', 'center', 'end'),
    style: ref('style'),
  }),
  fieldListItem: closed(
    {
      id: string({ pattern: IDENTIFIER }),
      label: arrayOf(ref('textSegment'), { minItems: 1, maxItems: 16 }),
      value: ref('expr'),
      span: integer({ minimum: 1, maximum: 12 }),
    },
    ['id', 'label', 'value'],
  ),
  region: closed({ height: number({ exclusiveMinimum: 0, maximum: 1000 }), children: children() }, [
    'height',
    'children',
  ]),
  pageRegion: closed(
    {
      id: string({ pattern: IDENTIFIER }),
      slot: choice('header', 'subheader', 'footer'),
      show: choice('all', 'first', 'notFirst', 'last', 'notLast', 'odd', 'even'),
      height: {
        anyOf: [number({ exclusiveMinimum: 0, maximum: 1000 }), { const: 'auto' }],
      },
      gap: number({ minimum: 0, maximum: 1000 }),
      children: children(),
    },
    ['id', 'slot', 'height', 'children'],
  ),
  watermark: closed(
    {
      text: arrayOf(ref('textSegment'), { minItems: 1, maxItems: 1000 }),
      opacity: number({ minimum: 0, maximum: 1 }),
      rotate: number({ minimum: -360, maximum: 360 }),
      style: ref('style'),
    },
    ['text'],
  ),
};

export const PAGE_CONFIG_SCHEMA: JsonObject = closed({
  size: {
    anyOf: [
      choice('A3', 'A4', 'A5', 'A6', 'Letter', 'Legal'),
      closed(
        {
          w: number({ exclusiveMinimum: 0, maximum: 10000 }),
          h: number({ exclusiveMinimum: 0, maximum: 10000 }),
        },
        ['w', 'h'],
      ),
    ],
  },
  orientation: choice('portrait', 'landscape'),
  margins: ref('spacing'),
  direction: choice('ltr', 'rtl'),
  mode: choice('flow', 'fixed'),
  background: colorValue,
});

export const CONFIG_PROPERTIES: Record<string, JsonValue> = {
  page: PAGE_CONFIG_SCHEMA,
  locale: string({ pattern: LOCALE }),
  missingData: choice('blank', 'placeholder', 'warn', 'error'),
  tokens: ref('tokens'),
  theme: string({ pattern: IDENTIFIER }),
};

export const SHARED_DEFINITIONS: Record<string, JsonObject> = {
  style: STYLE,
  tokenRef: DEFINITIONS['tokenRef'] ?? {},
  color: DEFINITIONS['color'] ?? {},
  spacing: DEFINITIONS['spacing'] ?? {},
  tokens: DEFINITIONS['tokens'] ?? {},
};

export const PATTERNS = {
  assetReference: ASSET_REFERENCE,
  color: COLOR,
  fontFamily: FONT_FAMILY,
  identifier: IDENTIFIER,
  locale: LOCALE,
  tokenName: TOKEN_NAME,
} as const;

export const TEMPLATE_SCHEMA: JsonObject = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'DocStudio template',
  type: 'object',
  required: ['schemaVersion', 'body'],
  properties: {
    schemaVersion: string({ pattern: SEMVER }),
    id: string({ pattern: NODE_ID }),
    name: string({ maxLength: 256 }),
    description: string({ maxLength: 4096 }),
    config: closed(CONFIG_PROPERTIES),
    styles: { type: 'object', additionalProperties: ref('style') },
    imports: arrayOf(
      closed({ alias: string({ pattern: IDENTIFIER }), ref: string({ pattern: COMPONENT_REF }) }, [
        'alias',
        'ref',
      ]),
      { maxItems: 256 },
    ),
    page: closed({
      header: ref('region'),
      footer: ref('region'),
      regions: arrayOf(ref('pageRegion'), { maxItems: 16 }),
      watermark: ref('watermark'),
    }),
    body: arrayOf(ref('node'), { maxItems: 10000 }),
  },
  additionalProperties: false,
  $defs: DEFINITIONS,
};
