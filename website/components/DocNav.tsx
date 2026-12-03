import Link from 'next/link';
import type { NavSection } from '@/lib/content';

export function DocNav({
  nav,
  current,
}: {
  readonly nav: readonly NavSection[];
  readonly current: string;
}): React.JSX.Element {
  return (
    <nav aria-label="Documentation">
      {nav.map((section) => {
        const open = section.groups.some((group) =>
          group.links.some((link) => link.url === current),
        );
        return (
          <details key={section.id} open={open}>
            <summary>{section.title}</summary>
            {section.groups.map((group) => (
              <div key={group.title}>
                {section.groups.length > 1 ? <h3>{group.title}</h3> : null}
                <ul>
                  {group.links.map((link) => (
                    <li key={link.url}>
                      <Link
                        href={link.url}
                        aria-current={link.url === current ? 'page' : undefined}
                      >
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        );
      })}
    </nav>
  );
}
