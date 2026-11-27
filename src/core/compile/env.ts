import type { Binder } from '../binding/binder.js';
import { createStyleResolver, type StyleResolver } from '../config/styles.js';
import type { ConfigScope } from '../config/types.js';
import { createDiagnostic, type Diagnostic, type DiagnosticCollector } from '../diagnostics.js';
import type { Expression } from '../expr/compiled.js';
import { parseExpression } from '../expr/parse.js';
import type { Limits } from '../limits.js';

export interface Env {
  readonly binder: Binder;
  readonly limits: Limits;
  report(
    code: Diagnostic['code'],
    severity: Diagnostic['severity'],
    message: string,
    path: string,
  ): void;
  forward(diagnostics: readonly Diagnostic[]): void;
  expression(input: unknown, pointer: string): Expression;
  spend(units: number, pointer: string): boolean;
  resolverFor(config: ConfigScope): StyleResolver;
}

function neverExpression(): Expression {
  const parsed = parseExpression(null);
  if (parsed.expression === undefined) throw new Error('the null literal must parse');
  return parsed.expression;
}

export function createEnv(binder: Binder, limits: Limits, collector: DiagnosticCollector): Env {
  const cache = new WeakMap<object, Expression>();
  const resolvers = new WeakMap<ConfigScope, StyleResolver>();
  const fallback = neverExpression();
  let spent = 0;
  let exhausted = false;

  return {
    binder,
    limits,
    report(code, severity, message, path): void {
      collector.add(createDiagnostic(code, severity, message, path));
    },
    forward(diagnostics): void {
      for (const diagnostic of diagnostics) collector.add(diagnostic);
    },
    expression(input, pointer): Expression {
      const cacheable = typeof input === 'object' && input !== null;
      if (cacheable) {
        const hit = cache.get(input);
        if (hit !== undefined) return hit;
      }
      const parsed = parseExpression(input, { limits, basePath: pointer });
      for (const diagnostic of parsed.diagnostics) collector.add(diagnostic);
      const expression = parsed.expression ?? fallback;
      if (cacheable) cache.set(input, expression);
      return expression;
    },
    spend(units, pointer): boolean {
      if (exhausted) return false;
      spent += units;
      if (spent > limits.maxJsonNodes) {
        exhausted = true;
        collector.add(
          createDiagnostic(
            'LIMIT_EXCEEDED',
            'error',
            `the document has more than ${String(limits.maxJsonNodes)} nodes and cells`,
            pointer,
          ),
        );
        return false;
      }
      return true;
    },
    resolverFor(config): StyleResolver {
      let resolver = resolvers.get(config);
      if (resolver === undefined) {
        resolver = createStyleResolver(config);
        resolvers.set(config, resolver);
      }
      return resolver;
    },
  };
}
