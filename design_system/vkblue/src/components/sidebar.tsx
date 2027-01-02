'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Ikon, type NamaIkon } from './icons';
import { Logo } from './ui';
import { useSide, useToast } from './providers';
import { useDismiss } from '@/lib/use-dismiss';
import { kelas } from '@/lib/format';

export type ItemNav = { href: string; label: string; ikon: NamaIkon; lencana?: string };

export const NAV_UTAMA: ItemNav[] = [
  { href: '/', label: 'Ringkasan', ikon: 'grid' },
  { href: '/analitik', label: 'Analitik', ikon: 'chart' },
  { href: '/kehadiran', label: 'Kehadiran', ikon: 'calendar', lencana: '5' },
  { href: '/karyawan', label: 'Karyawan', ikon: 'users' },
  { href: '/penggajian', label: 'Penggajian', ikon: 'wallet' },
];

export const NAV_SISTEM: ItemNav[] = [{ href: '/pengaturan', label: 'Pengaturan', ikon: 'settings' }];

const RUANG_KERJA = ['Nusantara Group', 'VKBlue Studio'];
const ID_MENU_RUANG = 'ruang-menu';

function itemAktif(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function PemilihRuang() {
  const [buka, setBuka] = useState(false);
  const [ruang, setRuang] = useState(RUANG_KERJA[0]);
  const [aktif, setAktif] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const pemicuRef = useRef<HTMLButtonElement>(null);
  const opsiRef = useRef<Array<HTMLButtonElement | null>>([]);
  const { tampil } = useToast();
  const tutup = useCallback(() => setBuka(false), []);
  useDismiss(ref, buka, tutup);

  useEffect(() => {
    if (!buka) return;
    opsiRef.current[aktif]?.focus();
  }, [buka]); // eslint-disable-line react-hooks/exhaustive-deps

  const bukaMenu = (awal?: number) => {
    const terpilih = RUANG_KERJA.indexOf(ruang);
    setAktif(awal ?? (terpilih >= 0 ? terpilih : 0));
    setBuka(true);
  };

  const pindah = (indeks: number) => {
    const n = (indeks + RUANG_KERJA.length) % RUANG_KERJA.length;
    setAktif(n);
    opsiRef.current[n]?.focus();
  };

  const pilih = (r: string) => {
    setRuang(r);
    setBuka(false);
    pemicuRef.current?.focus();
    if (r !== ruang) tampil(`Ruang kerja diganti ke ${r}.`);
  };

  const onPemicuKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (buka) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const terpilih = RUANG_KERJA.indexOf(ruang);
      if (e.key === 'ArrowDown') bukaMenu(terpilih >= 0 ? terpilih : 0);
      else if (e.key === 'ArrowUp') bukaMenu(terpilih > 0 ? terpilih - 1 : RUANG_KERJA.length - 1);
      else if (e.key === 'Home') bukaMenu(0);
      else bukaMenu(RUANG_KERJA.length - 1);
    }
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setBuka(false);
      pemicuRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      pindah(aktif + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      pindah(aktif - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      pindah(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      pindah(RUANG_KERJA.length - 1);
    } else if (e.key === 'Tab') {
      setBuka(false);
    }
  };

  return (
    <div className="ruang" ref={ref}>
      <button
        ref={pemicuRef}
        type="button"
        className="ruang-pemicu"
        aria-haspopup="listbox"
        aria-expanded={buka}
        aria-controls={buka ? ID_MENU_RUANG : undefined}
        onClick={() => (buka ? setBuka(false) : bukaMenu())}
        onKeyDown={onPemicuKey}
      >
        <span className="ruang-lambang" aria-hidden="true">NG</span>
        <span className="ruang-teks">
          <strong>{ruang}</strong>
          <span>Ruang kerja demo</span>
        </span>
        <Ikon nama="chevronDown" ukuran={15} />
      </button>
      {buka && (
        <div
          className="ruang-menu"
          id={ID_MENU_RUANG}
          role="listbox"
          aria-label="Pilih ruang kerja"
          onKeyDown={onMenuKey}
        >
          <p className="ruang-menu-judul" aria-hidden="true">Ruang kerja</p>
          {RUANG_KERJA.map((r, i) => (
            <button
              key={r}
              ref={(el) => {
                opsiRef.current[i] = el;
              }}
              id={`ruang-opsi-${i}`}
              type="button"
              role="option"
              aria-selected={r === ruang}
              tabIndex={aktif === i ? 0 : -1}
              className={kelas('ruang-opsi', r === ruang && 'aktif')}
              onMouseEnter={() => setAktif(i)}
              onClick={() => pilih(r)}
            >
              <span className="ruang-lambang kecil" aria-hidden="true">{r.split(' ').map((k) => k[0]).slice(0, 2).join('')}</span>
              <span>{r}</span>
              {r === ruang && <Ikon nama="check" ukuran={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function IsiSamping({
  onTutupPonsel,
  onBantuan,
  bisaCiut = false,
}: {
  onTutupPonsel?: () => void;
  onBantuan: () => void;
  bisaCiut?: boolean;
}) {
  const pathname = usePathname();
  const { ciut, toggleSisi } = useSide();
  const rail = bisaCiut && ciut;

  const renderNav = (daftar: ItemNav[]) =>
    daftar.map((item) => {
      const aktif = itemAktif(pathname, item.href);
      return (
        <li key={item.href}>
          <Link
            href={item.href}
            className={kelas('nav-item', aktif && 'aktif')}
            aria-current={aktif ? 'page' : undefined}
            aria-label={rail ? `${item.label}${item.lencana ? ` (${item.lencana})` : ''}` : undefined}
            title={rail ? item.label : undefined}
            onClick={onTutupPonsel}
          >
            <Ikon nama={item.ikon} ukuran={18} />
            <span>{item.label}</span>
            {item.lencana && <span className="nav-lencana">{item.lencana}</span>}
          </Link>
        </li>
      );
    });

  return (
    <>
      <div className="side-kepala">
        <Logo />
        {bisaCiut ? (
          <button
            type="button"
            className="ikon-btn side-toggle"
            onClick={toggleSisi}
            aria-label={ciut ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            title={ciut ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            aria-expanded={!ciut}
            aria-controls="nav-samping"
          >
            <Ikon nama={ciut ? 'chevronRight' : 'chevronLeft'} ukuran={18} />
          </button>
        ) : onTutupPonsel ? (
          <button type="button" className="ikon-btn side-tutup" onClick={onTutupPonsel} aria-label="Tutup menu">
            <Ikon nama="x" ukuran={18} />
          </button>
        ) : null}
      </div>

      <PemilihRuang />

      <nav className="nav" aria-label="Navigasi utama">
        <p className="nav-label">Ruang kerja</p>
        <ul>{renderNav(NAV_UTAMA)}</ul>
        <p className="nav-label nav-label-kedua">Sistem</p>
        <ul>{renderNav(NAV_SISTEM)}</ul>
      </nav>

      <div className="side-bawah">
        <div className="bantuan-kartu">
          <span className="bantuan-ikon"><Ikon nama="sparkles" ukuran={18} /></span>
          <strong>Pintasan &amp; panduan</strong>
          <p>Cari cepat dengan Ctrl K, ganti tema, dan lihat semua pintasan template.</p>
          <button type="button" className="tombol tombol-kecil tombol-lembut" onClick={onBantuan}>
            <Ikon nama="command" ukuran={15} />
            Lihat pintasan
          </button>
        </div>
        <p className="side-versi">VKBlue Template 1.0 · Data demo</p>
      </div>
    </>
  );
}

export function DialogNavPonsel({ buka, tutup, onBantuan }: { buka: boolean; tutup: () => void; onBantuan: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) d.showModal();
    else if (!buka && d.open) d.close();
  }, [buka]);

  return (
    <dialog
      ref={ref}
      className="nav-dlg"
      aria-label="Menu navigasi"
      onCancel={(e) => {
        e.preventDefault();
        tutup();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) tutup();
      }}
    >
      {buka && (
        <div className="side side-ponsel">
          <IsiSamping onTutupPonsel={tutup} onBantuan={onBantuan} />
        </div>
      )}
    </dialog>
  );
}
