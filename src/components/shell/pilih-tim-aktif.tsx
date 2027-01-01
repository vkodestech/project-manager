'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/http-client';
import type { TimRingkas } from './pemilih-tim';
import { Ikon } from './icons';
import { useAnnounce } from './providers';

interface Props {
  readonly teams: readonly TimRingkas[];
}

/**
 * Pemulihan saat cookie `pm_team` menunjuk tim yang tidak lagi diikuti
 * pengguna. Halaman dan API sama-sama menolak tim aktif yang tidak valid;
 * komponen ini memberi jalan memilih tim yang masih menjadi keanggotaan.
 */
export function PilihTimAktif({ teams }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [pendingId, aturPendingId] = useState<string | null>(null);
  const [galat, aturGalat] = useState<string | null>(null);

  async function pilih(tim: TimRingkas) {
    if (pendingId) return;
    aturPendingId(tim.teamId);
    aturGalat(null);
    const result = await postJson<{ teamId: string }>('/api/teams/aktif', { teamId: tim.teamId });
    if (!result.ok) {
      aturPendingId(null);
      aturGalat(result.error.message ?? 'Gagal memilih tim. Coba lagi.');
      return;
    }
    announce(`Tim aktif diganti ke ${tim.teamName}.`);
    router.push('/proyek');
    router.refresh();
  }

  return (
    <div className="kartu">
      <div className="kosong">
        <span className="kosong-ikon" aria-hidden="true">
          <Ikon nama="users" ukuran={24} />
        </span>
        <h2>Tim yang Anda ikuti</h2>
        <p>
          Tim aktif yang tersimpan di perangkat ini sudah tidak tersedia. Pilih salah satu tim
          yang masih Anda ikuti untuk melanjutkan.
        </p>
        {galat ? (
          <p className="form-error" role="alert">
            {galat}
          </p>
        ) : null}
        <div className="page-aksi">
          {teams.map((tim) => (
            <button
              key={tim.teamId}
              type="button"
              className="tombol tombol-utama"
              disabled={pendingId !== null}
              aria-busy={pendingId === tim.teamId || undefined}
              onClick={() => void pilih(tim)}
            >
              {pendingId === tim.teamId ? 'Memilih...' : `Pilih ${tim.teamName}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
