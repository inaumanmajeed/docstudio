import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Code } from '@/components/Code';
import { CopyButton } from '@/components/CopyButton';
import { JsonLd } from '@/components/JsonLd';
import { EXAMPLES, exampleImageSize, exampleSource, getExample } from '@/lib/examples';
import { articleLd, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;

interface Params {
  readonly slug: string;
}

export function generateStaticParams(): Params[] {
  return EXAMPLES.map((example) => ({ slug: example.slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const example = getExample(slug);
  if (example === undefined) return {};
  return pageMetadata({
    title: `${example.title} template example`,
    description: example.description,
    path: `/examples/${slug}`,
  });
}

const USAGE = `import { renderDocument } from 'docstudio';
import template from './template.json' with { type: 'json' };
import data from './data.json' with { type: 'json' };

const result = renderDocument(template, data, { target: 'print' });
if (!result.ok) {
  throw new Error(result.diagnostics.map((item) => item.message).join('; '));
}
const html = result.html;`;

export default async function ExamplePage({
  params,
}: {
  readonly params: Promise<Params>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  const example = getExample(slug);
  if (example === undefined) notFound();
  const source = exampleSource(slug);
  const size = exampleImageSize(slug);
  const path = `/examples/${slug}`;
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Examples', path: '/examples' },
            { name: example.title, path },
          ]}
        />
        <h1>{example.title} template</h1>
        <p className="lead">{example.summary}</p>
      </header>
      <div className="example-view">
        <div className="paper">
          <Image
            src={`/examples/${slug}.webp`}
            width={size.width}
            height={size.height}
            sizes="(min-width: 1000px) 50vw, 90vw"
            alt={example.alt}
            preload
          />
        </div>
        <div>
          <h2>What it demonstrates</h2>
          <ul>
            {example.demonstrates.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>
            Rendered with the <code>screen</code> target. In print and PDF output page numbers show
            the real total and long tables continue onto further pages. See{' '}
            <Link href="/docs/concepts/pagination">pagination</Link>.
          </p>
          <h2>Use it</h2>
          <Code lang="ts" title="render.ts" code={USAGE} />
        </div>
      </div>
      <section className="section">
        <h2>Get the files</h2>
        <p>
          Copy the template and the sample data as JSON, save them as <code>template.json</code> and{' '}
          <code>data.json</code>, and use the snippet above to render them.
        </p>
        <div className="copy-row">
          <CopyButton text={source.template} label="Copy template.json" />
          <CopyButton text={source.data} label="Copy data.json" />
        </div>
      </section>
      <JsonLd
        data={articleLd({
          headline: `${example.title} template example`,
          description: example.description,
          path,
          updated: '',
          kind: 'TechArticle',
        })}
      />
    </div>
  );
}
