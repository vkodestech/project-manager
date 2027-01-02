'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Technical details are only sent to the server log via digest; never show them to users.
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        event: 'ui.error_boundary',
        digest: error.digest ?? null,
      }),
    );
  }, [error.digest]);

  return (
    <main id="content" className="page">
      <header className="hero">
        <p className="eyebrow">An error occurred</p>
        <h1>Something went wrong</h1>
        <p className="lead">
          Sorry, this page failed to load. Please try again; if it still fails, contact your system
          administrator.
        </p>
      </header>
      <div className="actions">
        <button type="button" className="button button-primary" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
