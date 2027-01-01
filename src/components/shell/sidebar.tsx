'use client';

import Link from 'next/link';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { Ikon } from './icons';
import { kelas } from './format';
import { NAV_UTAMA, aktifDi } from './nav';
import { PemilihTim, PERAN_LABEL, type TimRingkas } from './pemilih-tim';
import { useSisi } from './providers';

export interface SidebarUser {
  readonly name: string;
  readonly email: string;
}

interface IsiSampingProps {
  readonly teams: readonly TimRingkas[];
  readonly activeTeamId: string | null;
  readonly user: SidebarUser;
  readonly pathname: string;
  readonly onBantuan: () => void;
  readonly onTutupPonsel?: () => void;
}

/** Isi sidebar yang dipakai di desktop (rail) dan drawer ponsel. */
export function IsiSamping({
  teams,
  activeTeamId,
  user,
  pathname,
  onBantuan,
  onTutupPonsel,
}: IsiSampingProps) {
  const { ciut, aturCiut } = useSisi();
  const aktif = aktifDi(pathname, NAV_UTAMA);
  const timAktif = teams.find((t) => t.teamId === activeTeamId) ?? teams[0] ?? null;

  return (
    <>
      <div className="side-kepala">
        <Link href="/proyek" className="logo">
          <span className="logo-tanda" aria-hidden="true">
            PM
          </span>
          <span className="logo-teks">
            <span className="logo-kata">Project</span>
            <span className="logo-sub">Manager</span>
          </span>
          <span className="sr-only">— ke Proyek</span>
        </Link>
        {onTutupPonsel ? (
          <button
            type="button"
            className="ikon-btn side-tutup"
            aria-label="Tutup menu navigasi"
            onClick={onTutupPonsel}
          >
            <Ikon nama="x" ukuran={18} />
          </button>
        ) : (
          <button
            type="button"
            className="side-toggle"
            aria-label={ciut ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            aria-expanded={!ciut}
            aria-controls="nav-samping"
            onClick={() => aturCiut(!ciut)}
          >
            <Ikon nama="sidebar" ukuran={18} />
          </button>
        )}
      </div>

      {onTutupPonsel ? (
        <PemilihTim teams={teams} activeTeamId={activeTeamId} onSelesai={onTutupPonsel} />
      ) : (
        <PemilihTim teams={teams} activeTeamId={activeTeamId} />
      )}

      <nav className="nav" aria-label="Navigasi utama">
        <p className="nav-label">Ruang kerja</p>
        {NAV_UTAMA.map((item) => {
          const terpilih = aktif?.href === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={kelas('nav-item', terpilih && 'aktif')}
              aria-current={terpilih ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              onClick={onTutupPonsel}
            >
              <Ikon nama={item.ikon} ukuran={18} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="side-bawah">
        <div className="bantuan-kartu">
          <strong>
            <Ikon nama="help" ukuran={16} />
            Bantuan singkat
          </strong>
          <p>Tekan Ctrl+K atau / untuk mencari proyek dan halaman.</p>
          <button type="button" className="tombol tombol-kecil" onClick={onBantuan}>
            Lihat pintasan
          </button>
        </div>
        <p className="side-versi">
          {timAktif ? `${PERAN_LABEL[timAktif.role]} · ${user.name}` : user.name}
        </p>
      </div>
    </>
  );
}

interface DialogNavPonselProps {
  readonly buka: boolean;
  readonly tutup: () => void;
  readonly children: ReactNode;
}

/** Drawer navigasi ponsel berbasis <dialog> native (fokus terperangkap, Esc menutup). */
export function DialogNavPonsel({ buka, tutup, children }: DialogNavPonselProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (buka && !d.open) {
      d.showModal();
    } else if (!buka && d.open) {
      d.close();
    }
  }, [buka]);

  function onClickBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) tutup();
  }

  return (
    <dialog
      ref={ref}
      id="nav-ponsel"
      className="nav-dlg"
      aria-label="Menu navigasi"
      onCancel={(event) => {
        event.preventDefault();
        tutup();
      }}
      onClick={onClickBackdrop}
      onClose={() => {
        if (buka) tutup();
      }}
    >
      {buka ? (
        <aside className="side side-ponsel" aria-label="Navigasi samping">
          {children}
        </aside>
      ) : null}
    </dialog>
  );
}
