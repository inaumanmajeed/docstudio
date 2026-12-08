import type { Expr, StyledRun, TextSegment } from './types.js';

export function isStyledRun(segment: TextSegment): segment is StyledRun {
  return typeof segment === 'object' && segment !== null && 'text' in segment;
}

export function exprOfSegment(segment: TextSegment): Expr {
  return isStyledRun(segment) ? segment.text : segment;
}

export function exprPointerOfSegment(segment: TextSegment, base: string): string {
  return isStyledRun(segment) ? `${base}/text` : base;
}
