import Link from 'next/link';
import { SITE } from '@/lib/site';

export function SiteFooter(): React.JSX.Element {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <strong>{SITE.name}</strong>
            <p>{SITE.tagline}</p>
            <p>
              Version {SITE.version}, {SITE.license} license.
            </p>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li>
                <Link href="/features">Features</Link>
              </li>
              <li>
                <Link href="/features/visual-designer">Visual designer</Link>
              </li>
              <li>
                <Link href="/examples">Examples</Link>
              </li>
              <li>
                <Link href="/articles">Articles</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Documentation</h2>
            <ul>
              <li>
                <Link href="/docs/getting-started/quick-start">Quick start</Link>
              </li>
              <li>
                <Link href="/docs/api/overview">API reference</Link>
              </li>
              <li>
                <Link href="/docs/migration/upgrading-0-1-to-0-2">Migration</Link>
              </li>
              <li>
                <Link href="/docs/resources/changelog">Changelog</Link>
              </li>
              <li>
                <Link href="/docs/resources/faq">FAQ</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Project</h2>
            <ul>
              <li>
                <a href={SITE.repoUrl} rel="noopener noreferrer">
                  GitHub
                </a>
              </li>
              <li>
                <a href={SITE.npmUrl} rel="noopener noreferrer">
                  npm
                </a>
              </li>
              <li>
                <a href={SITE.issuesUrl} rel="noopener noreferrer">
                  Report an issue
                </a>
              </li>
              <li>
                <Link href="/privacy">Privacy</Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-note">
          <span>Copyright 2026 Nauman Majeed. Released under the MIT license.</span>
          <span>Examples use fictional sample data.</span>
        </div>
      </div>
    </footer>
  );
}
