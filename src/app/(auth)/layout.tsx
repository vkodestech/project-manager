import Link from 'next/link';
import type { ReactNode } from 'react';

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main id="konten" className="auth-wrap">
      <div className="auth-kartu">
        <Link href="/" className="auth-merek" prefetch={false}>
          <span className="auth-merek-tanda" aria-hidden="true">
            PM
          </span>
          <span>Project Manager</span>
        </Link>
        {children}
      </div>
    </main>
  );
}
