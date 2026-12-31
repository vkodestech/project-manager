import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HalamanKaryawan } from './konten';

export const metadata: Metadata = { title: 'Karyawan' };

export default function Page() {
  return (
    <Suspense fallback={<div className="page"><div className="kerangka-halaman" aria-label="Memuat halaman" /></div>}>
      <HalamanKaryawan />
    </Suspense>
  );
}
