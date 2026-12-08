import type { ResolvedStyle } from '../config/types.js';
import type { RdtRun } from '../rdt/types.js';
import { exprPointerOfSegment, isStyledRun } from '../template/text-segment.js';
import type { TextSegment } from '../template/types.js';
import type { Ctx } from './context.js';
import type { Env } from './env.js';

const NEVER = (): boolean => false;

export function textRuns(
  env: Env,
  content: readonly TextSegment[],
  base: string,
  ctx: Ctx,
  inherited: ResolvedStyle,
): RdtRun[] {
  const runs: RdtRun[] = [];
  content.forEach((segment, index) => {
    const pointer = `${base}/${String(index)}`;
    const wrapped = isStyledRun(segment);
    const expr = wrapped ? segment.text : segment;
    const bound = typeof expr !== 'string';
    const text =
      typeof expr === 'string'
        ? expr
        : env.binder.bindText(
            env.expression(expr, exprPointerOfSegment(segment, pointer)),
            ctx.scope,
          ).text;
    if (text === '') return;
    let style: ResolvedStyle | undefined;
    if (wrapped && segment.style !== undefined) {
      const resolved = ctx.resolver.resolve(
        { style: segment.style },
        `${pointer}/style`,
        NEVER,
        inherited,
      );
      env.forward(resolved.diagnostics);
      style = resolved.style;
    }
    const last = runs.at(-1);
    if (
      style === undefined &&
      last !== undefined &&
      last.style === undefined &&
      last.bound === bound
    ) {
      runs[runs.length - 1] = { text: last.text + text, bound };
    } else {
      runs.push(style === undefined ? { text, bound } : { text, bound, style });
    }
  });
  return runs;
}
