import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, validateTemplate, type JsonValue } from '../core/index.js';
import { loadTemplate } from './golden.fixture.js';
import { applyOp, createEditor, type Command } from './index.js';

const EMPTY: JsonValue = { schemaVersion: '1.0.0', body: [] };

function bodyIds(doc: JsonValue): string[] {
  if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) return [];
  const body = doc['body'];
  if (!Array.isArray(body)) return [];
  return body.flatMap((node) =>
    typeof node === 'object' &&
    node !== null &&
    !Array.isArray(node) &&
    typeof node['id'] === 'string'
      ? [node['id']]
      : [],
  );
}

describe('border sides in the editor', () => {
  const sided: JsonValue = {
    schemaVersion: '1.1.0',
    body: [
      {
        id: 't',
        type: 'text',
        content: ['x'],
        style: { border: { width: 1, bottom: { width: 2, color: '#ff0000' } } },
      },
    ],
  };

  it('keeps the sides when another border property is edited and accepts valid side edits', () => {
    const editor = createEditor({ template: sided });
    const target = { kind: 'node', id: 't' } as const;
    expect(
      editor.execute({ kind: 'set', target, path: ['style', 'border', 'width'], value: 3 }).ok,
    ).toBe(true);
    expect(
      editor.execute({ kind: 'set', target, path: ['style', 'border', 'top', 'width'], value: 4 })
        .ok,
    ).toBe(true);
    const state = editor.getState();
    expect(state.valid).toBe(true);
    expect(JSON.stringify(state.document)).toContain(
      '"border":{"width":3,"bottom":{"width":2,"color":"#ff0000"},"top":{"width":4}}',
    );
  });

  it('refuses a side value that fails the schema', () => {
    const editor = createEditor({ template: sided });
    const target = { kind: 'node', id: 't' } as const;
    const result = editor.execute({
      kind: 'set',
      target,
      path: ['style', 'border', 'bottom', 'width'],
      value: -1,
    });
    expect(result.ok).toBe(false);
  });
});

