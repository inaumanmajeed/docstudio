import Link from 'next/link';
import type { Crumb } from '@/lib/seo';
import { breadcrumbLd } from '@/lib/seo';
import { JsonLd } from './JsonLd';

export function Breadcrumbs({ crumbs }: { readonly crumbs: readonly Crumb[] }): React.JSX.Element {
  const last = crumbs.length - 1;
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((crumb, index) => (
          <li key={crumb.path}>
            {index === last ? (
              <span aria-current="page">{crumb.name}</span>
            ) : (
              <Link href={crumb.path}>{crumb.name}</Link>
            )}
          </li>
        ))}
      </ol>
      <JsonLd data={breadcrumbLd(crumbs)} />
    </nav>
  );
}
