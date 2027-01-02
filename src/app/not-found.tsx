import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <main id="content" className="page">
      <header className="hero">
        <p className="eyebrow">404 · Not found</p>
        <h1>Page or project not found</h1>
        <p className="lead">
          The address you opened does not exist or has been moved. Return to the Projects page to
          continue.
        </p>
      </header>
      <div className="actions">
        <Link href="/projects" className="button button-primary">
          Back to Projects
        </Link>
      </div>
    </main>
  );
}
