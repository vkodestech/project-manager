import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Akses ditolak',
};

export default function TidakDiizinkanPage() {
  return (
    <div className="page">
      <header className="page-kepala">
        <div className="page-judul">
          <p className="eyebrow">403 · Akses ditolak</p>
          <h1>Anda tidak memiliki akses ke halaman ini</h1>
          <p className="page-sub">
            Halaman atau aksi ini hanya tersedia untuk admin tim. Hubungi admin tim Anda bila Anda
            memerlukan akses.
          </p>
        </div>
      </header>
      <div className="aksi">
        <Link href="/proyek" className="tombol tombol-utama">
          Kembali ke Proyek
        </Link>
      </div>
    </div>
  );
}
