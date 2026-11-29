import type { ResolvedStyle } from '../config/types.js';
import type { ExpandedNode } from '../composite/types.js';
import type { RdtTable } from '../rdt/types.js';
import type { Env } from './env.js';
import type { Ctx } from './context.js';
export type ExpandedTable = Extract<ExpandedNode, {
    type: 'table';
}>;
export declare function renderTable(env: Env, node: ExpandedTable, ctx: Ctx, style: ResolvedStyle, id: string): RdtTable | undefined;
