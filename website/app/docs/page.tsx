import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { getNav } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Documentation',
  description:
    'DocStudio documentation: getting started, core concepts, guides, the API reference for every module, migration notes and the designer user guide.',
  path: '/docs',
});

export default function DocsIndex(): React.JSX.Element {
  const nav = getNav();
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Docs', path: '/docs' },
          ]}
        />
        <h1>Documentation</h1>
        <p className="lead">
          Install DocStudio, render your first document, then go deeper. Press <kbd>/</kbd> to
          search every page.
        </p>
      </header>
      <div className="example-grid">
        {nav.map((section) => {
          const first = section.groups[0]?.links[0];
          const count = section.groups.reduce((total, group) => total + group.links.length, 0);
          if (first === undefined) return null;
          return (
            <Link className="card" href={first.url} key={section.id}>
              <div className="card-body">
                <h2 className="card-title">{section.title}</h2>
                <p>
                  {count} {count === 1 ? 'page' : 'pages'}. Starts with {first.title}.
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
