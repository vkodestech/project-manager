import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Halaman tidak ditemukan',
};

export default function NotFound() {
  return (
    <main id="konten" className="page">
      <header className="hero">
        <p className="eyebrow">404 · Halaman tidak ditemukan</p>
        <h1>Halaman yang kamu cari tidak tersedia</h1>
        <p className="lead">
          Alamat yang kamu buka tidak ada atau sudah dipindahkan. Kembali ke halaman utama untuk
          melanjutkan.
        </p>
      </header>
      <div className="aksi">
        <Link href="/" className="tombol tombol-utama">
          Kembali ke halaman utama
        </Link>
      </div>
    </main>
  );
}
