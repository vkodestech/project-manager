import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Access denied',
};

export default function ForbiddenPage() {
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title">
          <p className="eyebrow">403 · Access denied</p>
          <h1>You do not have access to this page</h1>
          <p className="page-sub">
            This page or action is only available to team admins. Contact your team admin if you
            need access.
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
