import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { Prose } from '@/components/Prose';
import { getArticles, resolveArticle } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';
import { articleLd, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

interface Params {
  readonly slug: string;
}

export function generateStaticParams(): Params[] {
  return getArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticles().find((item) => item.slug === slug);
  if (article === undefined) return {};
  return pageMetadata({
    title: article.title,
    description: article.description,
    path: article.url,
    kind: 'article',
  });
}

export default async function ArticlePage({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const article = getArticles().find((item) => item.slug === slug);
  if (article === undefined) notFound();
  const rendered = await renderMarkdown(article.body, { resolveArticle });
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Articles', path: '/articles' },
            { name: article.title, path: article.url },
          ]}
        />
        <span className="tag">{article.category}</span>
        <h1>{article.title}</h1>
        <p className="lead">{article.description}</p>
        <p className="meta-line">Last updated {article.updated}</p>
      </header>
      <Prose html={rendered.html} />
      <p>
        Related: <Link href={article.feature}>the matching feature page</Link> and the{' '}
        <Link href="/docs/getting-started/quick-start">quick start</Link>.
      </p>
      <JsonLd
        data={articleLd({
          headline: article.title,
          description: article.description,
          path: article.url,
          updated: article.updated,
          kind: 'TechArticle',
        })}
      />
    </div>
  );
}
