import { compile } from '../../../src/core/index.js';
import { render } from '../../../src/render/index.js';

export function printTemplate(
  host: HTMLElement,
  template: unknown,
  data: unknown,
): HTMLIFrameElement {
  const compiled = compile({ template, data });
  if (compiled.tree === undefined) throw new Error('the template did not compile');
  const html = render(compiled.tree, { target: 'print' }).html;
  const frame = host.ownerDocument.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.srcdoc = html;
  frame.addEventListener('load', () => {
    frame.contentWindow?.print();
  });
  host.appendChild(frame);
  return frame;
}
