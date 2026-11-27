export const EXPRESSION_FUNCTIONS = {
  add: [2, 64],
  sub: [2, 2],
  mul: [2, 64],
  div: [2, 2],
  mod: [2, 2],
  round: [1, 2],
  abs: [1, 1],
  number: [1, 1],
  min: [1, 64],
  max: [1, 64],
  eq: [2, 2],
  ne: [2, 2],
  gt: [2, 2],
  gte: [2, 2],
  lt: [2, 2],
  lte: [2, 2],
  and: [1, 64],
  or: [1, 64],
  not: [1, 1],
  if: [3, 3],
  coalesce: [1, 64],
  exists: [1, 1],
  isEmpty: [1, 1],
  contains: [2, 2],
  in: [2, 2],
  concat: [1, 64],
  upper: [1, 1],
  lower: [1, 1],
  trim: [1, 1],
  length: [1, 1],
  substr: [2, 3],
  sum: [1, 1],
  avg: [1, 1],
  count: [1, 1],
  format: [2, 8],
} as const satisfies Readonly<Record<string, readonly [number, number]>>;

export type FunctionName = keyof typeof EXPRESSION_FUNCTIONS;

export function isFunctionName(name: string): name is FunctionName {
  return Object.hasOwn(EXPRESSION_FUNCTIONS, name);
}
