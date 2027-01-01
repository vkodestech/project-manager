'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/http-client';
import { Ikon } from './icons';
import { kelas, initials } from './format';
import { useAnnounce } from './providers';
import { useDismiss } from './use-dismiss';

export interface TimRingkas {
  readonly teamId: string;
  readonly teamName: string;
  readonly teamSlug: string;
  readonly role: 'ADMIN' | 'MEMBER';
}

export const PERAN_LABEL: Record<'ADMIN' | 'MEMBER', string> = {
  ADMIN: 'Admin',
  MEMBER: 'Anggota',
};

interface Props {
  readonly teams: readonly TimRingkas[];
  readonly activeTeamId: string | null;
  /** Dipanggil setelah tim aktif diganti/dibuat, mis. untuk menutup drawer ponsel. */
  readonly onSelesai?: () => void;
}

export function PemilihTim({ teams, activeTeamId, onSelesai }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const idPanel = useId();
  const idInput = useId();
  const [buka, aturBuka] = useState(false);
  const [formBuka, aturFormBuka] = useState(teams.length === 0);
  const [nama, aturNama] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [pending, aturPending] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pemicuRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const aktif = teams.find((t) => t.teamId === activeTeamId) ?? null;

  useDismiss(ref, buka, () => aturBuka(false), pemicuRef);

  useEffect(() => {
    if (buka && formBuka) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [buka, formBuka]);

  async function pilihTim(teamId: string) {
    if (pending) return;
    if (teamId === aktif?.teamId) {
      aturBuka(false);
      return;
    }
    aturPending(true);
    aturGalat(null);
    const target = teams.find((t) => t.teamId === teamId);
    const result = await postJson<{ teamId: string }>('/api/teams/aktif', { teamId });
    aturPending(false);
    if (!result.ok) {
      aturGalat(result.error.message ?? 'Gagal mengganti tim. Coba lagi.');
      return;
    }
    aturBuka(false);
    aturFormBuka(false);
    announce(`Tim aktif diganti ke ${target?.teamName ?? 'tim baru'}.`);
    onSelesai?.();
    router.push('/proyek');
    router.refresh();
  }

  async function buatTim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    aturPending(true);
    aturGalat(null);
    const result = await postJson<{ team: { id: string; name: string } }>('/api/teams', {
      name: nama,
    });
    aturPending(false);
    if (!result.ok) {
      aturGalat(
        result.error.fields?.name ??
          result.error.message ??
          'Gagal membuat tim. Periksa kembali data Anda.',
      );
      return;
    }
    aturNama('');
    aturBuka(false);
    aturFormBuka(false);
    announce(`Tim ${result.data.team.name} dibuat. Anda menjadi admin tim ini.`);
    onSelesai?.();
    router.push('/proyek');
    router.refresh();
  }

  if (teams.length === 0) {
    return (
      <div className="ruang">
        <button
          type="button"
          className="ruang-pemicu"
          aria-expanded={formBuka}
          aria-controls={formBuka ? idPanel : undefined}
          onClick={() => aturFormBuka((v) => !v)}
        >
          <span className="ruang-lambang" aria-hidden="true">
            <Ikon nama="plus" ukuran={16} />
          </span>
          <span className="ruang-teks">
            <strong>Belum ada tim</strong>
            <span>Buat tim pertama Anda</span>
          </span>
          <Ikon nama={formBuka ? 'chevronUp' : 'chevronDown'} ukuran={16} />
        </button>
        {formBuka ? (
          <form className="ruang-menu ruang-form" id={idPanel} onSubmit={buatTim}>
            <label className="form-label" htmlFor={idInput}>
              Nama tim baru
            </label>
            <input
              ref={inputRef}
              id={idInput}
              className="form-input"
              type="text"
              value={nama}
              maxLength={80}
              placeholder="Contoh: Tim Produk"
              autoComplete="off"
              onChange={(event) => aturNama(event.target.value)}
              aria-invalid={galat ? true : undefined}
              aria-describedby={galat ? `${idInput}-galat` : undefined}
              disabled={pending}
            />
            {galat ? (
              <p className="form-error" id={`${idInput}-galat`} role="alert">
                {galat}
              </p>
            ) : null}
            <div className="ruang-form-aksi">
              <button type="submit" className="tombol tombol-kecil tombol-utama" disabled={pending}>
                {pending ? 'Membuat…' : 'Buat tim'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    );
  }

  return (
    <div className="ruang" ref={ref}>
      <button
        ref={pemicuRef}
        type="button"
        className="ruang-pemicu"
        aria-haspopup="true"
        aria-expanded={buka}
        aria-controls={buka ? idPanel : undefined}
        onClick={() => aturBuka((v) => !v)}
      >
        {aktif ? (
          <>
            <span className="ruang-lambang" aria-hidden="true">
              {initials(aktif.teamName)}
            </span>
            <span className="ruang-teks">
              <strong>{aktif.teamName}</strong>
              <span>{PERAN_LABEL[aktif.role]} · Ruang kerja</span>
            </span>
          </>
        ) : (
          <>
            <span className="ruang-lambang" aria-hidden="true">
              <Ikon nama="users" ukuran={16} />
            </span>
            <span className="ruang-teks">
              <strong>Pilih tim</strong>
              <span>Tim aktif tidak tersedia</span>
            </span>
          </>
        )}
        <Ikon nama={buka ? 'chevronUp' : 'chevronDown'} ukuran={16} />
      </button>

      {buka ? (
        <div className="ruang-menu" id={idPanel} role="group" aria-label="Pilih tim">
          <p className="ruang-menu-judul">Tim Anda</p>
          <ul className="ruang-daftar">
            {teams.map((tim) => {
              const terpilih = aktif?.teamId === tim.teamId;
              return (
                <li key={tim.teamId}>
                  <button
                    type="button"
                    className={kelas('ruang-opsi', terpilih && 'aktif')}
                    aria-current={terpilih ? 'true' : undefined}
                    disabled={pending}
                    onClick={() => void pilihTim(tim.teamId)}
                  >
                    <span className="ruang-lambang kecil" aria-hidden="true">
                      {initials(tim.teamName)}
                    </span>
                    <span className="ruang-nama">{tim.teamName}</span>
                    <span className="ruang-peran">{PERAN_LABEL[tim.role]}</span>
                    {terpilih ? <Ikon nama="check" ukuran={15} /> : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="ruang-pisah" />

          {formBuka ? (
            <form className="ruang-form" onSubmit={buatTim}>
              <label className="sr-only" htmlFor={idInput}>
                Nama tim baru
              </label>
              <input
                ref={inputRef}
                id={idInput}
                className="form-input"
                type="text"
                value={nama}
                maxLength={80}
                placeholder="Nama tim baru"
                autoComplete="off"
                onChange={(event) => aturNama(event.target.value)}
                aria-invalid={galat ? true : undefined}
                aria-describedby={galat ? `${idInput}-galat` : undefined}
                disabled={pending}
              />
              {galat ? (
                <p className="form-error" id={`${idInput}-galat`} role="alert">
                  {galat}
                </p>
              ) : null}
              <div className="ruang-form-aksi">
                <button type="submit" className="tombol tombol-kecil tombol-utama" disabled={pending}>
                  {pending ? 'Membuat…' : 'Buat tim'}
                </button>
                <button
                  type="button"
                  className="tombol tombol-kecil tombol-ghost"
                  disabled={pending}
                  onClick={() => {
                    aturFormBuka(false);
                    aturGalat(null);
                    aturNama('');
                    pemicuRef.current?.focus();
                  }}
                >
                  Batal
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="ruang-opsi"
              onClick={() => {
                aturFormBuka(true);
                aturGalat(null);
              }}
            >
              <Ikon nama="plus" ukuran={15} />
              <span className="ruang-nama">Tim baru</span>
            </button>
          )}

          {!formBuka && galat ? (
            <p className="form-error ruang-galat" role="alert">
              {galat}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
