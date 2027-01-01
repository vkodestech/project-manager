'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { postJson } from '@/lib/http-client';
import { Dialog } from '@/components/shell/dialog';
import { Ikon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

interface Props {
  readonly projectId: string;
  readonly projectName: string;
  readonly archived: boolean;
}

/** Aksi arsipkan/pulihkan proyek (khusus ADMIN) dengan dialog konfirmasi. */
export function AksiArsip({ projectId, projectName, archived }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [buka, aturBuka] = useState(false);
  const [pending, aturPending] = useState(false);
  const [galat, aturGalat] = useState<string | null>(null);

  async function jalankan() {
    if (pending) return;
    aturPending(true);
    aturGalat(null);
    const url = archived
      ? `/api/projects/${projectId}/pulihkan`
      : `/api/projects/${projectId}/arsip`;
    const result = await postJson<{ project: { id: string } }>(url);
    aturPending(false);
    if (!result.ok) {
      aturGalat(result.error.message ?? 'Aksi gagal. Coba lagi.');
      return;
    }
    aturBuka(false);
    announce(
      archived
        ? `Proyek "${projectName}" dipulihkan ke daftar aktif.`
        : `Proyek "${projectName}" diarsipkan.`,
    );
    if (archived) router.refresh();
    else router.push('/proyek?arsip=1');
  }

  return (
    <>
      <button
        type="button"
        className="tombol"
        onClick={() => {
          aturGalat(null);
          aturBuka(true);
        }}
      >
        <Ikon nama={archived ? 'refresh' : 'lock'} ukuran={16} />
        {archived ? 'Pulihkan proyek' : 'Arsipkan proyek'}
      </button>

      <Dialog
        buka={buka}
        tutup={() => {
          if (!pending) aturBuka(false);
        }}
        ukuran="sm"
        judul={archived ? 'Pulihkan proyek?' : 'Arsipkan proyek?'}
        deskripsi={
          archived
            ? `Proyek "${projectName}" akan kembali ke daftar proyek aktif dan dapat diubah lagi oleh anggota tim.`
            : `Proyek "${projectName}" akan dipindahkan ke arsip. Anggota tidak lagi melihatnya, dan proyek menjadi hanya-baca sampai dipulihkan.`
        }
        kaki={
          <>
            <button
              type="button"
              className="tombol"
              disabled={pending}
              onClick={() => aturBuka(false)}
            >
              Batal
            </button>
            <button
              type="button"
              className={archived ? 'tombol tombol-utama' : 'tombol tombol-bahaya'}
              disabled={pending}
              onClick={() => void jalankan()}
            >
              {pending
                ? archived
                  ? 'Memulihkan...'
                  : 'Mengarsipkan...'
                : archived
                  ? 'Pulihkan proyek'
                  : 'Arsipkan proyek'}
            </button>
          </>
        }
      >
        {galat ? (
          <div className="form-alert galat" role="alert">
            <Ikon nama="alert" ukuran={16} />
            <span>{galat}</span>
          </div>
        ) : (
          <p className="form-hint">
            {archived
              ? 'Data tugas, checklist, dan komentar tetap tersimpan.'
              : 'Data tugas, checklist, dan komentar tetap tersimpan dan utuh saat dipulihkan.'}
          </p>
        )}
      </Dialog>
    </>
  );
}
