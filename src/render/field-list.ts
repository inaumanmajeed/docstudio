import {
  classAttr,
  escapeCell,
  isRecord,
  listOf,
  renderRuns,
  styleDeclarations,
  warn,
  type Env,
  type Record2,
} from './common.js';
import { length, oneOf } from './css-values.js';

export function renderFieldList(
  env: Env,
  node: Record2,
  pointer: string,
  css: readonly string[],
  id: string,
): string {
  const items = listOf(node['items']).filter(isRecord);
  if (items.length === 0) {
    warn(env, 'INVALID_RDT', 'a field list without items was skipped', pointer);
    return '';
  }
  env.nodes += items.length;
  if (env.nodes > env.maxNodes) {
    env.exhausted = true;
    warn(env, 'LIMIT_EXCEEDED', `the tree has more than ${String(env.maxNodes)} nodes`, pointer);
    return '';
  }
  const columns = typeof node['columns'] === 'number' ? node['columns'] : 2;
  const gap = length(node['gap'] ?? 4, 'mm', 0, 1000) ?? '4mm';
  const inline = oneOf(node['layout'], ['stacked', 'inline'] as const) === 'inline';
  const labelBase = styleDeclarations(env, node['labelStyle'], `${pointer}/labelStyle`);
  const valueBase = styleDeclarations(env, node['valueStyle'], `${pointer}/valueStyle`);

  let html = `<div ${classAttr(env, 'ds-fieldlist', ['display:grid', `grid-template-columns:repeat(${String(columns)},1fr)`, `gap:${gap}`, ...css])}${id}>`;
  items.forEach((item, itemIndex) => {
    const requested =
      typeof item['span'] === 'number' && Number.isInteger(item['span']) ? item['span'] : 1;
    const span = Math.max(1, Math.min(requested, columns));
    const itemCss = [
      `grid-column:span ${String(span)}`,
      ...(inline ? ['display:flex', 'align-items:baseline', 'gap:2mm'] : []),
    ];
    const labelCss = [labelBase, ...(inline ? [] : ['margin-block-end:1mm'])];
    const value = isRecord(item['value']) ? item['value'] : {};
    html += `<div ${classAttr(env, 'ds-fieldlist-item', itemCss)}>`;
    html += `<div ${classAttr(env, 'ds-fieldlist-label', labelCss)}>${renderRuns(env, listOf(item['label']), `${pointer}/items/${String(itemIndex)}/label`)}</div>`;
    html += `<div ${classAttr(env, 'ds-fieldlist-value', [valueBase])}>${escapeCell(typeof value['text'] === 'string' ? value['text'] : '', value['bound'] === true)}</div>`;
    html += '</div>';
  });
  html += '</div>';
  return html;
}
