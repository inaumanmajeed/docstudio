import type { Page } from 'playwright';

export function hostContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (value: string): [number, number, number, number] => {
      const match = /rgba?\(([^)]+)\)/.exec(value);
      if (match === null || match[1] === undefined) return [0, 0, 0, 0];
      const parts = match[1].split(',').map((part) => Number.parseFloat(part));
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    };
    const lum = (color: [number, number, number, number]): number => {
      const channel = (value: number): number => {
        const scaled = value / 255;
        return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(color[0]) + 0.7152 * channel(color[1]) + 0.0722 * channel(color[2]);
    };
    const backgroundOf = (element: Element): [number, number, number, number] => {
      let node: Element | null = element;
      while (node !== null) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color[3] > 0.99) return color;
        node = node.parentElement;
      }
      return [255, 255, 255, 1];
    };
    const bad: string[] = [];
    for (const element of document.querySelectorAll(
      '.brandbar *, .toolbar *, .statusbar *, .json-panel *, .modal-head *',
    )) {
      const own = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
      );
      if (!own || element.closest('[disabled]') !== null) continue;
      const style = getComputedStyle(element);
      const a = lum(parse(style.color)) + 0.05;
      const b = lum(backgroundOf(element)) + 0.05;
      const ratio = Math.max(a, b) / Math.min(a, b);
      if (ratio < 4.5) bad.push(`${element.className}: ${ratio.toFixed(2)} ${element.textContent}`);
    }
    return bad;
  });
}

export function unnamedControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    for (const control of document.querySelectorAll(
      '.brandbar, .toolbar, .statusbar, .json-panel, .modal',
    )) {
      for (const node of control.querySelectorAll('button, input, select, textarea, a, iframe')) {
        const named =
          node.getAttribute('aria-label') !== null ||
          node.getAttribute('title') !== null ||
          node.textContent.trim() !== '' ||
          node.closest('label') !== null;
        if (!named) issues.push(`${node.tagName}.${node.className}`);
      }
    }
    return issues;
  });
}
