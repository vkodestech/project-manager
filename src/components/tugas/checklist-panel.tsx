'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import {
  CHECKLIST_CONTENT_MAX,
  checklistSummary,
  type ChecklistItemView,
  type ChecklistPayload,
} from '@/domain/checklist';
import { Ikon } from '@/components/shell/icons';
import { kelas } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';
import { deleteJson, patchJson, postJson, type ApiResult } from '@/lib/http-client';

interface Props {
  readonly taskId: string;
  readonly initialItems: readonly ChecklistItemView[];
  readonly readOnly: boolean;
}

export function ChecklistPanel({ taskId, initialItems, readOnly }: Props) {
  const announce = useAnnounce();
  const idInput = useId();
  const idError = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<readonly ChecklistItemView[]>(initialItems);
  const [content, setContent] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const summary = checklistSummary(items);
  const sibukTotal = sibuk !== null;
  const persen = summary.total === 0 ? 0 : Math.round((summary.done / summary.total) * 100);

  async function muatUlangChecklist(): Promise<boolean> {
    try {
      const response = await fetch(`/api/tasks/${taskId}/checklist`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return false;
      const data = (await response.json()) as ChecklistPayload;
      if (!Array.isArray(data.items)) return false;
      setItems(data.items);
      return true;
    } catch {
      return false;
    }
  }

  async function tanganiGagal(result: Extract<ApiResult<ChecklistPayload>, { ok: false }>): Promise<void> {
    if (result.error.fields?.content) setFieldError(result.error.fields.content);
    if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
      setFormError(result.error.message ?? 'Proyek diarsipkan dan hanya dapat dibaca.');
      return;
    }
    if (result.status === 409 && result.error.code === 'CHECKLIST_CHANGED') {
      const segar = await muatUlangChecklist();
      setFormError(
        segar
          ? (result.error.message ?? 'Checklist sudah berubah. Daftar terbaru telah dimuat ulang.')
          : `${result.error.message ?? 'Checklist sudah berubah.'} Muat ulang halaman untuk melihat data terbaru.`,
      );
      return;
    }
    if (result.status === 404) {
      const segar = await muatUlangChecklist();
      setFormError(
        segar
          ? 'Item atau tugas sudah berubah. Daftar checklist terbaru telah dimuat ulang.'
          : 'Tugas atau item checklist sudah tidak ada. Muat ulang halaman.',
      );
      return;
    }
    setFormError(result.error.message ?? 'Gagal menyimpan perubahan checklist. Coba lagi.');
  }

  async function tambahItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || sibukTotal) return;
    setFormError(null);
    setFieldError(null);

    const teks = content.trim();
    if (teks.length === 0) {
      setFieldError('Teks item checklist wajib diisi.');
      inputRef.current?.focus();
      return;
    }
    if (teks.length > CHECKLIST_CONTENT_MAX) {
      setFieldError(`Teks item checklist maksimal ${CHECKLIST_CONTENT_MAX} karakter.`);
      inputRef.current?.focus();
      return;
    }

    setSibuk('tambah');
    const result = await postJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist`, {
      content: teks,
    });
    setSibuk(null);

    if (!result.ok) {
      await tanganiGagal(result);
      return;
    }

    setItems(result.data.items);
    setContent('');
    announce(
      `Item checklist "${teks}" ditambahkan. ${result.data.summary.done} dari ${result.data.summary.total} item selesai.`,
    );
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function ubahStatus(item: ChecklistItemView, isDone: boolean) {
    if (readOnly || sibukTotal) return;
    const sebelumnya = items;
    setFormError(null);
    // Umpan balik langsung; dipulihkan bila permintaan gagal.
    setItems(items.map((row) => (row.id === item.id ? { ...row, isDone } : row)));
    setSibuk(item.id);
    const result = await patchJson<ChecklistPayload>(
      `/api/tasks/${taskId}/checklist/${item.id}`,
      { isDone },
    );
    setSibuk(null);

    if (!result.ok) {
      setItems(sebelumnya);
      await tanganiGagal(result);
      return;
    }

    setItems(result.data.items);
    announce(
      `Item "${item.content}" ditandai ${isDone ? 'selesai' : 'belum selesai'}. ${result.data.summary.done} dari ${result.data.summary.total} item selesai.`,
    );
  }

  async function hapusItem(item: ChecklistItemView) {
    if (readOnly || sibukTotal) return;
    setFormError(null);
    setSibuk(item.id);
    const result = await deleteJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist/${item.id}`);
    setSibuk(null);

    if (!result.ok) {
      await tanganiGagal(result);
      return;
    }

    setItems(result.data.items);
    announce(
      `Item checklist "${item.content}" dihapus. Tugas tetap ada. ${result.data.summary.done} dari ${result.data.summary.total} item selesai.`,
    );
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  async function geserItem(item: ChecklistItemView, arah: -1 | 1) {
    if (readOnly || sibukTotal) return;
    const indeks = items.findIndex((row) => row.id === item.id);
    const tujuan = indeks + arah;
    if (indeks < 0 || tujuan < 0 || tujuan >= items.length) return;

    const ids = items.map((row) => row.id);
    const tetangga = ids[tujuan];
    const sekarang = ids[indeks];
    if (!tetangga || !sekarang) return;
    ids[indeks] = tetangga;
    ids[tujuan] = sekarang;

    setFormError(null);
    setSibuk('urutkan');
    const result = await postJson<ChecklistPayload>(`/api/tasks/${taskId}/checklist/urutkan`, {
      ids,
    });
    setSibuk(null);

    if (!result.ok) {
      await tanganiGagal(result);
      return;
    }

    setItems(result.data.items);
    const posisiBaru = result.data.items.findIndex((row) => row.id === item.id);
    announce(
      `Item "${item.content}" dipindahkan ke urutan ${posisiBaru + 1} dari ${result.data.items.length}.`,
    );
    requestAnimationFrame(() => {
      const aksi = arah < 0 ? 'naik' : 'turun';
      const tombol = document.getElementById(`checklist-${item.id}-${aksi}`);
      if (tombol instanceof HTMLButtonElement && !tombol.disabled) tombol.focus();
      else if (inputRef.current) inputRef.current.focus();
    });
  }

  return (
    <div className="checklist-klien">
      <div className="checklist-kepala">
        <div className="checklist-judul-bungkus">
          <h2 id="judul-checklist">Checklist</h2>
          <p className="checklist-ringkas">
            {summary.total === 0
              ? 'Belum ada item'
              : `${summary.done} dari ${summary.total} item selesai`}
          </p>
        </div>
        <span className="lencana netral">
          <Ikon nama="checkCircle" ukuran={13} />
          Checklist {summary.done}/{summary.total}
        </span>
      </div>

      {summary.total > 0 ? (
        <div
          className="bar checklist-bar"
          role="progressbar"
          aria-label="Kemajuan checklist"
          aria-valuemin={0}
          aria-valuemax={summary.total}
          aria-valuenow={summary.done}
          aria-valuetext={`${summary.done} dari ${summary.total} item selesai`}
        >
          <i style={{ width: `${persen}%` }} />
        </div>
      ) : null}

      {readOnly ? (
        <p className="catatan">Proyek diarsipkan. Checklist hanya dapat dibaca.</p>
      ) : null}

      {formError ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={17} />
          <span>{formError}</span>
        </div>
      ) : null}

      {!readOnly ? (
        <form className="checklist-tambah" onSubmit={tambahItem} noValidate>
          <div className="checklist-tambah-baris">
            <label className="sr-only" htmlFor={idInput}>
              Teks item checklist baru
            </label>
            <input
              ref={inputRef}
              id={idInput}
              name="content"
              type="text"
              className="form-input"
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Tulis item checklist baru..."
              maxLength={CHECKLIST_CONTENT_MAX}
              autoComplete="off"
              disabled={sibukTotal}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? idError : undefined}
            />
            <button type="submit" className="tombol tombol-utama" disabled={sibukTotal}>
              <Ikon nama="plus" ukuran={16} />
              Tambah item
            </button>
          </div>
          {fieldError ? (
            <p className="form-error" id={idError} role="alert">
              {fieldError}
            </p>
          ) : (
            <p className="form-hint">Teks wajib diisi, maksimal {CHECKLIST_CONTENT_MAX} karakter.</p>
          )}
        </form>
      ) : null}

      {items.length === 0 ? (
        <div className="checklist-kosong">
          <span className="checklist-kosong-ikon" aria-hidden="true">
            <Ikon nama="checkCircle" ukuran={22} />
          </span>
          <div>
            <p>
              <strong>Belum ada item checklist.</strong>
            </p>
            <p>
              {readOnly
                ? 'Tugas ini belum memiliki item checklist.'
                : 'Tulis item pertama pada kolom di atas, lalu pilih “Tambah item” untuk mulai melacak pekerjaan.'}
            </p>
          </div>
        </div>
      ) : (
        <ol className="checklist-daftar" aria-label="Item checklist">
          {items.map((item, indeks) => (
            <li key={item.id} className={kelas('checklist-item', item.isDone && 'selesai')}>
              <label className="checklist-centang">
                <input
                  type="checkbox"
                  checked={item.isDone}
                  disabled={readOnly || sibukTotal}
                  onChange={(event) => void ubahStatus(item, event.target.checked)}
                />
                <span className="checklist-teks">{item.content}</span>
              </label>
              {!readOnly ? (
                <div className="checklist-aksi">
                  <button
                    type="button"
                    id={`checklist-${item.id}-naik`}
                    className="ikon-btn checklist-ikon"
                    aria-label={`Naikkan item ${item.content}`}
                    title="Naik"
                    disabled={sibukTotal || indeks === 0}
                    onClick={() => void geserItem(item, -1)}
                  >
                    <Ikon nama="arrowUp" ukuran={15} />
                  </button>
                  <button
                    type="button"
                    id={`checklist-${item.id}-turun`}
                    className="ikon-btn checklist-ikon"
                    aria-label={`Turunkan item ${item.content}`}
                    title="Turun"
                    disabled={sibukTotal || indeks === items.length - 1}
                    onClick={() => void geserItem(item, 1)}
                  >
                    <Ikon nama="arrowDown" ukuran={15} />
                  </button>
                  <button
                    type="button"
                    id={`checklist-${item.id}-hapus`}
                    className="ikon-btn checklist-ikon checklist-hapus"
                    aria-label={`Hapus item ${item.content}`}
                    title="Hapus item"
                    disabled={sibukTotal}
                    onClick={() => void hapusItem(item)}
                  >
                    <Ikon nama="trash" ukuran={15} />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
