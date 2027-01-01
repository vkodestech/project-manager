import Link from 'next/link';

export default function AppNotFound() {
  return (
    <div className="page">
      <header className="page-kepala">
        <div className="page-judul">
          <p className="eyebrow">404 · Tidak ditemukan</p>
          <h1>Halaman atau proyek tidak ditemukan</h1>
          <p className="page-sub">
            Alamat yang Anda buka tidak ada, sudah dipindahkan, atau berada di luar tim yang dapat
            Anda akses.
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
