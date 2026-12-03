import Link from 'next/link';
import { SITE } from '@/lib/site';
import { Logo } from './Logo';
import { MainNav, MobileMenu } from './MainNav';
import { SearchDialog } from './SearchDialog';
import { ThemeToggle } from './ThemeToggle';

export function SiteHeader(): React.JSX.Element {
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="brand">
          <Logo />
          {SITE.name}
        </Link>
        <MainNav />
        <div className="header-tools">
          <SearchDialog />
          <a className="nav-link header-link" href={SITE.repoUrl} rel="noopener noreferrer">
            GitHub
          </a>
          <a className="nav-link header-link" href={SITE.npmUrl} rel="noopener noreferrer">
            npm
          </a>
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