describe('editor commands', () => {
  it('inserts a default node and selects it', () => {
    const editor = createEditor({ template: EMPTY });
    const result = editor.execute({
      kind: 'insertType',
      container: { kind: 'body' },
      type: 'text',
    });
    expect(result.ok).toBe(true);
    const state = editor.getState();
    expect(bodyIds(state.document)).toEqual(['text-1']);
    expect(state.selection).toEqual(['text-1']);
    expect(state.valid).toBe(true);
  });

  it('generates unique ids', () => {
    const editor = createEditor({ template: EMPTY });
    for (let i = 0; i < 3; i += 1) {
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    }
    expect(bodyIds(editor.getState().document)).toEqual(['text-1', 'text-2', 'text-3']);
  });

  it('creates a header region on first insert', () => {
    const editor = createEditor({ template: EMPTY });
    const result = editor.execute({
      kind: 'insertType',
      container: { kind: 'header' },
      type: 'text',
    });
    expect(result.ok).toBe(true);
    expect(editor.getState().index.entries.get('text-1')?.pointer).toBe('/page/header/children/0');
    expect(editor.getState().valid).toBe(true);
  });

  it('gives children of a fixed region a frame and removes it when moved out', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'fixed' });
    editor.execute({
      kind: 'insertType',
      container: { kind: 'node', id: 'fixed-1', list: 'children' },
      type: 'text',
    });
    const inside = editor.getState().index.entries.get('text-1')?.node;
    expect(inside?.['frame']).toBeDefined();
    const moved = editor.execute({
      kind: 'move',
      id: 'text-1',
      container: { kind: 'body' },
      index: 0,
    });
    expect(moved.ok).toBe(true);
    expect(editor.getState().index.entries.get('text-1')?.node['frame']).toBeUndefined();
    expect(editor.getState().valid).toBe(true);
  });

  it('refuses to move a node into itself', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'stack' });
    editor.execute({
      kind: 'insertType',
      container: { kind: 'node', id: 'stack-1', list: 'children' },
      type: 'stack',
    });
    const result = editor.execute({
      kind: 'move',
      id: 'stack-1',
      container: { kind: 'node', id: 'stack-2', list: 'children' },
      index: 0,
    });
    expect(result.ok).toBe(false);
  });

  it('reorders within one list', () => {
    const editor = createEditor({ template: EMPTY });
    for (let i = 0; i < 3; i += 1) {
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    }
    editor.execute({ kind: 'move', id: 'text-1', container: { kind: 'body' }, index: 3 });
    expect(bodyIds(editor.getState().document)).toEqual(['text-2', 'text-3', 'text-1']);
    expect(
      editor.execute({ kind: 'move', id: 'text-1', container: { kind: 'body' }, index: 3 }).ok,
    ).toBe(false);
  });

  it('deletes a node with its descendants and clears the selection', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'stack' });
    editor.execute({
      kind: 'insertType',
      container: { kind: 'node', id: 'stack-1', list: 'children' },
      type: 'text',
    });
    editor.execute({ kind: 'delete', ids: ['stack-1', 'text-1'] });
    expect(editor.getState().index.entries.size).toBe(0);
    expect(editor.getState().selection).toEqual([]);
  });

  it('duplicates with fresh ids', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'stack' });
    editor.execute({
      kind: 'insertType',
      container: { kind: 'node', id: 'stack-1', list: 'children' },
      type: 'text',
    });
    const result = editor.execute({ kind: 'duplicate', id: 'stack-1' });
    expect(result.ok).toBe(true);
    const ids = [...editor.getState().index.entries.keys()];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(4);
  });

  it('wraps and unwraps', () => {
    const editor = createEditor({ template: EMPTY });
    for (let i = 0; i < 3; i += 1) {
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    }
    expect(editor.execute({ kind: 'wrap', ids: ['text-2', 'text-3'], type: 'row' }).ok).toBe(true);
    expect(bodyIds(editor.getState().document)).toEqual(['text-1', 'row-1']);
    expect(editor.execute({ kind: 'unwrap', id: 'row-1' }).ok).toBe(true);
    expect(bodyIds(editor.getState().document)).toEqual(['text-1', 'text-2', 'text-3']);
  });

  it('sets and removes nested properties and prunes empty objects', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const target = { kind: 'node', id: 'text-1' } as const;
    expect(editor.execute({ kind: 'set', target, path: ['style', 'fontSize'], value: 14 }).ok).toBe(
      true,
    );
    expect(editor.getState().index.entries.get('text-1')?.node['style']).toEqual({ fontSize: 14 });
    editor.execute({ kind: 'set', target, path: ['style', 'fontSize'], value: undefined });
    expect(editor.getState().index.entries.get('text-1')?.node['style']).toBeUndefined();
  });

  it('refuses structural keys through set', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const target = { kind: 'node', id: 'text-1' } as const;
    expect(editor.execute({ kind: 'set', target, path: ['id'], value: 'x' }).ok).toBe(false);
    expect(editor.execute({ kind: 'set', target, path: ['type'], value: 'image' }).ok).toBe(false);
  });

  it('refuses prototype keys in patch paths and leaves Object.prototype clean', () => {
    const doc: JsonValue = { schemaVersion: '1.0.0', body: [] };
    for (const path of [
      '/__proto__/polluted',
      '/body/constructor/prototype/polluted',
      '/prototype',
    ]) {
      const result = applyOp(doc, { op: 'add', path, value: true });
      expect(result.ok).toBe(false);
    }
    expect(Reflect.get(Object.prototype, 'polluted')).toBeUndefined();
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const target = { kind: 'node', id: 'text-1' } as const;
    expect(
      editor.execute({ kind: 'set', target, path: ['style', '__proto__', 'polluted'], value: 1 })
        .ok,
    ).toBe(false);
    expect(Reflect.get(Object.prototype, 'polluted')).toBeUndefined();
  });

  it('refuses a change that makes a valid template invalid and leaves state untouched', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const before = editor.getState();
    const result = editor.execute({
      kind: 'set',
      target: { kind: 'node', id: 'text-1' },
      path: ['style', 'color'],
      value: 'url(javascript:alert(1))',
    });
    expect(result.ok).toBe(false);
    expect(editor.getState().document).toBe(before.document);
    expect(editor.getState().canUndo).toBe(true);
  });

  it('appends when an insert asks for an index past the end and refuses a negative index', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const appended = editor.execute({
      kind: 'insertType',
      container: { kind: 'body' },
      index: Number.MAX_SAFE_INTEGER,
      type: 'text',
    });
    expect(appended.ok).toBe(true);
    expect(bodyIds(editor.getState().document)).toEqual(['text-1', 'text-2']);
    expect(
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, index: -1, type: 'text' })
        .ok,
    ).toBe(false);
  });

  it('refuses an insert beyond the node limit and leaves state untouched', () => {
    const editor = createEditor({
      template: EMPTY,
      limits: { ...DEFAULT_LIMITS, maxTemplateNodes: 2 },
    });
    expect(
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' }).ok,
    ).toBe(true);
    expect(
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' }).ok,
    ).toBe(true);
    const before = editor.getState();
    const result = editor.execute({
      kind: 'insertType',
      container: { kind: 'body' },
      type: 'text',
    });
    expect(result.ok).toBe(false);
    expect(editor.getState().document).toBe(before.document);
    expect(editor.limits.maxTemplateNodes).toBe(2);
  });

  it('refuses a frame on a node outside a fixed region and leaves state untouched', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const before = editor.getState();
    const result = editor.execute({
      kind: 'set',
      target: { kind: 'node', id: 'text-1' },
      path: ['frame'],
      value: { x: 1, y: 1 },
    });
    expect(result.ok).toBe(false);
    expect(editor.getState().document).toBe(before.document);
  });

  it('applies a document replacement as one undoable step', () => {
    const editor = createEditor({ template: EMPTY });
    const replacement = loadTemplate('invoice');
    expect(editor.execute({ kind: 'replaceDocument', document: replacement }).ok).toBe(true);
    expect(editor.getState().document).toEqual(replacement);
    editor.undo();
    expect(editor.getState().document).toEqual(EMPTY);
  });

  it('does not mutate the input template', () => {
    const input = loadTemplate('invoice');
    const frozen = JSON.stringify(input);
    const editor = createEditor({ template: input });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    editor.undo();
    expect(JSON.stringify(input)).toBe(frozen);
  });

  it('batch is one history step and atomic', () => {
    const editor = createEditor({ template: EMPTY });
    const batch: Command = {
      kind: 'batch',
      commands: [
        { kind: 'insertType', container: { kind: 'body' }, type: 'text' },
        { kind: 'insertType', container: { kind: 'body' }, type: 'text' },
      ],
    };
    expect(editor.execute(batch).ok).toBe(true);
    expect(bodyIds(editor.getState().document)).toHaveLength(2);
    editor.undo();
    expect(bodyIds(editor.getState().document)).toHaveLength(0);
    const failing: Command = {
      kind: 'batch',
      commands: [
        { kind: 'insertType', container: { kind: 'body' }, type: 'text' },
        { kind: 'delete', ids: ['missing'] },
      ],
    };
    expect(editor.execute(failing).ok).toBe(false);
    expect(bodyIds(editor.getState().document)).toHaveLength(0);
  });
});

