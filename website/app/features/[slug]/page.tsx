import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { Prose } from '@/components/Prose';
import { getFeatures, resolveArticle } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';
import { articleLd, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

interface Params {
  readonly slug: string;
}

export function generateStaticParams(): Params[] {
  return getFeatures().map((feature) => ({ slug: feature.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const feature = getFeatures().find((item) => item.slug === slug);
  if (feature === undefined) return {};
  return pageMetadata({
    title: feature.title,
    description: feature.description,
    path: feature.url,
  });
}

export default async function FeaturePage({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const feature = getFeatures().find((item) => item.slug === slug);
  if (feature === undefined) notFound();
  const rendered = await renderMarkdown(feature.body, { resolveArticle });
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Features', path: '/features' },
            { name: feature.title, path: feature.url },
          ]}
        />
        <h1>{feature.title}</h1>
        <p className="lead">{feature.summary}</p>
      </header>
      {feature.image === undefined ? null : (
        <figure className="shot">
          <Image
            src={feature.image}
            width={2880}
            height={1800}
            sizes="(min-width: 1200px) 1100px, 100vw"
            alt={feature.imageAlt ?? ''}
          />
          {feature.imageAlt === undefined ? null : <figcaption>{feature.imageAlt}</figcaption>}
        </figure>
      )}
      <div className="section">
        <Prose html={rendered.html} />
        {feature.related.length === 0 ? null : (
          <>
            <h2 className="card-title" style={{ marginTop: '3rem' }}>
              Related documentation
            </h2>
            <ul>
              {feature.related.map((href) => (
                <li key={href}>
                  <Link href={href}>
                    {href.replace('/docs/', '').replace(/-/g, ' ').replace(/\//g, ': ')}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <JsonLd
        data={articleLd({
          headline: feature.title,
          description: feature.description,
          path: feature.url,
          updated: feature.updated,
          kind: 'TechArticle',
        })}
      />
    </div>
  );
}
