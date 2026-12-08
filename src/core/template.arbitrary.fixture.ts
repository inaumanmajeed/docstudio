import fc from 'fast-check';
import type { JsonObject } from './json.js';
import type {
  BreakSettings,
  Color,
  Expr,
  Frame,
  SizeSpec,
  Spacing,
  Style,
  Template,
  TemplateNode,
  TokenRef,
} from './template/types.js';

const nodeId = fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,20}$/);
const identifier = fc.stringMatching(/^[A-Za-z][A-Za-z0-9_-]{0,15}$/);
const text = fc.string({ maxLength: 24 });
const mm = fc.double({ min: 0, max: 500, noNaN: true });
const positive = fc.double({ min: 0.5, max: 500, noNaN: true });
const thin = fc.double({ min: 0, max: 100, noNaN: true });

const tokenRef: fc.Arbitrary<TokenRef> = fc
  .stringMatching(/^[A-Za-z0-9_.-]{1,20}$/)
  .map((token) => ({ token }));

const color: fc.Arbitrary<Color> = fc.oneof(
  fc.stringMatching(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/),
  fc.constantFrom('red', 'blue', 'black', 'white', 'transparent'),
  tokenRef,
);

const spacing: fc.Arbitrary<Spacing> = fc.oneof(mm, fc.array(mm, { minLength: 1, maxLength: 4 }));

const size: fc.Arbitrary<SizeSpec> = fc.oneof(
  mm,
  fc.constant('auto'),
  fc.integer({ min: 0, max: 100 }).map((n) => `${String(n)}%`),
);

const track = fc.oneof(
  mm,
  fc.constant('auto'),
  fc.integer({ min: 1, max: 12 }).map((n) => `${String(n)}fr`),
  fc.integer({ min: 0, max: 100 }).map((n) => `${String(n)}%`),
);

const pathExprArbitrary = fc.record(
  { path: fc.stringMatching(/^[a-z]{1,8}(\.[a-z]{1,8}){0,2}$/) },
  { requiredKeys: ['path'] },
);

const exprArbitrary: fc.Arbitrary<Expr> = fc.letrec<{ expr: Expr }>((tie) => ({
  expr: fc.oneof(
    { depthSize: 'small', maxDepth: 3 },
    fc.constant(null),
    fc.boolean(),
    fc.double({ noNaN: true, noDefaultInfinity: true }),
    text,
    fc.record(
      {
        path: fc.stringMatching(/^[a-z]{1,8}(\.[a-z]{1,8}){0,2}$/),
        fallback: tie('expr'),
      },
      { requiredKeys: ['path'] },
    ),
    fc.record(
      {
        fn: identifier,
        args: fc.array(tie('expr'), { maxLength: 3 }),
        of: tie('expr'),
      },
      { requiredKeys: ['fn', 'args'] },
    ),
  ),
})).expr;

const borderSide = fc.record(
  {
    width: thin,
    color,
    style: fc.constantFrom('solid', 'dashed', 'dotted', 'none'),
  },
  { requiredKeys: [] },
);

const style: fc.Arbitrary<Style> = fc.record(
  {
    fontSize: fc.oneof(fc.double({ min: 1, max: 100, noNaN: true }), tokenRef),
    fontWeight: fc.oneof(fc.integer({ min: 100, max: 900 }), fc.constantFrom('normal', 'bold')),
    fontStyle: fc.constantFrom('normal', 'italic'),
    fontFamily: fc.oneof(fc.stringMatching(/^[A-Za-z][A-Za-z0-9 ,_-]{0,30}$/), tokenRef),
    color,
    background: color,
    textAlign: fc.constantFrom('start', 'end', 'center', 'justify'),
    lineHeight: fc.double({ min: 0.5, max: 10, noNaN: true }),
    letterSpacing: fc.double({ min: -100, max: 100, noNaN: true }),
    padding: spacing,
    margin: spacing,
    border: fc.record({
      width: thin,
      color,
      style: fc.constantFrom('solid', 'dashed', 'dotted', 'none'),
      radius: mm,
      top: borderSide,
      end: borderSide,
      bottom: borderSide,
      start: borderSide,
    }),
    opacity: fc.double({ min: 0, max: 1, noNaN: true }),
    direction: fc.constantFrom('ltr', 'rtl'),
    whiteSpace: fc.constantFrom('normal', 'nowrap', 'pre-wrap'),
    overflowWrap: fc.constantFrom('normal', 'anywhere', 'break-word'),
    textDecoration: fc.constantFrom('none', 'underline', 'line-through'),
  },
  { requiredKeys: [] },
);