describe('history', () => {
  it('undoes and redoes exactly and restores selection', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'image' });
    expect(editor.getState().selection).toEqual(['image-1']);
    editor.undo();
    expect(editor.getState().selection).toEqual(['text-1']);
    editor.undo();
    expect(editor.getState().document).toEqual(EMPTY);
    expect(editor.getState().canUndo).toBe(false);
    editor.redo();
    editor.redo();
    expect(bodyIds(editor.getState().document)).toEqual(['text-1', 'image-1']);
    expect(editor.getState().canRedo).toBe(false);
  });

  it('clears redo after a new edit', () => {
    const editor = createEditor({ template: EMPTY });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    editor.undo();
    expect(editor.getState().canRedo).toBe(true);
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'image' });
    expect(editor.getState().canRedo).toBe(false);
  });

  it('coalesces continuous edits within the window only', () => {
    let clock = 0;
    const editor = createEditor({ template: EMPTY, now: () => clock, coalesceMs: 500 });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const target = { kind: 'node', id: 'text-1' } as const;
    const type = (value: string): void => {
      editor.execute({ kind: 'set', target, path: ['name'], value }, { coalesceKey: 'name' });
    };
    type('a');
    clock = 100;
    type('ab');
    clock = 200;
    type('abc');
    clock = 5000;
    type('abcd');
    editor.undo();
    expect(editor.getState().index.entries.get('text-1')?.node['name']).toBe('abc');
    editor.undo();
    expect(editor.getState().index.entries.get('text-1')?.node['name']).toBeUndefined();
    editor.redo();
    expect(editor.getState().index.entries.get('text-1')?.node['name']).toBe('abc');
  });

  it('tracks the saved marker and never coalesces into a saved entry', () => {
    const editor = createEditor({ template: EMPTY, now: () => 0 });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    const target = { kind: 'node', id: 'text-1' } as const;
    editor.execute({ kind: 'set', target, path: ['name'], value: 'a' }, { coalesceKey: 'name' });
    editor.markSaved();
    expect(editor.getState().dirty).toBe(false);
    editor.execute({ kind: 'set', target, path: ['name'], value: 'ab' }, { coalesceKey: 'name' });
    expect(editor.getState().dirty).toBe(true);
    editor.undo();
    expect(editor.getState().dirty).toBe(false);
    expect(editor.getState().index.entries.get('text-1')?.node['name']).toBe('a');
    editor.undo();
    expect(editor.getState().dirty).toBe(true);
    editor.redo();
    expect(editor.getState().dirty).toBe(false);
  });

  it('bounds the history depth', () => {
    const editor = createEditor({ template: EMPTY, maxHistory: 5 });
    for (let i = 0; i < 12; i += 1) {
      editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    }
    let steps = 0;
    while (editor.undo()) steps += 1;
    expect(steps).toBe(5);
    expect(bodyIds(editor.getState().document)).toHaveLength(7);
  });

  it('notifies subscribers with the patch and stops after unsubscribe', () => {
    const editor = createEditor({ template: EMPTY });
    const patches: number[] = [];
    const off = editor.subscribe((_state, patch) => patches.push(patch.length));
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    off();
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    expect(patches).toEqual([1]);
  });

  it('limits the operations in one command', () => {
    const editor = createEditor({ template: EMPTY, maxOps: 2 });
    const commands: Command[] = [1, 2, 3].map(() => ({
      kind: 'insertType',
      container: { kind: 'body' },
      type: 'text',
    }));
    expect(editor.execute({ kind: 'batch', commands }).ok).toBe(false);
  });
});

