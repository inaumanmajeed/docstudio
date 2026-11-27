import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { validateTemplate, type JsonValue } from '../core/index.js';
import {
  applyPatch,
  createEditor,
  type Command,
  type ContainerRef,
  type EditorState,
  type Patch,
} from './index.js';
import { loadTemplate } from './golden.fixture.js';

const TYPES = [
  'text',
  'image',
  'divider',
  'shape',
  'stack',
  'row',
  'grid',
  'fixed',
  'section',
  'repeater',
  'qr',
];

function pick<T>(items: readonly T[], seed: number): T | undefined {
  return items.length === 0 ? undefined : items[seed % items.length];
}

function containers(state: EditorState): ContainerRef[] {
  const result: ContainerRef[] = [{ kind: 'body' }, { kind: 'header' }, { kind: 'footer' }];
  for (const entry of state.index.entries.values()) {
    if (['stack', 'row', 'grid', 'fixed', 'section', 'repeater'].includes(entry.type)) {
      result.push({ kind: 'node', id: entry.id, list: 'children' });
    }
  }
  return result;
}

function toCommand(state: EditorState, op: number, a: number, b: number): Command | undefined {
  const ids = [...state.index.entries.keys()];
  const id = pick(ids, a);
  const container = pick(containers(state), b);
  switch (op % 8) {
    case 0:
    case 1: {
      const type = pick(TYPES, a);
      return container === undefined || type === undefined
        ? undefined
        : { kind: 'insertType', container, type, index: b % 3 };
    }
    case 2:
      return id === undefined ? undefined : { kind: 'delete', ids: [id] };
    case 3:
      return id === undefined || container === undefined
        ? undefined
        : { kind: 'move', id, container, index: b % 4 };
    case 4:
      return id === undefined ? undefined : { kind: 'duplicate', id };
    case 5:
      return id === undefined
        ? undefined
        : { kind: 'set', target: { kind: 'node', id }, path: ['name'], value: `n${String(b)}` };
    case 6:
      return id === undefined ? undefined : { kind: 'wrap', ids: [id], type: 'stack' };
    default:
      return id === undefined ? undefined : { kind: 'unwrap', id };
  }
}

describe('random command sequences', () => {
  for (const name of ['invoice', 'rtl-statement', 'certificate']) {
    it(`${name}: stays valid, patches round trip and history is exact`, () => {
      const original = loadTemplate(name);
      let successes = 0;
      fc.assert(
        fc.property(
          fc.array(fc.tuple(fc.nat(7), fc.nat(10_000), fc.nat(10_000)), { maxLength: 30 }),
          (steps) => {
            const editor = createEditor({ template: original, coalesceMs: 0 });
            const patches: Patch[] = [];
            for (const [op, a, b] of steps) {
              const state = editor.getState();
              const command = toCommand(state, op, a, b);
              if (command === undefined) continue;
              const before = state.document;
              const result = editor.execute(command);
              if (!result.ok) {
                expect(editor.getState().document).toBe(before);
                continue;
              }
              if (result.changed) {
                successes += 1;
                patches.push(result.patch);
              }
              expect(validateTemplate(editor.getState().document).valid).toBe(true);
            }
            const final = editor.getState().document;
            let replay: JsonValue = original;
            for (const patch of patches) {
              const applied = applyPatch(replay, patch);
              expect(applied.ok).toBe(true);
              if (applied.ok) replay = applied.doc;
            }
            expect(replay).toEqual(final);
            while (editor.undo()) {
              continue;
            }
            expect(editor.getState().document).toEqual(original);
            while (editor.redo()) {
              continue;
            }
            expect(editor.getState().document).toEqual(final);
          },
        ),
        { numRuns: 60, seed: 20261127 },
      );
      expect(successes).toBeGreaterThan(100);
    });
  }
});
