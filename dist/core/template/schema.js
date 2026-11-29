export const TEMPLATE_SCHEMA_VERSION = '1.0.0';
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
    'component',
    'slot',
];
const ref = (name) => ({ $ref: `#/$defs/${name}` });
const string = (extra = {}) => ({ type: 'string', ...extra });
const number = (extra = {}) => ({ type: 'number', ...extra });
const integer = (extra = {}) => ({ type: 'integer', ...extra });
const boolean = { type: 'boolean' };
const choice = (...values) => ({ enum: values });
const arrayOf = (items, extra = {}) => ({
    type: 'array',
    items,
    ...extra,
});
const closed = (properties, required = []) => ({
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
const LOCALE = '^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$';
const nodeProperties = (type, own) => ({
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
const nodeDef = (type, own, required = []) => closed(nodeProperties(type, own), ['id', 'type', ...required]);
const children = () => arrayOf(ref('node'), { maxItems: 5000 });
const NODE_DEFINITIONS = {
    text: nodeDef('text', { content: arrayOf(ref('expr'), { maxItems: 1000 }) }, ['content']),
    image: nodeDef('image', {
        src: string({ pattern: ASSET_REFERENCE }),
        alt: string({ maxLength: 1024 }),
        fit: choice('contain', 'cover', 'fill', 'none'),
    }, ['src']),
    divider: nodeDef('divider', {
        thickness: number({ minimum: 0, maximum: 100 }),
        color: ref('color'),
    }),
    shape: nodeDef('shape', {
        shape: choice('rect', 'ellipse', 'line'),
        fill: ref('color'),
        stroke: ref('color'),
        strokeWidth: number({ minimum: 0, maximum: 100 }),
        radius: number({ minimum: 0, maximum: 1000 }),
    }, ['shape']),
    stack: nodeDef('stack', {
        children: children(),
        gap: number({ minimum: 0, maximum: 1000 }),
        align: choice('start', 'center', 'end', 'stretch'),
    }, ['children']),
    row: nodeDef('row', {
        children: children(),
        gap: number({ minimum: 0, maximum: 1000 }),
        align: choice('start', 'center', 'end', 'stretch'),
        justify: choice('start', 'center', 'end', 'between'),
    }, ['children']),
    grid: nodeDef('grid', {
        columns: arrayOf(ref('track'), { minItems: 1, maxItems: 64 }),
        children: children(),
        gap: number({ minimum: 0, maximum: 1000 }),
    }, ['columns', 'children']),
    fixed: nodeDef('fixed', {
        size: closed({
            w: number({ exclusiveMinimum: 0, maximum: 10000 }),
            h: number({ exclusiveMinimum: 0, maximum: 10000 }),
        }, ['w', 'h']),
        children: children(),
    }, ['size', 'children']),
    section: nodeDef('section', {
        children: children(),
        config: closed({
            direction: choice('ltr', 'rtl'),
            tokens: ref('tokens'),
            style: ref('style'),
        }),
    }, ['children']),
    table: nodeDef('table', {
        source: ref('expr'),
        columns: arrayOf(ref('tableColumn'), { minItems: 1, maxItems: 200 }),
        headerStyle: ref('style'),
        rows: arrayOf(closed({ cells: arrayOf(ref('tableCell'), { maxItems: 200 }), style: ref('style') }, [
            'cells',
        ]), { maxItems: 1000 }),
        footer: arrayOf(closed({ cells: arrayOf(ref('tableCell'), { maxItems: 200 }), style: ref('style') }, [
            'cells',
        ]), {
            maxItems: 100,
        }),
        repeatHeader: boolean,
        zebra: boolean,
        emptyState: closed({ mode: choice('hide', 'message', 'showHeader'), text: string({ maxLength: 1024 }) }, ['mode']),
        rowBreak: choice('avoid', 'auto'),
    }, ['columns']),
    repeater: nodeDef('repeater', {
        source: ref('expr'),
        as: string({ pattern: IDENTIFIER }),
        children: children(),
        empty: children(),
    }, ['source', 'children']),
    pageNumber: nodeDef('pageNumber', { format: string({ maxLength: 256 }) }),
    qr: nodeDef('qr', { value: ref('expr'), size: number({ exclusiveMinimum: 0, maximum: 1000 }) }, [
        'value',
    ]),
    barcode: nodeDef('barcode', {
        value: ref('expr'),
        format: choice('code128', 'code39', 'ean13'),
    }, ['value', 'format']),
    slot: nodeDef('slot', { slot: string({ pattern: IDENTIFIER }) }, ['slot']),
    component: nodeDef('component', {
        ref: string({ pattern: COMPONENT_REF }),
        props: { type: 'object' },
        slots: { type: 'object', additionalProperties: arrayOf(ref('node'), { maxItems: 5000 }) },
    }, ['ref']),
};
const nodeDefinitionEntries = Object.fromEntries(Object.entries(NODE_DEFINITIONS).map(([type, definition]) => [`node_${type}`, definition]));
const DISCRIMINATION_ORDER = [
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
    'component',
    'slot',
];
const discriminate = (types) => {
    const [type, ...rest] = types;
    if (type === undefined)
        return {};
    const branch = {
        if: { required: ['type'], properties: { type: { const: type } } },
        then: ref(`node_${type}`),
    };
    return rest.length === 0 ? branch : { ...branch, else: discriminate(rest) };
};
const NODE = {
    type: 'object',
    required: ['id', 'type'],
    properties: { type: { enum: [...NODE_TYPES] } },
    ...discriminate(DISCRIMINATION_ORDER),
};
const EXPR = {
    if: { type: 'object' },
    then: {
        if: { required: ['path'] },
        then: ref('pathExpr'),
        else: ref('callExpr'),
    },
    else: { type: ['null', 'boolean', 'number', 'string'] },
};
const colorValue = ref('color');
const STYLE = closed({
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
    }),
    opacity: number({ minimum: 0, maximum: 1 }),
    direction: choice('ltr', 'rtl'),
    whiteSpace: choice('normal', 'nowrap', 'pre-wrap'),
    overflowWrap: choice('normal', 'anywhere', 'break-word'),
    textDecoration: choice('none', 'underline', 'line-through'),
});
const DEFINITIONS = {
    node: NODE,
    ...nodeDefinitionEntries,
    expr: EXPR,
    pathExpr: closed({ path: string({ minLength: 1, maxLength: 256 }), fallback: ref('expr') }, [
        'path',
    ]),
    callExpr: closed({
        fn: string({ pattern: IDENTIFIER }),
        args: arrayOf(ref('expr'), { maxItems: 64 }),
        of: ref('expr'),
    }, ['fn', 'args']),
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
    frame: closed({
        x: number({ minimum: -10000, maximum: 10000 }),
        y: number({ minimum: -10000, maximum: 10000 }),
        w: number({ minimum: 0, maximum: 10000 }),
        h: number({ minimum: 0, maximum: 10000 }),
        rotate: number({ minimum: -360, maximum: 360 }),
        z: integer({ minimum: -1000, maximum: 1000 }),
    }, ['x', 'y']),
    breakSettings: closed({
        before: boolean,
        after: boolean,
        inside: choice('auto', 'avoid'),
    }),
    tokens: {
        type: 'object',
        additionalProperties: { anyOf: [string({ maxLength: 1024 }), number()] },
    },
    tableColumn: closed({
        id: string({ pattern: IDENTIFIER }),
        header: string({ maxLength: 1024 }),
        cell: ref('expr'),
        width: closed({
            mode: choice('auto', 'fixed', 'percent'),
            value: number({ exclusiveMinimum: 0, maximum: 10000 }),
        }, ['mode']),
        align: choice('start', 'center', 'end'),
        visible: ref('expr'),
        style: ref('style'),
        headerStyle: ref('style'),
    }, ['id', 'header']),
    tableCell: closed({
        text: string({ maxLength: 1024 }),
        expr: ref('expr'),
        span: integer({ minimum: 1, maximum: 200 }),
        align: choice('start', 'center', 'end'),
        style: ref('style'),
    }),
    region: closed({ height: number({ exclusiveMinimum: 0, maximum: 1000 }), children: children() }, [
        'height',
        'children',
    ]),
};
export const PAGE_CONFIG_SCHEMA = closed({
    size: {
        anyOf: [
            choice('A3', 'A4', 'A5', 'A6', 'Letter', 'Legal'),
            closed({
                w: number({ exclusiveMinimum: 0, maximum: 10000 }),
                h: number({ exclusiveMinimum: 0, maximum: 10000 }),
            }, ['w', 'h']),
        ],
    },
    orientation: choice('portrait', 'landscape'),
    margins: ref('spacing'),
    direction: choice('ltr', 'rtl'),
    mode: choice('flow', 'fixed'),
    background: colorValue,
});
export const CONFIG_PROPERTIES = {
    page: PAGE_CONFIG_SCHEMA,
    locale: string({ pattern: LOCALE }),
    missingData: choice('blank', 'placeholder', 'warn', 'error'),
    tokens: ref('tokens'),
    theme: string({ pattern: IDENTIFIER }),
};
export const SHARED_DEFINITIONS = {
    style: STYLE,
    tokenRef: DEFINITIONS['tokenRef'] ?? {},
    color: DEFINITIONS['color'] ?? {},
    spacing: DEFINITIONS['spacing'] ?? {},
    tokens: DEFINITIONS['tokens'] ?? {},
};
export const PATTERNS = {
    color: COLOR,
    fontFamily: FONT_FAMILY,
    identifier: IDENTIFIER,
    locale: LOCALE,
    tokenName: TOKEN_NAME,
};
export const TEMPLATE_SCHEMA = {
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
        imports: arrayOf(closed({ alias: string({ pattern: IDENTIFIER }), ref: string({ pattern: COMPONENT_REF }) }, [
            'alias',
            'ref',
        ]), { maxItems: 256 }),
        page: closed({ header: ref('region'), footer: ref('region') }),
        body: arrayOf(ref('node'), { maxItems: 10000 }),
    },
    additionalProperties: false,
    $defs: DEFINITIONS,
};
