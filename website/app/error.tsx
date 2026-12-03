'use client';

export default function ErrorPage({ reset }: { readonly reset: () => void }): React.JSX.Element {
  return (
    <div className="wrap not-found">
      <p className="eyebrow">Error</p>
      <h1>Something went wrong</h1>
      <p className="lead">The page could not be shown. You can try again.</p>
      <button type="button" className="button button-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
