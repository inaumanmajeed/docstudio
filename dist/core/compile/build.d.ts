import type { ExpandedNode } from '../composite/types.js';
import type { RdtNode } from '../rdt/types.js';
import type { Ctx } from './context.js';
import type { Env } from './env.js';
export declare function renderNodes(env: Env, nodes: readonly ExpandedNode[], ctx: Ctx, out: RdtNode[]): void;
