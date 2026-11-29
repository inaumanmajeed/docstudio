import { appendPointer } from './pointer.js';
export function pointerOf(stack) {
    let pointer = '';
    for (const frame of stack) {
        if (frame.kind === 'array') {
            pointer = appendPointer(pointer, Math.max(0, frame.index - 1));
        }
        else {
            const key = frame.keys[Math.max(0, frame.index - 1)];
            pointer = appendPointer(pointer, key ?? '');
        }
    }
    return pointer;
}
