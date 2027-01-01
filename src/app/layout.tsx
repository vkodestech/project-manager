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
    'Project Manager adalah aplikasi web multi-tim untuk mencatat proyek, membagi tugas, dan memantau progres lewat Board.',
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
  const tema = store.get('vk-tema')?.value === 'dark' ? 'dark' : 'light';
  const sisi = store.get('vk-side')?.value === 'ciut' ? 'ciut' : 'lebar';

  return (
    <html lang="id" data-theme={tema} data-side={sisi}>
      <body>
        <a className="lewati" href="#konten">
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
