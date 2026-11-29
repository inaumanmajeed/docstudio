export type Inline =
  | { readonly t: 'text'; readonly v: string }
  | { readonly t: 'code'; readonly v: string }
  | { readonly t: 'strong'; readonly c: readonly Inline[] }
  | { readonly t: 'em'; readonly c: readonly Inline[] }
  | { readonly t: 'link'; readonly href: string; readonly c: readonly Inline[] }
  | { readonly t: 'img'; readonly src: string; readonly alt: string };

export interface ListItem {
  readonly c: readonly Inline[];
  readonly sub: Block | undefined;
}

export type Alignment = 'left' | 'right' | 'center' | undefined;

export type Block =
  | {
      readonly t: 'h';
      readonly level: 2 | 3 | 4;
      readonly id: string;
      readonly c: readonly Inline[];
      readonly text: string;
    }
  | { readonly t: 'p'; readonly c: readonly Inline[] }
  | {
      readonly t: 'code';
      readonly lang: string;
      readonly title: string | undefined;
      readonly v: string;
    }
  | { readonly t: 'list'; readonly ordered: boolean; readonly items: readonly ListItem[] }
  | {
      readonly t: 'table';
      readonly head: readonly (readonly Inline[])[];
      readonly align: readonly Alignment[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    }
  | { readonly t: 'quote'; readonly c: readonly Block[] }
  | {
      readonly t: 'callout';
      readonly kind: 'note' | 'tip' | 'warning' | 'danger';
      readonly c: readonly Block[];
    }
  | { readonly t: 'steps'; readonly items: readonly (readonly Block[])[] }
  | { readonly t: 'directive'; readonly name: string }
  | { readonly t: 'hr' };

export interface ParsedDocument {
  readonly title: string | undefined;
  readonly blocks: readonly Block[];
}

const CALLOUTS = new Set(['note', 'tip', 'warning', 'danger']);

export function slug(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base === '' ? 'section' : base;
}

function pushText(out: Inline[], value: string): void {
  if (value === '') return;
  const last = out[out.length - 1];
  if (last !== undefined && last.t === 'text') {
    out[out.length - 1] = { t: 'text', v: last.v + value };
  } else out.push({ t: 'text', v: value });
}

export function parseInline(input: string): Inline[] {
  const out: Inline[] = [];
  let index = 0;
  while (index < input.length) {
    const rest = input.slice(index);
    const ch = input.charAt(index);
    if (ch === '\\' && index + 1 < input.length) {
      pushText(out, input.charAt(index + 1));
      index += 2;
      continue;
    }
    if (ch === '`') {
      const end = input.indexOf('`', index + 1);
      if (end > index) {
        out.push({ t: 'code', v: input.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    if (rest.startsWith('**')) {
      const end = input.indexOf('**', index + 2);
      if (end > index + 2) {
        out.push({ t: 'strong', c: parseInline(input.slice(index + 2, end)) });
        index = end + 2;
        continue;
      }
    }
    if (ch === '*' || ch === '_') {
      const end = input.indexOf(ch, index + 1);
      const before = index === 0 ? ' ' : input.charAt(index - 1);
      if (end > index + 1 && /[\s(]/.test(before) && !/\s/.test(input.charAt(index + 1))) {
        out.push({ t: 'em', c: parseInline(input.slice(index + 1, end)) });
        index = end + 1;
        continue;
      }
    }
    if (ch === '!' && input.charAt(index + 1) === '[') {
      const close = input.indexOf('](', index + 2);
      const end = close < 0 ? -1 : input.indexOf(')', close + 2);
      if (close > 0 && end > close) {
        out.push({
          t: 'img',
          alt: input.slice(index + 2, close),
          src: input.slice(close + 2, end),
        });
        index = end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const close = input.indexOf('](', index + 1);
      const end = close < 0 ? -1 : input.indexOf(')', close + 2);
      if (close > 0 && end > close) {
        out.push({
          t: 'link',
          href: input.slice(close + 2, end),
          c: parseInline(input.slice(index + 1, close)),
        });
        index = end + 1;
        continue;
      }
    }
    pushText(out, ch);
    index += 1;
  }
  return out;
}

export function inlineText(parts: readonly Inline[]): string {
  return parts
    .map((part) => {
      switch (part.t) {
        case 'text':
        case 'code':
          return part.v;
        case 'strong':
        case 'em':
        case 'link':
          return inlineText(part.c);
        case 'img':
          return part.alt;
      }
    })
    .join('');
}

function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith('|')) text = text.slice(1);
  if (text.endsWith('|')) text = text.slice(0, -1);
  const cells: string[] = [];
  let current = '';
  let inCode = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (ch === '`') inCode = !inCode;
    if (ch === '\\' && text.charAt(i + 1) === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
    } else current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function alignOf(cell: string): Alignment {
  const left = cell.startsWith(':');
  const right = cell.endsWith(':');
  if (left && right) return 'center';
  if (right) return 'right';
  if (left) return 'left';
  return undefined;
}

const SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const BULLET = /^(\s*)([-*])\s+(.*)$/;
const ORDERED = /^(\s*)(\d+)[.)]\s+(.*)$/;

class Cursor {
  index = 0;
  constructor(readonly lines: readonly string[]) {}
  finished(): boolean {
    return this.index >= this.lines.length;
  }
  peek(): string {
    return this.lines[this.index] ?? '';
  }
  next(): string {
    const line = this.lines[this.index] ?? '';
    this.index += 1;
    return line;
  }
}

function parseList(cursor: Cursor, ordered: boolean, indent: number): Block {
  const items: ListItem[] = [];
  const pattern = ordered ? ORDERED : BULLET;
  while (!cursor.finished()) {
    const match = pattern.exec(cursor.peek());
    if (match === null || (match[1] ?? '').length !== indent) break;
    cursor.next();
    let text = match[3] ?? '';
    let sub: Block | undefined;
    for (;;) {
      if (cursor.finished()) break;
      const line = cursor.peek();
      const nestedBullet = BULLET.exec(line);
      const nestedOrdered = ORDERED.exec(line);
      const nested = nestedBullet ?? nestedOrdered;
      if (nested !== null && (nested[1] ?? '').length > indent) {
        sub = parseList(
          cursor,
          nestedOrdered !== null && nestedBullet === null,
          (nested[1] ?? '').length,
        );
        continue;
      }
      if (/^\s{2,}\S/.test(line) && nested === null && sub === undefined) {
        text += ` ${cursor.next().trim()}`;
        continue;
      }
      break;
    }
    items.push({ c: parseInline(text), sub });
  }
  return { t: 'list', ordered, items };
}

function parseBlocks(lines: readonly string[], usedIds: Set<string>): Block[] {
  const cursor = new Cursor(lines);
  const blocks: Block[] = [];
  while (!cursor.finished()) {
    const line = cursor.peek();
    if (line.trim() === '') {
      cursor.next();
      continue;
    }
    const fence = /^```(\w*)\s*(.*)$/.exec(line);
    if (fence !== null) {
      cursor.next();
      const body: string[] = [];
      while (!cursor.finished() && !cursor.peek().startsWith('```')) body.push(cursor.next());
      cursor.next();
      const titleMatch = /title="([^"]*)"/.exec(fence[2] ?? '');
      blocks.push({ t: 'code', lang: fence[1] ?? '', title: titleMatch?.[1], v: body.join('\n') });
      continue;
    }
    const container = /^:::(\w+)\s*$/.exec(line);
    if (container !== null) {
      cursor.next();
      const body: string[] = [];
      while (!cursor.finished() && cursor.peek().trim() !== ':::') body.push(cursor.next());
      cursor.next();
      const name = container[1] ?? '';
      if (name === 'steps') {
        const list = parseBlocks(body, usedIds)
          .flatMap((block) => (block.t === 'list' ? block.items : []))
          .map((item): readonly Block[] => [
            { t: 'p', c: item.c },
            ...(item.sub === undefined ? [] : [item.sub]),
          ]);
        blocks.push({ t: 'steps', items: list });
      } else if (CALLOUTS.has(name)) {
        const kind = name === 'note' || name === 'tip' || name === 'warning' ? name : 'danger';
        blocks.push({ t: 'callout', kind, c: parseBlocks(body, usedIds) });
      }
      continue;
    }
    const directive = /^::([a-z-]+)\s*$/.exec(line);
    if (directive !== null) {
      cursor.next();
      blocks.push({ t: 'directive', name: directive[1] ?? '' });
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading !== null) {
      cursor.next();
      const level = (heading[1] ?? '#').length;
      const inline = parseInline((heading[2] ?? '').trim());
      const text = inlineText(inline);
      if (level === 1) {
        blocks.push({ t: 'h', level: 2, id: '__title__', c: inline, text });
        continue;
      }
      let id = slug(text);
      let n = 2;
      while (usedIds.has(id)) {
        id = `${slug(text)}-${String(n)}`;
        n += 1;
      }
      usedIds.add(id);
      blocks.push({ t: 'h', level: level === 2 ? 2 : level === 3 ? 3 : 4, id, c: inline, text });
      continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      cursor.next();
      blocks.push({ t: 'hr' });
      continue;
    }
    if (line.startsWith('>')) {
      const body: string[] = [];
      while (!cursor.finished() && cursor.peek().startsWith('>'))
        body.push(cursor.next().replace(/^>\s?/, ''));
      blocks.push({ t: 'quote', c: parseBlocks(body, usedIds) });
      continue;
    }
    if (line.includes('|') && SEPARATOR.test(lines[cursor.index + 1] ?? '')) {
      const head = splitRow(cursor.next());
      const align = splitRow(cursor.next()).map(alignOf);
      const rows: string[][] = [];
      while (!cursor.finished() && cursor.peek().includes('|') && cursor.peek().trim() !== '') {
        rows.push(splitRow(cursor.next()));
      }
      blocks.push({
        t: 'table',
        head: head.map(parseInline),
        align,
        rows: rows.map((row) => row.map(parseInline)),
      });
      continue;
    }
    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
    if (bullet !== null || ordered !== null) {
      const match = bullet ?? ordered;
      blocks.push(parseList(cursor, bullet === null, (match?.[1] ?? '').length));
      continue;
    }
    const paragraph: string[] = [];
    while (
      !cursor.finished() &&
      cursor.peek().trim() !== '' &&
      !/^(```|#{1,4}\s|:::|::[a-z]|>\s?|\s*[-*]\s|\s*\d+[.)]\s)/.test(cursor.peek()) &&
      !(cursor.peek().includes('|') && SEPARATOR.test(lines[cursor.index + 1] ?? ''))
    ) {
      paragraph.push(cursor.next().trim());
    }
    if (paragraph.length === 0) {
      cursor.next();
      continue;
    }
    blocks.push({ t: 'p', c: parseInline(paragraph.join(' ')) });
  }
  return blocks;
}

export function parseMarkdown(source: string): ParsedDocument {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks = parseBlocks(lines, new Set());
  const first = blocks[0];
  if (first !== undefined && first.t === 'h' && first.id === '__title__') {
    return { title: first.text, blocks: blocks.slice(1) };
  }
  return { title: undefined, blocks };
}

export function blockText(block: Block): string {
  switch (block.t) {
    case 'h':
    case 'p':
      return inlineText(block.c);
    case 'code':
      return block.v;
    case 'list':
      return block.items
        .map(
          (item) => inlineText(item.c) + (item.sub === undefined ? '' : ` ${blockText(item.sub)}`),
        )
        .join(' ');
    case 'table':
      return [...block.head, ...block.rows.flat()].map(inlineText).join(' ');
    case 'quote':
    case 'callout':
      return block.c.map(blockText).join(' ');
    case 'steps':
      return block.items.flat().map(blockText).join(' ');
    case 'directive':
    case 'hr':
      return '';
  }
}
