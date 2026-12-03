import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { getFeatures } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Features',
  description:
    'What DocStudio does today: a visual designer, dynamic data binding, browser printing and server PDF, tables, and right-to-left documents for Arabic and Urdu.',
  path: '/features',
});

export default function FeaturesPage(): React.JSX.Element {
  const features = getFeatures();
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Features', path: '/features' },
          ]}
        />
        <h1>Features</h1>
        <p className="lead">
          Only capabilities that exist in the released package are listed. Each page links to the
          documentation and states its limits.
        </p>
      </header>
      <div className="example-grid">
        {features.map((feature) => (
          <Link className="card" href={feature.url} key={feature.slug}>
            {feature.image === undefined ? null : (
              <div className="card-media">
                <Image
                  src={feature.image}
                  width={1440}
                  height={900}
                  sizes="(min-width: 1000px) 340px, 90vw"
                  alt={feature.imageAlt ?? ''}
                />
              </div>
            )}
            <div className="card-body">
              <h2 className="card-title">{feature.title}</h2>
              <p>{feature.summary}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
