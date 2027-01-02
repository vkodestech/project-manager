import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { BrandLogo, LogoMark } from '@/components/shell/logo';

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <main id="content" className="auth-wrap">
      <div className="auth-card">
        <Link
          href="/"
          className="auth-brand"
          prefetch={false}
          style={
            {
              gap: '10px',
              '--logo-mark-size': '36px',
              '--logo-mark-radius': '11px',
              '--logo-mark-glyph': '18px',
            } as CSSProperties
          }
        >
          <LogoMark />
          <BrandLogo variant="inline" />
        </Link>
        {children}
      </div>
    </main>
  );
}
