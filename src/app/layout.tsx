import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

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

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <a className="lewati" href="#konten">
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
