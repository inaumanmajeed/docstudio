import type { Metadata } from 'next';
import { absoluteUrl, IS_DOMAIN_CONFIGURED, SITE } from './site';

export const OG_IMAGE = {
  url: '/brand/og.png',
  width: 1200,
  height: 630,
  alt: 'The DocStudio visual designer showing a laboratory report template',
} as const;

export interface PageMeta {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly kind?: 'website' | 'article';
  readonly absoluteTitle?: boolean;
  readonly noindex?: boolean;
}

export function pageMetadata(meta: PageMeta): Metadata {
  const indexable = IS_DOMAIN_CONFIGURED && meta.noindex !== true;
  const fullTitle = meta.absoluteTitle === true ? meta.title : `${meta.title} | ${SITE.name}`;
  return {
    title: meta.absoluteTitle === true ? { absolute: meta.title } : meta.title,
    description: meta.description,
    alternates: { canonical: absoluteUrl(meta.path) },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false, nocache: true },
    openGraph: {
      type: meta.kind ?? 'website',
      siteName: SITE.name,
      locale: SITE.locale,
      title: fullTitle,
      description: meta.description,
      url: absoluteUrl(meta.path),
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: meta.description,
      images: [OG_IMAGE.url],
    },
  };
}

export interface Crumb {
  readonly name: string;
  readonly path: string;
}

export function breadcrumbLd(crumbs: readonly Crumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function websiteLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: absoluteUrl('/'),
    description: SITE.description,
    inLanguage: 'en',
  };
}

export function organizationLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.name,
    url: absoluteUrl('/'),
    sameAs: [SITE.repoUrl, SITE.npmUrl],
  };
}

export function softwareLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE.name,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Node.js 20.19 or later, modern browsers',
    softwareVersion: SITE.version,
    description: SITE.description,
    url: absoluteUrl('/'),
    downloadUrl: SITE.npmUrl,
    license: 'https://opensource.org/license/mit',
    sameAs: [SITE.repoUrl, SITE.npmUrl],
    programmingLanguage: 'TypeScript',
  };
}

export interface ArticleLd {
  readonly headline: string;
  readonly description: string;
  readonly path: string;
  readonly updated: string;
  readonly kind: 'TechArticle' | 'Article';
}

export function articleLd(article: ArticleLd): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': article.kind,
    headline: article.headline,
    description: article.description,
    url: absoluteUrl(article.path),
    mainEntityOfPage: absoluteUrl(article.path),
    ...(article.updated === '' ? {} : { dateModified: article.updated }),
    inLanguage: 'en',
    publisher: { '@type': 'Organization', name: SITE.name, url: absoluteUrl('/') },
  };
}

export function serializeLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
