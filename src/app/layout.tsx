import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/funnel-display/wght.css';
import '@fontsource-variable/funnel-sans/wght.css';
import './globals.css';
import './shell.css';

export const metadata: Metadata = {
  title: {
    default: 'Project Manager',
    template: '%s · Project Manager',
  },
  description:
    'Project Manager is a multi-team web app for tracking projects, assigning tasks, and monitoring progress on the Board.',
  applicationName: 'Project Manager',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EBECEE' },
    { media: '(prefers-color-scheme: dark)', color: '#08090B' },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const store = await cookies();
  const theme = store.get('vk-theme')?.value === 'dark' ? 'dark' : 'light';
  const side = store.get('vk-side')?.value === 'collapsed' ? 'collapsed' : 'expanded';

  return (
    // Browser extensions (e.g. LastPass) inject attributes on <html> before hydration;
    // suppress warnings for those attributes while keeping the SSR'd theme/side intact.
    <html lang="en" data-theme={theme} data-side={side} suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#content">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
