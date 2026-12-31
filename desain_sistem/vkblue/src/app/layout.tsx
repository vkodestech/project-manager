import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/funnel-display/wght.css';
import '@fontsource-variable/funnel-sans/wght.css';
import './globals.css';
import './komponen.css';
import './overlay.css';
import './dasbor.css';
import './halaman.css';
import { AppShell } from '@/components/app-shell';
import { Providers, type Sisi, type Tema } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'VKBlue Template — Dashboard Admin',
    template: '%s · VKBlue Template',
  },
  description:
    'VKBlue Template adalah demo dashboard admin untuk mengelola karyawan, kehadiran, dan penggajian. Dibangun dengan Next.js, React, dan CSS tokens.',
  applicationName: 'VKBlue Template',
  authors: [{ name: 'VKBlue Template' }],
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EBECEE' },
    { media: '(prefers-color-scheme: dark)', color: '#08090B' },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const kue = await cookies();
  const tema: Tema = kue.get('vk-tema')?.value === 'dark' ? 'dark' : 'light';
  const sisi: Sisi = kue.get('vk-side')?.value === 'ciut' ? 'ciut' : 'lebar';
  const kurangiGerak = kue.get('vk-gerak')?.value === 'kurang';
  return (
    <html
      lang="id"
      data-theme={tema}
      data-side={sisi}
      data-gerak={kurangiGerak ? 'kurang' : 'normal'}
      suppressHydrationWarning
    >
      <body>
        <a className="lewati" href="#konten">Lewati ke konten utama</a>
        <Providers temaAwal={tema} sisiAwal={sisi} kurangiGerakAwal={kurangiGerak}>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
