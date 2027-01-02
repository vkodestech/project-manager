import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main id="content" className="auth-wrap">
      <div className="auth-card">
        <Link href="/" className="auth-brand" prefetch={false}>
          <span className="auth-brand-mark" aria-hidden="true">
            PM
          </span>
          <span>Project Manager</span>
        </Link>
        {children}
      </div>
    </main>
  );
}
