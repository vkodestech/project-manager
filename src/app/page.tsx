import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Project Manager — fondasi siap',
};

const FONDASI = [
  'Next.js App Router + React + TypeScript ketat, port dev 3000',
  'PostgreSQL 16 + Prisma: skema multi-tim lengkap dan migration init',
  'Aturan domain: admin terakhir tidak bisa keluar, undangan hanya oleh admin, isolasi data per tim',
  'Tooling: ESLint, Vitest, Prisma validate/generate, Docker Compose lokal',
] as const;

export default function HomePage() {
  return (
    <main id="konten" className="page">
      <header className="hero">
        <p className="eyebrow">Hari 1 · Fondasi aplikasi</p>
        <h1>Project Manager — fondasi siap</h1>
        <p className="lead">
          Kerangka aplikasi web project manager multi-tim sudah terpasang. Halaman login, pendaftaran,
          reset kata sandi, daftar proyek, dan Board dikerjakan pada hari 2–3.
        </p>
      </header>

      <section className="kartu" aria-labelledby="judul-fondasi">
        <h2 id="judul-fondasi">Yang sudah disiapkan</h2>
        <ul className="daftar-siap">
          {FONDASI.map((item) => (
            <li key={item}>
              <span className="lencana ok" aria-hidden="true">
                siap
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="kartu" aria-labelledby="judul-berikutnya">
        <h2 id="judul-berikutnya">Berikutnya (hari 2–3)</h2>
        <ul className="daftar-siap">
          <li>
            <span className="lencana" aria-hidden="true">
              auth
            </span>
            <span>Daftar, login, dan lupa kata sandi dengan sesi yang aman.</span>
          </li>
          <li>
            <span className="lencana" aria-hidden="true">
              proyek
            </span>
            <span>Daftar proyek per tim beserta pengelolaan anggota dan peran.</span>
          </li>
          <li>
            <span className="lencana" aria-hidden="true">
              board
            </span>
            <span>Board To Do, In Progress, Review, Done dengan urutan kartu tersimpan.</span>
          </li>
        </ul>
        <p className="catatan">
          Syarat rilis: tes isolasi API dan E2E UI (Playwright) antar-tim wajib lulus sebelum rilis,
          bukan hanya tes kebijakan domain.
        </p>
      </section>
    </main>
  );
}
