'use client';

import Link from 'next/link';
import { Ikon, type NamaIkon } from './icons';
import { Avatar, Kbd } from './ui';
import { kelas } from '@/lib/format';
import type { Notifikasi } from '@/data/dashboard';

const IKON_NOTIF: Record<Notifikasi['jenis'], NamaIkon> = {
  cuti: 'calendar',
  absen: 'clock',
  gaji: 'wallet',
  orang: 'userPlus',
  laporan: 'chart',
  pengingat: 'bell',
};

export function PanelNotif({
  daftar,
  memuat,
  belumDibaca,
  onTandai,
  onTandaiSemua,
  onPilih,
}: {
  daftar: Notifikasi[];
  memuat: boolean;
  belumDibaca: number;
  onTandai: (id: string) => void;
  onTandaiSemua: () => void;
  onPilih: () => void;
}) {
  return (
    <div className="pop-panel notif-panel" id="panel-notif" role="region" aria-label="Pemberitahuan">
      <div className="notif-kepala">
        <div>
          <p className="eyebrow">Kotak masuk</p>
          <h2>Pemberitahuan</h2>
        </div>
        <button type="button" className="tombol-teks" onClick={onTandaiSemua} disabled={belumDibaca === 0}>
          Tandai semua dibaca
        </button>
      </div>
      <div className="notif-isi" aria-busy={memuat}>
        {memuat ? (
          <div className="notif-skeleton-daftar" aria-label="Memuat pemberitahuan">
            {[0, 1, 2, 3].map((i) => (
              <div className="notif-skeleton" key={i}>
                <span className="sk sk-bulat" />
                <div className="notif-skeleton-teks">
                  <span className="sk sk-garis lebar" />
                  <span className="sk sk-garis" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {belumDibaca === 0 && (
              <p className="notif-semua">
                <Ikon nama="checkCircle" ukuran={15} />
                Semua pemberitahuan sudah dibaca.
              </p>
            )}
            <ul className="notif-daftar">
              {daftar.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    className={kelas('notif-item', n.belumDibaca && 'baru')}
                    onClick={() => {
                      onTandai(n.id);
                      onPilih();
                    }}
                  >
                    <span className={`notif-ikon jenis-${n.jenis}`} aria-hidden="true">
                      <Ikon nama={IKON_NOTIF[n.jenis]} ukuran={17} />
                    </span>
                    <span className="notif-teks">
                      <strong>{n.judul}</strong>
                      <span>{n.isi}</span>
                      <time>{n.waktu}</time>
                    </span>
                    {n.belumDibaca && <span className="notif-tanda" aria-label="Belum dibaca" />}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

export function MenuProfil({
  tema,
  onTutup,
  onBantuan,
  onGantiTema,
  onKeluar,
}: {
  tema: 'light' | 'dark';
  onTutup: () => void;
  onBantuan: () => void;
  onGantiTema: () => void;
  onKeluar: () => void;
}) {
  return (
    <div className="pop-panel menu-profil" role="region" aria-label="Menu akun">
      <div className="profil-kartu">
        <Avatar nama="Ratna Puspitasari" id="VK-001" ukuran="md" />
        <div>
          <strong>Ratna Puspitasari</strong>
          <span>ratna.puspitasari@nusantara.co.id</span>
        </div>
      </div>
      <div className="menu-daftar">
        <Link href="/pengaturan" className="menu-item" onClick={onTutup}>
          <Ikon nama="settings" ukuran={17} />
          <span>Profil &amp; pengaturan</span>
        </Link>
        <button
          type="button"
          className="menu-item"
          onClick={() => {
            onTutup();
            onBantuan();
          }}
        >
          <Ikon nama="command" ukuran={17} />
          <span>Pintasan keyboard</span>
        </button>
        <button
          type="button"
          className="menu-item"
          onClick={() => {
            onTutup();
            onGantiTema();
          }}
        >
          <Ikon nama={tema === 'light' ? 'moon' : 'sun'} ukuran={17} />
          <span>Ganti ke mode {tema === 'light' ? 'gelap' : 'terang'}</span>
        </button>
      </div>
      <div className="menu-pisah" />
      <button
        type="button"
        className="menu-item menu-keluar"
        onClick={() => {
          onTutup();
          onKeluar();
        }}
      >
        <Ikon nama="logout" ukuran={17} />
        <span>Keluar dari demo</span>
      </button>
    </div>
  );
}

const PINTASAN: Array<{ label: string; tombol: string[] }> = [
  { label: 'Buka atau tutup pencarian cepat', tombol: ['Ctrl', 'K'] },
  { label: 'Buka pencarian cepat dari halaman', tombol: ['/'] },
  { label: 'Pilih hasil pencarian berikutnya / sebelumnya', tombol: ['↑', '↓'] },
  { label: 'Buka hasil yang dipilih', tombol: ['Enter'] },
  { label: 'Tutup dialog, panel, atau pencarian', tombol: ['Esc'] },
];

export function KontenBantuan() {
  return (
    <div className="bantuan-isi">
      <p className="bantuan-intro">
        VKBlue Template adalah demo dashboard admin dengan data contoh. Semua interaksi berjalan di browser — tidak ada data yang dikirim ke server.
      </p>
      <div className="pintasan-daftar">
        {PINTASAN.map((p) => (
          <div className="pintasan-baris" key={p.label}>
            <span>{p.label}</span>
            <span className="pintasan-tombol">
              {p.tombol.map((t) => <Kbd key={t}>{t}</Kbd>)}
            </span>
          </div>
        ))}
      </div>
      <div className="tips-kartu">
        <span className="tips-ikon"><Ikon nama="sparkles" ukuran={18} /></span>
        <div>
          <strong>Tips demo</strong>
          <p>
            Coba tambah karyawan, setujui pengajuan di Ringkasan, atau jalankan pembayaran di Penggajian. Muat ulang halaman untuk mengembalikan data ke kondisi awal.
          </p>
        </div>
      </div>
    </div>
  );
}
