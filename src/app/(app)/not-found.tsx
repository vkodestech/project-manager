import Link from 'next/link';

export default function AppNotFound() {
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">404 · Not found</p>
          <h1>Page or project not found</h1>
          <p className="page-sub">
            The address you opened does not exist, has been moved, or is outside the teams you can
            access.
          </p>
        </div>
      </header>
      <div className="actions">
        <Link href="/projects" className="button button-primary">
          Back to Projects
        </Link>
      </div>
    </div>
  );
}
