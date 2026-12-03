import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Prose } from '@/components/Prose';
import { renderMarkdown } from '@/lib/markdown';
import { loadCollection } from '@/lib/content';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Privacy',
  description:
    'How the DocStudio website handles data: no accounts, no cookies by default, and optional analytics that load only when configured and after consent for Google Analytics.',
  path: '/privacy',
});

export default async function PrivacyPage(): Promise<React.JSX.Element> {
  const entry = loadCollection('pages').find((item) => item.slug === 'privacy');
  const rendered = await renderMarkdown(entry?.body ?? '');
  return (
    <div className="wrap">
      <header className="page-head">
        <Breadcrumbs
          crumbs={[
            { name: 'Home', path: '/' },
            { name: 'Privacy', path: '/privacy' },
          ]}
        />
        <h1>Privacy</h1>
      </header>
      <Prose html={rendered.html} />
    </div>
  );
}