export const styleArbitrary: fc.Arbitrary<Style> = style;

const frame: fc.Arbitrary<Frame> = fc.record(
  {
    x: fc.double({ min: -500, max: 500, noNaN: true }),
    y: fc.double({ min: -500, max: 500, noNaN: true }),
    w: mm,
    h: mm,
    rotate: fc.double({ min: -360, max: 360, noNaN: true }),
    z: fc.integer({ min: -100, max: 100 }),
  },
  { requiredKeys: ['x', 'y'] },
);

const breakSettings: fc.Arbitrary<BreakSettings> = fc.record(
  { before: fc.boolean(), after: fc.boolean(), inside: fc.constantFrom('auto', 'avoid') },
  { requiredKeys: [] },
);

const base = fc.record(
  {
    id: nodeId,
    name: text,
    style,
    styleRef: identifier,
    styleWhen: fc.array(fc.record({ when: exprArbitrary, style }), { maxLength: 2 }),
    when: exprArbitrary,
    frame,
    width: size,
    height: size,
    break: breakSettings,
  },
  { requiredKeys: ['id'] },
);

const props: fc.Arbitrary<JsonObject> = fc.dictionary(
  fc.stringMatching(/^p[a-z]{1,8}$/),
  fc.oneof(fc.string({ maxLength: 10 }), fc.integer(), fc.boolean(), fc.constant(null)),
  { maxKeys: 3 },
);

const tableColumn = fc.record(
  {
    id: identifier,
    header: text,
    cell: exprArbitrary,
    width: fc.record(
      {
        mode: fc.constantFrom('auto', 'fixed', 'percent'),
        value: positive,
      },
      { requiredKeys: ['mode'] },
    ),
    align: fc.constantFrom('start', 'center', 'end'),
    visible: exprArbitrary,
    style,
  },
  { requiredKeys: ['id', 'header'] },
);

const footerCell = fc.record(
  {
    text,
    expr: exprArbitrary,
    span: fc.integer({ min: 1, max: 6 }),
    align: fc.constantFrom('start', 'center', 'end'),
  },
  { requiredKeys: [] },
);

const fieldListItem = fc.record(
  {
    id: identifier,
    label: fc.array(exprArbitrary, { minLength: 1, maxLength: 3 }),
    value: exprArbitrary,
    span: fc.integer({ min: 1, max: 6 }),
  },
  { requiredKeys: ['id', 'label', 'value'] },
);

