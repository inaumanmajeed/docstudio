import { createStyleResolver } from '../config/styles.js';
import { createDiagnostic } from '../diagnostics.js';
import { parseExpression } from '../expr/parse.js';
function neverExpression() {
    const parsed = parseExpression(null);
    if (parsed.expression === undefined)
        throw new Error('the null literal must parse');
    return parsed.expression;
}
export function createEnv(binder, limits, collector) {
    const cache = new WeakMap();
    const resolvers = new WeakMap();
    const fallback = neverExpression();
    let spent = 0;
    let exhausted = false;
    return {
        binder,
        limits,
        report(code, severity, message, path) {
            collector.add(createDiagnostic(code, severity, message, path));
        },
        forward(diagnostics) {
            for (const diagnostic of diagnostics)
                collector.add(diagnostic);
        },
        expression(input, pointer) {
            const cacheable = typeof input === 'object' && input !== null;
            if (cacheable) {
                const hit = cache.get(input);
                if (hit !== undefined)
                    return hit;
            }
            const parsed = parseExpression(input, { limits, basePath: pointer });
            for (const diagnostic of parsed.diagnostics)
                collector.add(diagnostic);
            const expression = parsed.expression ?? fallback;
            if (cacheable)
                cache.set(input, expression);
            return expression;
        },
        spend(units, pointer) {
            if (exhausted)
                return false;
            spent += units;
            if (spent > limits.maxJsonNodes) {
                exhausted = true;
                collector.add(createDiagnostic('LIMIT_EXCEEDED', 'error', `the document has more than ${String(limits.maxJsonNodes)} nodes and cells`, pointer));
                return false;
            }
            return true;
        },
        resolverFor(config) {
            let resolver = resolvers.get(config);
            if (resolver === undefined) {
                resolver = createStyleResolver(config);
                resolvers.set(config, resolver);
            }
            return resolver;
        },
    };
}