describe('reference documents', () => {
  for (const name of ['invoice', 'certificate', 'flow-report', 'rtl-statement']) {
    it(`${name}: edits and full undo restore the original`, () => {
      const original = loadTemplate(name);
      const editor = createEditor({ template: original });
      expect(editor.getState().valid).toBe(true);
      editor.execute({
        kind: 'insertType',
        container: { kind: 'body' },
        type: 'divider',
        index: 0,
      });
      editor.execute({ kind: 'insertType', container: { kind: 'footer' }, type: 'pageNumber' });
      const first = editor.getState().index.entries.keys().next().value;
      if (typeof first === 'string') {
        editor.execute({ kind: 'duplicate', id: first });
        editor.execute({
          kind: 'set',
          target: { kind: 'template' },
          path: ['name'],
          value: 'Edited',
        });
      }
      const edited = editor.getState().document;
      expect(validateTemplate(edited).valid).toBe(true);
      while (editor.undo()) {
        continue;
      }
      expect(editor.getState().document).toEqual(original);
      while (editor.redo()) {
        continue;
      }
      expect(editor.getState().document).toEqual(edited);
    });
  }
});

describe('component mode', () => {
  const COMPONENT_DOC: JsonValue = {
    schemaVersion: '1.0.0',
    body: [
      { id: 'slot-a', type: 'slot', slot: 'main' },
      { id: 't', type: 'text', content: [{ path: '$props.title' }] },
    ],
  };

  it('accepts props paths and slot nodes only in component mode', () => {
    const component = createEditor({ template: COMPONENT_DOC, component: true });
    expect(component.getState().valid).toBe(true);
    expect(component.component).toBe(true);
    const added = component.execute({
      kind: 'insertType',
      container: { kind: 'body' },
      type: 'slot',
    });
    expect(added.ok).toBe(true);
    const host = createEditor({ template: COMPONENT_DOC });
    expect(host.getState().valid).toBe(false);
    expect(host.component).toBe(false);
    const plain = createEditor({ template: EMPTY });
    expect(
      plain.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'slot' }).ok,
    ).toBe(false);
    const refused = plain.execute({
      kind: 'insert',
      container: { kind: 'body' },
      node: { id: 's', type: 'slot', slot: 'x' },
    });
    expect(refused.ok).toBe(false);
    expect(plain.getState().canUndo).toBe(false);
  });
});
