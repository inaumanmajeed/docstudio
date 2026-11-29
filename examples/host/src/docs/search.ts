import { blockText, parseMarkdown } from './markdown-parser.js';
import type { Article, DocsContent } from './types.js';

export interface SearchEntry {
  readonly articleId: string;
  readonly heading: string;
  readonly anchor: string | undefined;
  readonly text: string;
  readonly weight: number;
}

export interface SearchHit {
  readonly articleId: string;
  readonly heading: string;
  readonly anchor: string | undefined;
  readonly snippet: string;
  readonly score: number;
}

export interface SearchIndex {
  readonly entries: readonly SearchEntry[];
  readonly titles: Readonly<Record<string, string>>;
}

export function symbolAnchor(name: string): string {
  return `sym-${name}`;
}

function articleEntries(article: Article): SearchEntry[] {
  const entries: SearchEntry[] = [
    {
      articleId: article.id,
      heading: article.title,
      anchor: undefined,
      text: `${article.summary} ${article.keywords.join(' ')}`,
      weight: 8,
    },
  ];
  if (article.kind !== 'markdown') return entries;
  let heading = article.title;
  let anchor: string | undefined;
  let buffer: string[] = [];
  const flush = (): void => {
    if (buffer.length > 0) {
      entries.push({ articleId: article.id, heading, anchor, text: buffer.join(' '), weight: 1 });
    }
    buffer = [];
  };
  for (const block of parseMarkdown(article.body).blocks) {
    if (block.t === 'h') {
      flush();
      heading = block.text;
      anchor = block.id;
      entries.push({ articleId: article.id, heading, anchor, text: block.text, weight: 5 });
    } else buffer.push(blockText(block));
  }
  flush();
  return entries;
}

export function buildIndex(content: DocsContent): SearchIndex {
  const entries: SearchEntry[] = [];
  const titles: Record<string, string> = {};
  for (const article of Object.values(content.articles)) {
    titles[article.id] = article.title;
    entries.push(...articleEntries(article));
    if (article.kind === 'api' && article.module !== undefined) {
      const symbols = content.api[article.module] ?? [];
      const notes = content.notes[article.module] ?? {};
      for (const symbol of symbols) {
        entries.push({
          articleId: article.id,
          heading: symbol.name,
          anchor: symbolAnchor(symbol.name),
          text: `${symbol.kind} ${notes[symbol.name]?.purpose ?? ''}`,
          weight: 7,
        });
      }
    }
  }
  return { entries, titles };
}

function tokens(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9$_.]+/)
    .filter((token) => token.length > 0);
}

function snippetOf(text: string, needle: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const at = clean.toLowerCase().indexOf(needle);
  if (at < 0) return clean.slice(0, 140);
  const start = Math.max(0, at - 50);
  const end = Math.min(clean.length, at + needle.length + 90);
  return `${start > 0 ? '...' : ''}${clean.slice(start, end)}${end < clean.length ? '...' : ''}`;
}

export function search(index: SearchIndex, query: string, limit = 20): SearchHit[] {
  const words = tokens(query);
  if (words.length === 0) return [];
  const best = new Map<string, SearchHit>();
  for (const entry of index.entries) {
    const haystack = `${entry.heading} ${entry.text}`.toLowerCase();
    const heading = entry.heading.toLowerCase();
    const title = (index.titles[entry.articleId] ?? '').toLowerCase();
    let score = 0;
    let matched = 0;
    for (const word of words) {
      if (!haystack.includes(word) && !title.includes(word)) continue;
      matched += 1;
      score += entry.weight;
      if (heading === word) score += 20;
      else if (heading.startsWith(word)) score += 8;
      else if (heading.includes(word)) score += 4;
      if (title.includes(word)) score += 2;
    }
    if (matched < words.length) continue;
    const key = `${entry.articleId}#${entry.anchor ?? ''}`;
    const hit: SearchHit = {
      articleId: entry.articleId,
      heading: entry.heading,
      anchor: entry.anchor,
      snippet: snippetOf(entry.text, words[0] ?? ''),
      score,
    };
    const previous = best.get(key);
    if (previous === undefined || previous.score < score) best.set(key, hit);
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
