'use client';

import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { postJson } from '@/lib/http-client';
import { Ikon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

/** Formulir membuat tim pertama saat pengguna belum tergabung di tim mana pun. */
export function BuatTimAwal() {
  const router = useRouter();
  const announce = useAnnounce();
  const idInput = useId();
  const [nama, aturNama] = useState('');
  const [galat, aturGalat] = useState<string | null>(null);
  const [pending, aturPending] = useState(false);

  async function kirim(event: FormEvent<HTMLFormElement>) {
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
    announce(`Tim ${result.data.team.name} dibuat. Anda menjadi admin tim ini.`);
    router.push('/proyek');
    router.refresh();
  }

  return (
    <div className="kartu">
      <form className="form" onSubmit={kirim} noValidate>
        <div className="form-field">
          <label className="form-label" htmlFor={idInput}>
            Nama tim
          </label>
          <input
            id={idInput}
            className="form-input"
            type="text"
            value={nama}
            maxLength={80}
            placeholder="Contoh: Tim Produk"
            autoComplete="off"
            required
            aria-invalid={galat ? true : undefined}
            aria-describedby={galat ? `${idInput}-galat` : undefined}
            onChange={(event) => aturNama(event.target.value)}
            disabled={pending}
          />
          <p className="form-hint">
            Anda akan menjadi admin tim ini. Anggota lain dapat diundang pada tahap berikutnya.
          </p>
          {galat ? (
            <p className="form-error" id={`${idInput}-galat`} role="alert">
              {galat}
            </p>
          ) : null}
        </div>
        <div className="form-actions">
          <button type="submit" className="tombol tombol-utama" disabled={pending}>
            <Ikon nama="plus" ukuran={16} />
            {pending ? 'Membuat…' : 'Buat tim'}
          </button>
        </div>
      </form>
    </div>
  );
}
