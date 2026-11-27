import { appendPointer } from './pointer.js';

export interface ArrayFrame {
  readonly kind: 'array';
  readonly items: readonly unknown[];
  index: number;
}

export interface ObjectFrame {
  readonly kind: 'object';
  readonly source: Record<string, unknown>;
  readonly keys: readonly string[];
  index: number;
}

export type Frame = ArrayFrame | ObjectFrame;

export function pointerOf(stack: readonly Frame[]): string {
  let pointer = '';
  for (const frame of stack) {
    if (frame.kind === 'array') {
      pointer = appendPointer(pointer, Math.max(0, frame.index - 1));
    } else {
      const key = frame.keys[Math.max(0, frame.index - 1)];
      pointer = appendPointer(pointer, key ?? '');
    }
  }
  return pointer;
}