export const templateNodeArbitrary: fc.Arbitrary<TemplateNode> = fc.letrec<{
  node: TemplateNode;
}>((tie) => {
  const children = fc.array(tie('node'), { maxLength: 3 });
  return {
    node: fc.oneof(
      { depthSize: 'small', maxDepth: 3 },
      fc
        .tuple(
          base,
          fc.array(
            fc.oneof(
              exprArbitrary,
              fc.record({ text: exprArbitrary, style: styleArbitrary }, { requiredKeys: ['text'] }),
            ),
            { minLength: 1, maxLength: 3 },
          ),
        )
        .map(([b, content]): TemplateNode => ({ ...b, type: 'text', content })),
      fc
        .tuple(
          base,
          fc.record(
            {
              src: fc.oneof(
                fc.stringMatching(/^asset:[A-Za-z0-9_./-]{1,30}$/),
                fc.stringMatching(/^https:\/\/[a-z0-9.-]{1,20}\/[a-z0-9_./-]{0,20}$/),
                pathExprArbitrary,
              ),
              alt: text,
              fit: fc.constantFrom('contain', 'cover', 'fill', 'none'),
            },
            { requiredKeys: ['src'] },
          ),
        )
        .map(([b, own]): TemplateNode => ({ ...b, ...own, type: 'image' })),
      fc
        .tuple(
          base,
          fc.record(
            { thickness: thin, color, line: fc.constantFrom('solid', 'dashed', 'dotted') },
            { requiredKeys: [] },
          ),
        )
        .map(([b, own]): TemplateNode => ({ ...b, ...own, type: 'divider' })),
      fc
        .tuple(
          base,
          fc.record(
            {
              shape: fc.constantFrom('rect', 'ellipse', 'line'),
              fill: color,
              stroke: color,
              strokeWidth: thin,
              radius: mm,
            },
            { requiredKeys: ['shape'] },
          ),
        )
        .map(([b, own]): TemplateNode => ({ ...b, ...own, type: 'shape' })),
      fc
        .tuple(
          base,
          children,
          fc.record(
            { gap: mm, align: fc.constantFrom('start', 'center', 'end', 'stretch') },
            { requiredKeys: [] },
          ),
        )
        .map(([b, kids, own]): TemplateNode => ({ ...b, ...own, type: 'stack', children: kids })),
      fc
        .tuple(
          base,
          children,
          fc.record(
            {
              gap: mm,
              align: fc.constantFrom('start', 'center', 'end', 'stretch'),
              justify: fc.constantFrom('start', 'center', 'end', 'between'),
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, kids, own]): TemplateNode => ({ ...b, ...own, type: 'row', children: kids })),
      fc
        .tuple(
          base,
          fc.array(track, { minLength: 1, maxLength: 4 }),
          children,
          fc.record({ gap: mm }, { requiredKeys: [] }),
        )
        .map(([b, columns, kids, own]): TemplateNode => ({
          ...b,
          ...own,
          type: 'grid',
          columns,
          children: kids,
        })),
      fc.tuple(base, positive, positive, children).map(([b, w, h, kids]): TemplateNode => ({
        ...b,
        type: 'fixed',
        size: { w, h },
        children: kids,
      })),
      fc
        .tuple(
          base,
          children,
          fc.record(
            {
              direction: fc.constantFrom('ltr', 'rtl'),
              tokens: fc.dictionary(identifier, fc.oneof(text, mm), { maxKeys: 2 }),
              style,
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, kids, config]): TemplateNode => ({
          ...b,
          type: 'section',
          children: kids,
          config,
        })),
      fc
        .tuple(
          base,
          exprArbitrary,
          fc.array(tableColumn, { minLength: 1, maxLength: 3 }),
          fc.record(
            {
              footer: fc.array(fc.record({ cells: fc.array(footerCell, { maxLength: 3 }) }), {
                maxLength: 2,
              }),
              repeatHeader: fc.boolean(),
              zebra: fc.boolean(),
              emptyState: fc.record(
                { mode: fc.constantFrom('hide', 'message', 'showHeader'), text },
                { requiredKeys: ['mode'] },
              ),
              rowBreak: fc.constantFrom('avoid', 'auto'),
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, source, columns, own]): TemplateNode => ({
          ...b,
          ...own,
          type: 'table',
          source,
          columns,
        })),
      fc
        .tuple(
          base,
          exprArbitrary,
          children,
          fc.record({ as: identifier, empty: children }, { requiredKeys: [] }),
        )
        .map(([b, source, kids, own]): TemplateNode => ({
          ...b,
          ...own,
          type: 'repeater',
          source,
          children: kids,
        })),
      fc
        .tuple(
          base,
          fc.record(
            {
              format: text,
              counterStyle: fc.constantFrom(
                'decimal',
                'lowerRoman',
                'upperRoman',
                'lowerAlpha',
                'upperAlpha',
              ),
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, own]): TemplateNode => ({ ...b, ...own, type: 'pageNumber' })),
      fc
        .tuple(base, exprArbitrary, fc.record({ size: positive }, { requiredKeys: [] }))
        .map(([b, value, own]): TemplateNode => ({ ...b, ...own, type: 'qr', value })),
      fc
        .tuple(base, fc.oneof(fc.boolean(), pathExprArbitrary))
        .map(([b, checked]): TemplateNode => ({ ...b, type: 'checkbox', checked })),
      fc
        .tuple(
          base,
          identifier,
          fc.record(
            {
              size: positive,
              color,
              strokeWidth: thin,
              alt: text,
              mirror: fc.constantFrom('auto', 'never'),
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, name, own]): TemplateNode => ({ ...b, ...own, type: 'icon', name })),
      fc
        .tuple(
          base,
          exprArbitrary,
          fc.constantFrom('code128', 'code39', 'ean13'),
          fc.record({ height: positive }, { requiredKeys: [] }),
        )
        .map(([b, value, format, own]): TemplateNode => ({
          ...b,
          ...own,
          type: 'barcode',
          value,
          format,
        })),
      fc
        .tuple(
          base,
          fc.array(fieldListItem, { minLength: 1, maxLength: 3 }),
          fc.record(
            {
              columns: fc.integer({ min: 1, max: 6 }),
              gap: mm,
              layout: fc.constantFrom('stacked', 'inline'),
              labelStyle: style,
              valueStyle: style,
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, items, own]): TemplateNode => ({ ...b, ...own, type: 'fieldList', items })),
      fc
        .tuple(
          base,
          fc.stringMatching(/^[A-Za-z][A-Za-z0-9_-]{0,15}@[0-9]{1,2}\.[0-9]{1,2}\.[0-9]{1,2}$/),
          fc.record(
            {
              props,
              slots: fc.dictionary(identifier, children, { maxKeys: 2 }),
            },
            { requiredKeys: [] },
          ),
        )
        .map(([b, ref, own]): TemplateNode => ({ ...b, ...own, type: 'component', ref })),
    ),
  };
}).node;

