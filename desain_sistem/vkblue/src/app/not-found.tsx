import type { Metadata } from 'next';
import Link from 'next/link';
import { Ikon } from '@/components/icons';

export const metadata: Metadata = {
  title: 'Halaman tidak ditemukan',
};

export default function TidakDitemukan() {
  return (
    <div className="page halaman-404">
      <div className="kartu kartu-404">
        <span className="kode-404" aria-hidden="true">404</span>
        <span className="ikon-404" aria-hidden="true"><Ikon nama="search" ukuran={24} /></span>
        <p className="eyebrow">Halaman tidak ditemukan</p>
        <h1>Sepertinya kamu tersesat di luar jadwal.</h1>
        <p className="page-sub">Alamat yang kamu buka tidak tersedia di VKBlue Template. Kembali ke ringkasan atau pilih halaman lain lewat menu.</p>
        <div className="aksi-404">
          <Link href="/" className="tombol tombol-utama">
            <Ikon nama="grid" ukuran={17} />
            Kembali ke Ringkasan
          </Link>
          <Link href="/karyawan" className="tombol">
            <Ikon nama="users" ukuran={17} />
            Lihat Karyawan
          </Link>
        </div>
      </div>
    </div>
  );
}
