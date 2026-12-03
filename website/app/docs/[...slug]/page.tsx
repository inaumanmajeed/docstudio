import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DocNav } from '@/components/DocNav';
import { JsonLd } from '@/components/JsonLd';
import { Prose } from '@/components/Prose';
import { docNeighbours, getAllDocs, getDoc, getNav, resolveArticle } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';
import { articleLd, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

interface Params {
  readonly slug: string[];
}

export function generateStaticParams(): Params[] {
  return getAllDocs().map((doc) => ({ slug: doc.slug.split('/') }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = getDoc(slug);
  if (doc === undefined) return {};
  return pageMetadata({ title: doc.title, description: doc.description, path: doc.url });
}

export default async function DocPage({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const doc = getDoc(slug);
  if (doc === undefined) notFound();
  const rendered = await renderMarkdown(doc.body, { resolveArticle });
  const { prev, next } = docNeighbours(doc);
  return (
    <div className="wrap doc-layout">
      <aside className="doc-side">
        <details className="doc-menu-toggle">
          <summary>Documentation menu</summary>
          <DocNav nav={getNav()} current={doc.url} />
        </details>
        <div className="doc-side-full">
          <DocNav nav={getNav()} current={doc.url} />
        </div>
      </aside>
      <article>
        <Breadcrumbs
          crumbs={[
            { name: 'Docs', path: '/docs' },
            { name: doc.title, path: doc.url },
          ]}
        />
        <h1 className="doc-title">{doc.title}</h1>
        <p className="lead">{doc.description}</p>
        <Prose html={rendered.html} />
        {doc.updated === undefined ? null : <p className="meta-line">Last updated {doc.updated}</p>}
        <nav className="pager" aria-label="Previous and next">
          {prev === undefined ? (
            <span />
          ) : (
            <Link href={prev.url} rel="prev">
              <small>Previous</small>
              {prev.title}
            </Link>
          )}
          {next === undefined ? null : (
            <Link href={next.url} rel="next" className="next">
              <small>Next</small>
              {next.title}
            </Link>
          )}
        </nav>
        <JsonLd
          data={articleLd({
            headline: doc.title,
            description: doc.description,
            path: doc.url,
            updated: doc.updated ?? '',
            kind: 'TechArticle',
          })}
        />
      </article>
      <aside className="doc-toc" aria-label="On this page">
        {rendered.headings.length === 0 ? null : (
          <>
            <h2>On this page</h2>
            <ul>
              {rendered.headings
                .filter((heading) => heading.depth === 2 || doc.origin !== 'api')
                .map((heading) => (
                  <li key={heading.id} className={`depth-${String(heading.depth)}`}>
                    <a href={`#${heading.id}`}>{heading.text}</a>
                  </li>
                ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}
