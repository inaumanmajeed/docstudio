import { compile } from '../../../src/core/index.js';
import { createIconRegistry, render } from '../../../src/render/index.js';

const icons = createIconRegistry();
icons.register('check', {
  viewBox: '0 0 24 24',
  elements: [{ tag: 'path', attrs: { d: 'M20 6 9 17l-5-5' } }],
});
icons.register('alert', {
  viewBox: '0 0 24 24',
  elements: [
    { tag: 'path', attrs: { d: 'M12 9v4' } },
    { tag: 'circle', attrs: { cx: 12, cy: 17, r: 0.5 } },
  ],
});

function renderWith(name: string, color: string, alt: string): string {
  const compiled = compile({
    template: {
      schemaVersion: '1.1.0',
      body: [{ id: 'mark', type: 'icon', name, color, alt }],
    },
    data: {},
  });
  if (compiled.tree === undefined) throw new Error('did not compile');
  return render(compiled.tree, { target: 'screen', icons }).html;
}

export function run(): { readonly invoice: string; readonly labReport: string } {
  return {
    invoice: renderWith('check', '#15803d', 'Paid'),
    labReport: renderWith('alert', '#b91c1c', 'Abnormal result'),
  };
}
