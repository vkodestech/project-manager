'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Ikon, type NamaIkon } from './icons';
import { Avatar, Kbd } from './ui';
import { KARYAWAN } from '@/data/employees';

type Hasil = {
  id: string;
  judul: string;
  sub: string;
  href: string;
  grup: 'Halaman' | 'Karyawan';
  ikon: NamaIkon;
  avatar?: { nama: string; id: string };
};

const HALAMAN: Hasil[] = [
  { id: 'p-ringkasan', judul: 'Ringkasan', sub: 'Dasbor utama & antrean persetujuan', href: '/', grup: 'Halaman', ikon: 'grid' },
  { id: 'p-analitik', judul: 'Analitik', sub: 'Tren tenaga kerja & kehadiran', href: '/analitik', grup: 'Halaman', ikon: 'chart' },
  { id: 'p-kehadiran', judul: 'Kehadiran', sub: 'Log absensi harian & kalender', href: '/kehadiran', grup: 'Halaman', ikon: 'calendar' },
  { id: 'p-karyawan', judul: 'Karyawan', sub: 'Direktori, saringan, dan tambah karyawan', href: '/karyawan', grup: 'Halaman', ikon: 'users' },
  { id: 'p-penggajian', judul: 'Penggajian', sub: 'Siklus payroll & slip gaji', href: '/penggajian', grup: 'Halaman', ikon: 'wallet' },
  { id: 'p-pengaturan', judul: 'Pengaturan', sub: 'Profil perusahaan, tema, notifikasi, peran', href: '/pengaturan', grup: 'Halaman', ikon: 'settings' },
];

const SEMUA_KARYAWAN: Hasil[] = KARYAWAN.map((k) => ({
  id: `k-${k.id}`,
  judul: k.nama,
  sub: `${k.posisi} · ${k.cabang}`,
  href: `/karyawan?cari=${encodeURIComponent(k.nama)}`,
  grup: 'Karyawan',
  ikon: 'users',
  avatar: { nama: k.nama, id: k.id },
}));

const ID_HASIL = 'palet-hasil';

export function CommandPalette({ buka, tutup }: { buka: boolean; tutup: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pemicuRef = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const [q, setQ] = useState('');
  const [aktif, setAktif] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka) {
      const fokus = document.activeElement;
      const terlihat = (el: HTMLElement | null): el is HTMLElement => !!el && el.offsetParent !== null;
      const pemicu = fokus instanceof HTMLElement && fokus !== document.body ? fokus : null;
      const cadangan = [document.querySelector<HTMLElement>('.cari-pemicu'), document.querySelector<HTMLElement>('.cari-ponsel')].find(terlihat) ?? null;
      pemicuRef.current = pemicu ?? cadangan;
      setQ('');
      setAktif(0);
      if (!d.open) d.showModal();
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } else if (d.open) {
      d.close();
      const pemicu = pemicuRef.current;
      if (pemicu?.isConnected) pemicu.focus();
    }
  }, [buka]);

  const hasil = useMemo<Hasil[]>(() => {
    const kueri = q.trim().toLowerCase();
    const cocokHalaman = HALAMAN.filter((h) => !kueri || `${h.judul} ${h.sub}`.toLowerCase().includes(kueri));
    const cocokKaryawan = SEMUA_KARYAWAN.filter((k) => !kueri || `${k.judul} ${k.sub} ${k.id}`.toLowerCase().includes(kueri));
    if (!kueri) return [...cocokHalaman, ...cocokKaryawan.slice(0, 4)];
    return [...cocokHalaman, ...cocokKaryawan.slice(0, 8)];
  }, [q]);

  useEffect(() => {
    if (!buka) return;
    const el = document.getElementById(`palet-opsi-${aktif}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [aktif, buka, q]);

  const pilih = (item: Hasil | undefined) => {
    if (!item) return;
    tutup();
    router.push(item.href);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const jumlah = hasil.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAktif((a) => (jumlah ? (a + 1) % jumlah : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAktif((a) => (jumlah ? (a - 1 + jumlah) % jumlah : 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (jumlah) setAktif(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      if (jumlah) setAktif(jumlah - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pilih(hasil[aktif]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      tutup();
    }
  };

  return (
    <dialog
      ref={ref}
      className="dlg palet-dlg"
      aria-label="Pencarian cepat"
      onCancel={(e) => {
        e.preventDefault();
        tutup();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) tutup();
      }}
    >
      <div className="palet-kartu">
        <div className="palet-cari">
          <Ikon nama="search" ukuran={19} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={hasil.length > 0}
            aria-controls={hasil.length > 0 ? ID_HASIL : undefined}
            aria-autocomplete="list"
            aria-activedescendant={hasil.length > 0 ? `palet-opsi-${aktif}` : undefined}
            aria-label="Cari halaman atau karyawan"
            placeholder="Cari halaman, karyawan, atau posisi..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setAktif(0);
            }}
            onKeyDown={onKeyDown}
            autoComplete="off"
            spellCheck={false}
          />
          <Kbd>Esc</Kbd>
        </div>

        {hasil.length === 0 ? (
          <div className="palet-hasil" id={ID_HASIL} role="status">
            <div className="palet-kosong">
              <span className="kosong-ikon"><Ikon nama="search" ukuran={22} /></span>
              <strong>Tidak ada hasil untuk “{q.trim()}”</strong>
              <p>Coba nama karyawan, halaman, atau posisi seperti “teknologi”.</p>
              <button type="button" className="tombol tombol-kecil" onClick={() => { setQ(''); setAktif(0); inputRef.current?.focus(); }}>
                Bersihkan pencarian
              </button>
            </div>
          </div>
        ) : (
          <div className="palet-hasil" id={ID_HASIL} role="listbox" aria-label="Hasil pencarian">
            {hasil.map((item, i) => {
              const awalGrup = i === 0 || hasil[i - 1].grup !== item.grup;
              return (
                <Fragment key={item.id}>
                  {awalGrup && <p className="palet-grup" aria-hidden="true">{item.grup === 'Halaman' ? 'Halaman' : 'Karyawan'}</p>}
                  <button
                    type="button"
                    id={`palet-opsi-${i}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={aktif === i}
                    className={`palet-item${aktif === i ? ' aktif' : ''}`}
                    onMouseEnter={() => setAktif(i)}
                    onClick={() => pilih(item)}
                  >
                    {item.avatar ? (
                      <Avatar nama={item.avatar.nama} id={item.avatar.id} ukuran="sm" />
                    ) : (
                      <span className="palet-ikon"><Ikon nama={item.ikon} ukuran={17} /></span>
                    )}
                    <span className="palet-teks">
                      <strong>{item.judul}</strong>
                      <span>{item.sub}</span>
                    </span>
                    <span className="palet-aksi">{i === aktif ? 'Buka ↵' : ''}</span>
                  </button>
                </Fragment>
              );
            })}
          </div>
        )}

        <div className="palet-kaki">
          <span><Kbd>↑</Kbd><Kbd>↓</Kbd> Pilih</span>
          <span><Kbd>Home</Kbd><Kbd>End</Kbd> Awal / akhir</span>
          <span><Kbd>Enter</Kbd> Buka</span>
          <span><Kbd>Esc</Kbd> Tutup</span>
        </div>
      </div>
    </dialog>
  );
}
