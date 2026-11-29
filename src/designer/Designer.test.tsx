import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { buildCanvasHtml } from './canvas-html.js';
import { Designer } from './Designer.js';
import { click, key, mount, query } from './dom.fixture.js';
import { loadData, loadTemplate } from './golden.fixture.js';
import { createEditor, type Patch } from './index.js';

describe('Designer component', () => {
  it('lists the toolbox and inserts a node by click, with undo', () => {
    const mounted = mount(<Designer />);
    click(query(mounted.container, '[data-tool="text"]'));
    expect(mounted.container.querySelector('[data-layer="text-1"]')).not.toBeNull();
    key(query(mounted.container, '[data-testid="designer"]'), { key: 'z', ctrlKey: true });
    expect(mounted.container.querySelector('[data-layer="text-1"]')).toBeNull();
    mounted.unmount();
  });

  it('hands the canvas frame the exact render output in a sandboxed frame', () => {
    const template = loadTemplate('invoice');
    const editor = createEditor({ template });
    const data = loadData('invoice');
    const mounted = mount(<Designer editor={editor} sampleData={data} />);
    const frame = query(mounted.container, 'iframe');
    const expected = buildCanvasHtml({
      template: editor.getState().template,
      data,
      target: 'screen',
    });
    expect(frame.getAttribute('sandbox')).toBe('allow-same-origin');
    expect(frame.getAttribute('csp')).toContain("default-src 'none'");
    expect(frame.getAttribute('srcdoc')).toBe(expected.html);
    mounted.unmount();
  });

  it('reports patches through onChange', () => {
    const patches: Patch[] = [];
    const mounted = mount(
      <Designer
        onChange={(_template, patch) => {
          patches.push(patch);
        }}
      />,
    );
    click(query(mounted.container, '[data-tool="divider"]'));
    expect(patches).toHaveLength(1);
    mounted.unmount();
  });

  it('disables editing in read-only mode and mirrors direction', () => {
    const mounted = mount(<Designer readOnly direction="rtl" />);
    expect(query(mounted.container, '[data-tool="text"]').hasAttribute('disabled')).toBe(true);
    expect(query(mounted.container, '[data-testid="designer"]').getAttribute('dir')).toBe('rtl');
    mounted.unmount();
  });

  it('shows locked page settings as disabled', () => {
    const mounted = mount(<Designer locks={['page.size']} />);
    const label = [...mounted.container.querySelectorAll('label')].find(
      (candidate) => candidate.textContent === 'Paper size',
    );
    const select = label === undefined ? null : document.getElementById(label.htmlFor);
    expect(select).not.toBeNull();
    expect(select?.hasAttribute('disabled')).toBe(true);
    mounted.unmount();
  });

  it('moves a layer with the keyboard', () => {
    const editor = createEditor({ template: { schemaVersion: '1.0.0', body: [] } });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'text' });
    editor.execute({ kind: 'insertType', container: { kind: 'body' }, type: 'image' });
    const mounted = mount(<Designer editor={editor} />);
    act(() => {
      query(mounted.container, '[data-layer="image-1"]').focus();
    });
    key(query(mounted.container, '[data-layer="image-1"]'), { key: 'ArrowUp', altKey: true });
    const ids = [...editor.getState().index.entries.keys()];
    expect(ids).toEqual(['image-1', 'text-1']);
    mounted.unmount();
  });
});