const region = fc.record({
  height: positive,
  children: fc.array(templateNodeArbitrary, { maxLength: 2 }),
});

const pageRegion = fc.record(
  {
    id: identifier,
    slot: fc.constantFrom('header', 'subheader', 'footer'),
    show: fc.constantFrom('all', 'first', 'notFirst', 'last', 'notLast', 'odd', 'even'),
    height: fc.oneof(positive, fc.constant('auto' as const)),
    gap: mm,
    children: fc.array(templateNodeArbitrary, { maxLength: 2 }),
  },
  { requiredKeys: ['id', 'slot', 'height', 'children'] },
);

export const templateArbitrary: fc.Arbitrary<Template> = fc.record(
  {
    schemaVersion: fc.constant('1.0.0'),
    id: nodeId,
    name: text,
    description: text,
    config: fc.record(
      {
        page: fc.record(
          {
            size: fc.oneof(
              fc.constantFrom('A3', 'A4', 'A5', 'A6', 'Letter', 'Legal'),
              fc.record({ w: positive, h: positive }),
            ),
            orientation: fc.constantFrom('portrait', 'landscape'),
            margins: spacing,
            direction: fc.constantFrom('ltr', 'rtl'),
            mode: fc.constantFrom('flow', 'fixed'),
            background: color,
          },
          { requiredKeys: [] },
        ),
        locale: fc.constantFrom('en', 'ar', 'ur', 'en-US', 'ar-SA'),
        missingData: fc.constantFrom('blank', 'placeholder', 'warn', 'error'),
        tokens: fc.dictionary(identifier, fc.oneof(text, mm), { maxKeys: 3 }),
        theme: identifier,
      },
      { requiredKeys: [] },
    ),
    styles: fc.dictionary(identifier, style, { maxKeys: 3 }),
    imports: fc.array(
      fc.record({
        alias: identifier,
        ref: fc.stringMatching(/^[A-Za-z][A-Za-z0-9_-]{0,15}@[0-9]{1,2}\.[0-9]{1,2}\.[0-9]{1,2}$/),
      }),
      { maxLength: 3 },
    ),
    page: fc.record(
      {
        header: region,
        footer: region,
        regions: fc.array(pageRegion, { maxLength: 3 }),
      },
      { requiredKeys: [] },
    ),
    body: fc.array(templateNodeArbitrary, { maxLength: 4 }),
  },
  { requiredKeys: ['schemaVersion', 'body'] },
);
