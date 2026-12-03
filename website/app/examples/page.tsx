import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { EXAMPLES, exampleImageSize } from '@/lib/examples';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Examples: invoice, report, certificate and more',
  description:
    'Six DocStudio templates with source and rendered output: invoice, laboratory report, business report, financial statement, certificate and inventory report.',
  path: '/examples',
});

export default function ExamplesPage(): React.JSX.Element {
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Examples', path: '/examples' },
          ]}
        />
        <h1>Examples</h1>
        <p className="lead">
          Six complete templates with their data. Every image is rendered by the published package
          from the source shown on its page. All names and figures are fictional.
        </p>
      </header>
      <div className="example-grid">
        {EXAMPLES.map((example) => {
          const size = exampleImageSize(example.slug);
          return (
            <Link className="card" href={`/examples/${example.slug}`} key={example.slug}>
              <div className="card-media">
                <Image
                  src={`/examples/${example.slug}.webp`}
                  width={size.width}
                  height={size.height}
                  sizes="(min-width: 1000px) 340px, 90vw"
                  alt={example.alt}
                  loading="lazy"
                />
              </div>
              <div className="card-body">
                <h2 className="card-title">{example.title}</h2>
                <p>{example.summary}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
