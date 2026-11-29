import {
  createEvaluator,
  createFormatterRegistry,
  parseExpression,
  rootScope,
} from '../../../src/core/index.js';

export function run(): { subtotal: unknown; label: unknown } {
  const evaluator = createEvaluator({ formatters: createFormatterRegistry({ locale: 'en' }) });
  const data = {
    lines: [
      { qty: 2, price: 10 },
      { qty: 1, price: 5.5 },
    ],
  };
  const subtotal = parseExpression({
    fn: 'sum',
    args: [{ path: 'lines' }],
    of: { fn: 'mul', args: [{ path: 'qty' }, { path: 'price' }] },
  });
  const label = parseExpression({
    fn: 'format',
    args: ['currency', { path: '$root.total' }, 'USD'],
  });
  if (subtotal.expression === undefined || label.expression === undefined) {
    throw new Error('invalid expression');
  }
  const scope = rootScope({ ...data, total: 25.5 });
  return {
    subtotal: evaluator.evaluate(subtotal.expression, scope).value,
    label: evaluator.evaluate(label.expression, scope).value,
  };
}
