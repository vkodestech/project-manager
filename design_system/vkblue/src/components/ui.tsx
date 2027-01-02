'use client';

import Link from 'next/link';
import { useId, type ReactNode } from 'react';
import { Ikon, type NamaIkon } from './icons';
import { kelas, initials, toneFor } from '@/lib/format';
import type { StatusAbsen } from '@/data/attendance';
import type { StatusKaryawan } from '@/data/employees';
import type { StatusSlip } from '@/data/payroll';

export function Logo({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label="VKBlue Template — kembali ke Ringkasan">
      <span className="logo-tanda" aria-hidden="true">
        <svg viewBox="0 0 34 34" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5.5 9.5 10.5 22 15.5 9.5" />
          <path d="M20 9.5v12.5M25.5 9.5 20 15.8l5.8 6.2" />
        </svg>
      </span>
      {!ringkas && (
        <span className="logo-teks">
          <span className="logo-kata">vk<span>blue</span></span>
          <span className="logo-sub">Admin Template</span>
        </span>
      )}
    </Link>
  );
}

type UkuranAvatar = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export function Avatar({ nama, id, ukuran = 'md', className }: { nama: string; id?: string; ukuran?: UkuranAvatar; className?: string }) {
  return (
    <span className={kelas('av', `av-${ukuran}`, className)} data-tone={toneFor(id ?? nama)} aria-hidden="true">
      {initials(nama)}
    </span>
  );
}

export function AvatarGroup({ orang, maks = 3, ukuran = 'sm' }: { orang: Array<{ id: string; nama: string }>; maks?: number; ukuran?: UkuranAvatar }) {
  const tampil = orang.slice(0, maks);
  const sisa = orang.length - tampil.length;
  return (
    <span className="av-grup" aria-label={`${orang.length} orang`}>
      {tampil.map((o) => <Avatar key={o.id} nama={o.nama} id={o.id} ukuran={ukuran} />)}
      {sisa > 0 && <span className={`av av-${ukuran} av-sisa`}>+{sisa}</span>}
    </span>
  );
}

type VarianBadge = 'blue' | 'neutral' | 'ok' | 'warn' | 'bad' | 'outline' | 'solid';

export function Badge({ children, varian = 'neutral', ikon, className }: { children: ReactNode; varian?: VarianBadge; ikon?: NamaIkon; className?: string }) {
  return (
    <span className={kelas('badge', `badge-${varian}`, className)}>
      {ikon && <Ikon nama={ikon} ukuran={13} tebal={2} />}
      {children}
    </span>
  );
}

export function BadgeKaryawan({ status }: { status: StatusKaryawan }) {
  if (status === 'Aktif') return <Badge varian="ok" ikon="checkCircle">Aktif</Badge>;
  if (status === 'Cuti') return <Badge varian="neutral" ikon="clock">Cuti</Badge>;
  return <Badge varian="outline" ikon="xCircle">Nonaktif</Badge>;
}

const PETA_ABSEN: Record<StatusAbsen, { label: string; varian: VarianBadge; ikon: NamaIkon }> = {
  hadir: { label: 'Hadir', varian: 'blue', ikon: 'checkCircle' },
  telat: { label: 'Terlambat', varian: 'warn', ikon: 'clock' },
  cuti: { label: 'Cuti', varian: 'neutral', ikon: 'calendar' },
  izin: { label: 'Izin', varian: 'neutral', ikon: 'fileText' },
  belum: { label: 'Belum absen', varian: 'bad', ikon: 'alert' },
};

export function BadgeAbsen({ status, tambahan }: { status: StatusAbsen; tambahan?: string }) {
  const p = PETA_ABSEN[status];
  return <Badge varian={p.varian} ikon={p.ikon}>{p.label}{tambahan ? ` · ${tambahan}` : ''}</Badge>;
}

export function BadgeSlip({ status }: { status: StatusSlip }) {
  if (status === 'dibayar') return <Badge varian="ok" ikon="checkCircle">Dibayar</Badge>;
  if (status === 'cek') return <Badge varian="warn" ikon="alert">Perlu dicek</Badge>;
  return <Badge varian="blue" ikon="checkCircle">Siap dibayar</Badge>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function Switch({ checked, onChange, label, deskripsi }: { checked: boolean; onChange: (v: boolean) => void; label: string; deskripsi?: string }) {
  const id = useId();
  return (
    <div className="switch-baris">
      <div className="switch-teks">
        <span className="switch-label" id={`${id}-l`}>{label}</span>
        {deskripsi && <span className="switch-desk" id={`${id}-d`}>{deskripsi}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={deskripsi ? `${id}-d` : undefined}
        className="switch"
        onClick={() => onChange(!checked)}
      >
        <span className="switch-knob" />
      </button>
    </div>
  );
}

export function Paginasi({
  halaman,
  totalHalaman,
  onHalaman,
  info,
}: {
  halaman: number;
  totalHalaman: number;
  onHalaman: (n: number) => void;
  info: string;
}) {
  const nomor = Array.from({ length: totalHalaman }, (_, i) => i + 1);
  return (
    <nav className="paginasi" aria-label="Navigasi halaman">
      <p className="paginasi-info">{info}</p>
      <div className="paginasi-kontrol">
        <button type="button" className="paginasi-tombol" onClick={() => onHalaman(halaman - 1)} disabled={halaman <= 1} aria-label="Halaman sebelumnya">
          <Ikon nama="chevronLeft" ukuran={17} />
        </button>
        {totalHalaman <= 5 ? (
          nomor.map((n) => (
            <button
              key={n}
              type="button"
              className={kelas('paginasi-tombol', n === halaman && 'aktif')}
              aria-label={`Halaman ${n}`}
              aria-current={n === halaman ? 'page' : undefined}
              onClick={() => onHalaman(n)}
            >
              {n}
            </button>
          ))
        ) : (
          <span className="paginasi-ringkas">{halaman} / {totalHalaman}</span>
        )}
        <button type="button" className="paginasi-tombol" onClick={() => onHalaman(halaman + 1)} disabled={halaman >= totalHalaman} aria-label="Halaman berikutnya">
          <Ikon nama="chevronRight" ukuran={17} />
        </button>
      </div>
    </nav>
  );
}

export function Kosong({ ikon, judul, isi, aksi }: { ikon: NamaIkon; judul: string; isi: string; aksi?: ReactNode }) {
  return (
    <div className="kosong">
      <span className="kosong-ikon"><Ikon nama={ikon} ukuran={24} /></span>
      <h3>{judul}</h3>
      <p>{isi}</p>
      {aksi}
    </div>
  );
}

export function JudulBagian({ judul, anak, aksi }: { judul: string; anak?: string; aksi?: ReactNode }) {
  return (
    <div className="bagian-kepala">
      <div>
        <h2 className="bagian-judul">{judul}</h2>
        {anak && <p className="bagian-anak">{anak}</p>}
      </div>
      {aksi && <div className="bagian-aksi">{aksi}</div>}
    </div>
  );
}
