'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Detail teknis hanya dikirim ke log server lewat digest; jangan tampilkan ke pengguna.
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        event: 'ui.error_boundary',
        digest: error.digest ?? null,
      }),
    );
  }, [error.digest]);

  return (
    <main id="konten" className="page">
      <header className="hero">
        <p className="eyebrow">Terjadi kesalahan</p>
        <h1>Ada yang tidak beres</h1>
        <p className="lead">
          Maaf, halaman ini gagal dimuat. Silakan coba lagi; bila masih gagal, hubungi admin sistem.
        </p>
      </header>
      <div className="aksi">
        <button type="button" className="tombol tombol-utama" onClick={reset}>
          Coba lagi
        </button>
      </div>
    </main>
  );
}
