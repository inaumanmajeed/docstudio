import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { getArticles } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Articles on dynamic document generation',
  description:
    'Practical articles on generating PDFs and documents from JSON in React and TypeScript: templates, printing, server rendering, reports and Arabic and Urdu.',
  path: '/articles',
});

export default function ArticlesPage(): React.JSX.Element {
  const articles = getArticles();
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Articles', path: '/articles' },
          ]}
        />
        <h1>Articles</h1>
        <p className="lead">
          Implementation notes and trade-offs, written against DocStudio 0.2.0.
        </p>
      </header>
      <ul className="article-list">
        {articles.map((article) => (
          <li key={article.slug}>
            <span className="tag">{article.category}</span>
            <h2>
              <Link href={article.url}>{article.title}</Link>
            </h2>
            <p>{article.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
