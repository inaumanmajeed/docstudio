import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'The page you asked for does not exist on the DocStudio website.',
  robots: { index: false, follow: false },
};

export default function NotFound(): React.JSX.Element {
  return (
    <div className="wrap not-found">
      <p className="eyebrow">404</p>
      <h1>This page does not exist</h1>
      <p className="lead">
        The address may have changed or never existed. Try the documentation or the examples.
      </p>
      <p>
        <Link className="button button-primary" href="/docs">
          Open the documentation
        </Link>
      </p>
    </div>
  );
}
