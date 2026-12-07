import type { RdtRun } from '../rdt/types.js';
import type { Ctx } from './context.js';
import type { Env } from './env.js';

export function textRuns(env: Env, content: readonly unknown[], base: string, ctx: Ctx): RdtRun[] {
  const runs: RdtRun[] = [];
  content.forEach((segment, index) => {
    const bound = typeof segment !== 'string';
    const text =
      typeof segment === 'string'
        ? segment
        : env.binder.bindText(env.expression(segment, `${base}/${String(index)}`), ctx.scope).text;
    if (text === '') return;
    const last = runs.at(-1);
    if (last !== undefined && last.bound === bound) {
      runs[runs.length - 1] = { text: last.text + text, bound };
    } else {
      runs.push({ text, bound });
    }
  });
  return runs;
}
