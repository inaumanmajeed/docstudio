'use client';

export default function GlobalError({ reset }: { readonly reset: () => void }): React.JSX.Element {
  return (
    <html lang="en">
      <body>
        <main>
          <h1>Something went wrong</h1>
          <p>The site could not be shown.</p>
          <button type="button" onClick={reset}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
