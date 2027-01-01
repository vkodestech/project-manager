import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Halaman tidak ditemukan',
};

export default function NotFound() {
  return (
    <main id="konten" className="page">
      <header className="hero">
        <p className="eyebrow">404 · Tidak ditemukan</p>
        <h1>Halaman atau proyek tidak ditemukan</h1>
        <p className="lead">
          Alamat yang Anda buka tidak ada atau sudah dipindahkan. Kembali ke halaman Proyek untuk
          melanjutkan.
        </p>
      </header>
      <div className="aksi">
        <Link href="/proyek" className="tombol tombol-utama">
          Kembali ke Proyek
        </Link>
      </div>
    </main>
  );
}
