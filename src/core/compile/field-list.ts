import { inheritedStyleOf } from '../config/styles.js';
import type { ResolvedStyle } from '../config/types.js';
import type { ExpandedNode } from '../composite/types.js';
import type { RdtFieldList, RdtFieldListItem } from '../rdt/types.js';
import type { Env } from './env.js';
import type { Ctx } from './context.js';
import { textRuns } from './text-runs.js';

export type ExpandedFieldList = Extract<ExpandedNode, { type: 'fieldList' }>;

const NEVER = (): boolean => false;

export function renderFieldList(
  env: Env,
  node: ExpandedFieldList,
  ctx: Ctx,
  style: ResolvedStyle,
  id: string,
): RdtFieldList {
  const origin = node.origin;
  const inherited = inheritedStyleOf(style);
  const labelStyle =
    node.labelStyle === undefined
      ? undefined
      : ctx.resolver.resolve({ style: node.labelStyle }, `${origin}/labelStyle`, NEVER, inherited);
  if (labelStyle !== undefined) env.forward(labelStyle.diagnostics);
  const valueStyle =
    node.valueStyle === undefined
      ? undefined
      : ctx.resolver.resolve({ style: node.valueStyle }, `${origin}/valueStyle`, NEVER, inherited);
  if (valueStyle !== undefined) env.forward(valueStyle.diagnostics);

  const items: RdtFieldListItem[] = node.items.map((item, index) => {
    const pointer = `${origin}/items/${String(index)}`;
    const valueBound = typeof item.value !== 'string';
    const valueText = env.binder.bindText(
      env.expression(item.value, `${pointer}/value`),
      ctx.scope,
    ).text;
    return {
      id: item.id,
      label: textRuns(env, item.label, `${pointer}/label`, ctx, inherited),
      value: { text: valueText, bound: valueBound },
      span: item.span ?? 1,
    };
  });

  return {
    id,
    style,
    ...(node.name === undefined ? {} : { name: node.name }),
    ...(node.width === undefined ? {} : { width: node.width }),
    ...(node.height === undefined ? {} : { height: node.height }),
    ...(node.frame === undefined ? {} : { frame: node.frame }),
    ...(node.break === undefined ? {} : { break: node.break }),
    kind: 'fieldList',
    items,
    columns: node.columns ?? 2,
    gap: node.gap ?? 4,
    layout: node.layout ?? 'stacked',
    ...(labelStyle === undefined ? {} : { labelStyle: labelStyle.style }),
    ...(valueStyle === undefined ? {} : { valueStyle: valueStyle.style }),
  };
}
