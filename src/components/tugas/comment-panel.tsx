'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { COMMENT_BODY_MAX, formatCommentTime, sortComments, type CommentView } from '@/domain/comments';
import { Dialog } from '@/components/shell/dialog';
import { Ikon } from '@/components/shell/icons';
import { initials } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';
import { deleteJson, postJson, type ApiResult } from '@/lib/http-client';

interface Props {
  readonly taskId: string;
  readonly initialComments: readonly CommentView[];
  readonly readOnly: boolean;
}

type Gagal = Extract<ApiResult<unknown>, { ok: false }>;

export function CommentPanel({ taskId, initialComments, readOnly }: Props) {
  const announce = useAnnounce();
  const idBody = useId();
  const idError = useId();
  const idHint = useId();
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const [comments, setComments] = useState<readonly CommentView[]>(initialComments);
  const [body, setBody] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [akanHapus, setAkanHapus] = useState<CommentView | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const sibukTotal = sibuk !== null;

  async function muatUlangKomentar(): Promise<boolean> {
    try {
      const response = await fetch(`/api/tasks/${taskId}/comments`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return false;
      const data = (await response.json()) as { comments?: CommentView[] };
      if (!Array.isArray(data.comments)) return false;
      setComments(data.comments);
      return true;
    } catch {
      return false;
    }
  }

  async function tanganiGagalForm(result: Gagal): Promise<void> {
    if (result.error.fields?.body) setFieldError(result.error.fields.body);
    if (result.error.code === 'PROJECT_ARCHIVED') {
      setFormError(result.error.message ?? 'Proyek diarsipkan dan hanya dapat dibaca.');
      return;
    }
    if (result.status === 404) {
      const segar = await muatUlangKomentar();
      setFormError(
        segar
          ? 'Tugas atau komentar sudah berubah. Daftar komentar terbaru telah dimuat ulang.'
          : 'Tugas sudah tidak ada. Muat ulang halaman.',
      );
      return;
    }
    setFormError(result.error.message ?? 'Gagal menyimpan komentar. Coba lagi.');
  }

  async function tambahKomentar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || sibukTotal) return;
    setFormError(null);
    setFieldError(null);

    const teks = body.trim();
    if (teks.length === 0) {
      setFieldError('Teks komentar wajib diisi.');
      areaRef.current?.focus();
      return;
    }
    if (teks.length > COMMENT_BODY_MAX) {
      setFieldError(`Teks komentar maksimal ${COMMENT_BODY_MAX} karakter.`);
      areaRef.current?.focus();
      return;
    }

    setSibuk('tambah');
    const result = await postJson<{ comment: CommentView }>(`/api/tasks/${taskId}/comments`, {
      body: teks,
    });
    setSibuk(null);

    if (!result.ok) {
      await tanganiGagalForm(result);
      return;
    }

    const baru = result.data?.comment;
    if (!baru) {
      setFormError('Gagal menyimpan komentar. Coba lagi.');
      return;
    }
    setComments((prev) => sortComments([...prev, baru]));
    setBody('');
    announce(`Komentar ditambahkan. Sekarang ada ${comments.length + 1} komentar.`);
    requestAnimationFrame(() => areaRef.current?.focus());
  }

  function bukaHapus(komentar: CommentView) {
    setDialogError(null);
    setAkanHapus(komentar);
  }

  function tutupHapus() {
    if (sibukTotal) return;
    setAkanHapus(null);
    setDialogError(null);
  }

  async function hapusKomentar() {
    if (!akanHapus || sibukTotal || readOnly) return;
    const target = akanHapus;
    setDialogError(null);
    setSibuk('hapus');
    const result = await deleteJson<{ ok: boolean }>(
      `/api/tasks/${taskId}/comments/${target.id}`,
    );
    setSibuk(null);

    if (!result.ok) {
      if (result.status === 404) {
        setAkanHapus(null);
        const segar = await muatUlangKomentar();
        setFormError(
          segar
            ? 'Komentar sudah dihapus pengguna lain. Daftar terbaru telah dimuat ulang.'
            : 'Komentar sudah tidak ada. Muat ulang halaman.',
        );
        return;
      }
      setDialogError(result.error.message ?? 'Gagal menghapus komentar. Coba lagi.');
      return;
    }

    setAkanHapus(null);
    setDialogError(null);
    setComments((prev) => prev.filter((item) => item.id !== target.id));
    announce(`Komentar dari ${target.author.name} dihapus.`);
    requestAnimationFrame(() => areaRef.current?.focus());
  }

  return (
    <div className="komentar-klien">
      <div className="komentar-kepala">
        <div className="komentar-judul-bungkus">
          <h2 id="judul-komentar">Komentar</h2>
          <p className="komentar-ringkas">
            {comments.length === 0 ? 'Belum ada komentar' : `${comments.length} komentar`}
          </p>
        </div>
      </div>

      {readOnly ? (
        <p className="catatan">Proyek diarsipkan. Komentar hanya dapat dibaca.</p>
      ) : null}

      {formError ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={17} />
          <span>{formError}</span>
        </div>
      ) : null}

      {!readOnly ? (
        <form className="komentar-form" onSubmit={tambahKomentar} noValidate>
          <label className="form-label" htmlFor={idBody}>
            Tulis komentar
          </label>
          <textarea
            ref={areaRef}
            id={idBody}
            name="body"
            className="form-input komentar-input"
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            rows={3}
            maxLength={COMMENT_BODY_MAX}
            placeholder="Tulis komentar untuk tugas ini..."
            disabled={sibukTotal}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? idError : idHint}
          />
          <div className="komentar-form-kaki">
            {fieldError ? (
              <p className="form-error" id={idError} role="alert">
                {fieldError}
              </p>
            ) : (
              <p className="form-hint" id={idHint}>
                Wajib diisi, maksimal {COMMENT_BODY_MAX} karakter ({body.length}/{COMMENT_BODY_MAX}).
              </p>
            )}
            <button type="submit" className="tombol tombol-utama" disabled={sibukTotal}>
              <Ikon nama="plus" ukuran={16} />
              {sibuk === 'tambah' ? 'Mengirim...' : 'Kirim komentar'}
            </button>
          </div>
        </form>
      ) : null}

      {comments.length === 0 ? (
        <div className="komentar-kosong">
          <span className="komentar-kosong-ikon" aria-hidden="true">
            <Ikon nama="info" ukuran={22} />
          </span>
          <div>
            <p>
              <strong>Belum ada komentar.</strong>
            </p>
            <p>
              {readOnly
                ? 'Tugas ini belum memiliki komentar.'
                : 'Tulis komentar pertama pada kolom di atas untuk berdiskusi tentang tugas ini.'}
            </p>
          </div>
        </div>
      ) : (
        <ol className="komentar-daftar" aria-label="Daftar komentar">
          {comments.map((komentar) => (
            <li key={komentar.id} className="komentar-item">
              <span className="komentar-avatar" aria-hidden="true">
                {initials(komentar.author.name)}
              </span>
              <div className="komentar-isi">
                <div className="komentar-meta">
                  <span className="komentar-penulis">{komentar.author.name}</span>
                  <time className="komentar-waktu" dateTime={komentar.createdAt}>
                    {formatCommentTime(komentar.createdAt)}
                  </time>
                </div>
                <p className="komentar-teks">{komentar.body}</p>
              </div>
              {!readOnly && komentar.canDelete ? (
                <button
                  type="button"
                  className="ikon-btn komentar-hapus"
                  aria-label={`Hapus komentar dari ${komentar.author.name}: ${komentar.body.slice(0, 40)}`}
                  title="Hapus komentar"
                  disabled={sibukTotal}
                  onClick={() => bukaHapus(komentar)}
                >
                  <Ikon nama="trash" ukuran={15} />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <Dialog
        buka={akanHapus !== null}
        tutup={tutupHapus}
        ukuran="sm"
        judul="Hapus komentar?"
        deskripsi={
          akanHapus ? (
            <>
              Komentar dari <strong>{akanHapus.author.name}</strong> akan dihapus permanen.
            </>
          ) : undefined
        }
        kaki={
          <>
            <button type="button" className="tombol" disabled={sibukTotal} onClick={tutupHapus}>
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              disabled={sibukTotal}
              onClick={() => void hapusKomentar()}
            >
              {sibuk === 'hapus' ? 'Menghapus...' : 'Hapus komentar'}
            </button>
          </>
        }
      >
        <div className="form">
          {dialogError ? (
            <div className="form-alert galat" role="alert">
              <Ikon nama="alert" ukuran={16} />
              <span>{dialogError}</span>
            </div>
          ) : null}
          {akanHapus ? <blockquote className="komentar-kutipan">{akanHapus.body}</blockquote> : null}
          <p className="form-hint">Komentar tidak dapat diedit dan tidak dapat dikembalikan.</p>
        </div>
      </Dialog>
    </div>
  );
}
