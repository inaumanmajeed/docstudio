import type { Article, DocsContent, SectionMeta } from './types.js';

export interface Route {
  readonly section: SectionMeta;
  readonly article: Article | undefined;
  readonly hash: string;
}

export function hrefOf(article: Article): string {
  return `/docs/${article.section}/${article.id}`;
}

export function sectionArticles(content: DocsContent, section: SectionMeta): readonly Article[] {
  return section.groups
    .flatMap((group) => group.articles)
    .flatMap((id) => {
      const article = content.articles[id];
      return article === undefined ? [] : [article];
    });
}

export function defaultSection(content: DocsContent): SectionMeta | undefined {
  return content.sections[0];
}

export function resolveRoute(
  content: DocsContent,
  pathname: string,
  hash: string,
): Route | undefined {
  const first = defaultSection(content);
  if (first === undefined) return undefined;
  const parts = pathname.split('/').filter((part) => part !== '');
  if (parts[0] !== 'docs') return undefined;
  if (parts.length === 1) {
    return { section: first, article: sectionArticles(content, first)[0], hash };
  }
  const section = content.sections.find((item) => item.id === parts[1]);
  if (section === undefined) return undefined;
  if (parts.length === 2) {
    return { section, article: sectionArticles(content, section)[0], hash };
  }
  const article = content.articles[parts[2] ?? ''];
  if (article === undefined || article.section !== section.id) return undefined;
  return { section, article, hash };
}

export function neighbours(
  content: DocsContent,
  article: Article,
): { readonly previous: Article | undefined; readonly next: Article | undefined } {
  const section = content.sections.find((item) => item.id === article.section);
  if (section === undefined) return { previous: undefined, next: undefined };
  const list = sectionArticles(content, section);
  const at = list.findIndex((item) => item.id === article.id);
  return { previous: list[at - 1], next: list[at + 1] };
}

export function groupOf(content: DocsContent, article: Article): string {
  const section = content.sections.find((item) => item.id === article.section);
  return section?.groups.find((group) => group.id === article.group)?.title ?? '';
}
