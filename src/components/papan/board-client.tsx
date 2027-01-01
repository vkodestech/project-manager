'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteJson, patchJson, postJson } from '@/lib/http-client';
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  formatDateOnly,
  isTaskOverdue,
  todayDateOnly,
  type TaskPriority,
  type TaskStatus,
} from '@/domain/tasks';
import { Dialog } from '@/components/shell/dialog';
import { Ikon } from '@/components/shell/icons';
import { kelas, initials } from '@/components/shell/format';
import { useAnnounce } from '@/components/shell/providers';

export interface BoardTaskView {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: TaskStatus;
  readonly priority: TaskPriority;
  readonly assignee: { readonly id: string; readonly name: string } | null;
  readonly dueDate: string | null;
  readonly position: number;
  readonly version: number;
  readonly checklist: { readonly total: number; readonly done: number };
}

export interface AnggotaRingkas {
  readonly userId: string;
  readonly name: string;
  readonly role: 'ADMIN' | 'MEMBER';
}

interface Props {
  readonly project: {
    readonly id: string;
    readonly name: string;
    readonly archivedAt: string | null;
  };
  readonly initialTasks: readonly BoardTaskView[];
  readonly members: readonly AnggotaRingkas[];
  readonly readOnly: boolean;
}

const PRIO_KELAS: Record<TaskPriority, string> = {
  LOW: 'prio-rendah',
  MEDIUM: 'prio-sedang',
  HIGH: 'prio-tinggi',
  URGENT: 'prio-mendesak',
};

const KOLOM_URUT: readonly TaskStatus[] = TASK_STATUSES;

type Fokus = { readonly id: string; readonly aksi: string };

type FormState =
  | { readonly mode: 'buat'; readonly status: TaskStatus }
  | { readonly mode: 'ubah'; readonly task: BoardTaskView };

interface NilaiForm {
  readonly title: string;
  readonly description: string;
  readonly priority: TaskPriority;
  readonly assigneeId: string;
  readonly dueDate: string;
}

function toneDari(id: string): number {
  let jumlah = 0;
  for (let i = 0; i < id.length; i += 1) jumlah = (jumlah + id.charCodeAt(i)) % 6;
  return jumlah;
}

function hariIni(): string {
  return todayDateOnly(new Date());
}

export function BoardKlien({ project, initialTasks, members, readOnly }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [tugas, aturTugas] = useState<readonly BoardTaskView[]>(initialTasks);
  const [sibuk, aturSibuk] = useState<ReadonlySet<string>>(new Set());
  const [galatPapan, aturGalatPapan] = useState<string | null>(null);
  const [form, aturForm] = useState<FormState | null>(null);
  const [hapus, aturHapus] = useState<BoardTaskView | null>(null);
  const [nilai, aturNilai] = useState<NilaiForm>({
    title: '',
    description: '',
    priority: 'MEDIUM',
    assigneeId: '',
    dueDate: '',
  });
  const [galatForm, aturGalatForm] = useState<string | null>(null);
  const [galatField, aturGalatField] = useState<Record<string, string>>({});
  const [galatHapus, aturGalatHapus] = useState<string | null>(null);
  const [sedangSimpan, aturSedangSimpan] = useState(false);
  const [fokus, aturFokus] = useState<Fokus | null>(null);
  const judulRef = useRef<HTMLInputElement>(null);
  const [tanggalHariIni] = useState(() => hariIni());

  useEffect(() => {
    if (!fokus) return;
    const utama = document.getElementById(`task-${fokus.id}`);
    const khusus = document.getElementById(`task-${fokus.id}-${fokus.aksi}`);
    let target: HTMLElement | null = null;
    if (khusus instanceof HTMLElement && !(khusus instanceof HTMLButtonElement && khusus.disabled)) {
      target = khusus;
    }
    if (!target) target = utama instanceof HTMLElement ? utama : null;
    target?.focus();
    const jadwal = requestAnimationFrame(() => aturFokus(null));
    return () => cancelAnimationFrame(jadwal);
  }, [fokus, tugas]);

  const ambilTugas = useCallback(async (): Promise<BoardTaskView[] | null> => {
    try {
      const response = await fetch(`/api/projects/${project.id}/tasks`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { tasks?: BoardTaskView[] };
      if (!Array.isArray(data.tasks)) return null;
      aturTugas(data.tasks);
      return data.tasks;
    } catch {
      return null;
    }
  }, [project.id]);

  function tandaiSibuk(id: string, aktif: boolean) {
    aturSibuk((prev) => {
      const next = new Set(prev);
      if (aktif) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function tanganiKonflik(pesan: string) {
    const segar = await ambilTugas();
    if (segar) {
      aturGalatPapan(
        `${pesan} Papan sudah dimuat ulang dengan data terbaru (${segar.length} tugas).`,
      );
      announce('Papan dimuat ulang karena ada perubahan dari pengguna lain.');
    } else {
      aturGalatPapan(`${pesan} Muat ulang halaman untuk melihat data terbaru.`);
    }
    router.refresh();
  }

  async function pindah(
    task: BoardTaskView,
    targetStatus: TaskStatus,
    targetIndex: number,
    aksi: string,
  ) {
    if (readOnly || sibuk.has(task.id)) return;
    aturGalatPapan(null);
    tandaiSibuk(task.id, true);
    const result = await postJson<{ task: BoardTaskView }>(`/api/tasks/${task.id}/pindah`, {
      status: targetStatus,
      position: targetIndex,
      version: task.version,
    });
    tandaiSibuk(task.id, false);

    if (!result.ok) {
      if (result.status === 409 && result.error.code === 'VERSION_CONFLICT') {
        await tanganiKonflik(
          result.error.message ?? 'Papan sudah diperbarui oleh pengguna lain.',
        );
        return;
      }
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        aturGalatPapan(result.error.message ?? 'Proyek diarsipkan dan hanya dapat dibaca.');
        router.refresh();
        return;
      }
      aturGalatPapan(result.error.message ?? 'Gagal memindahkan tugas. Coba lagi.');
      return;
    }

    const segar = await ambilTugas();
    const pindahKe = result.data.task;
    const jumlahKolom = segar
      ? segar.filter((item) => item.status === pindahKe.status).length
      : pindahKe.position + 1;
    aturFokus({ id: task.id, aksi });
    announce(
      `Tugas "${task.title}" dipindahkan ke kolom ${TASK_STATUS_LABELS[pindahKe.status]}, urutan ${pindahKe.position + 1} dari ${jumlahKolom}.`,
    );
    router.refresh();
  }

  function bukaTambah(status: TaskStatus) {
    aturGalatForm(null);
    aturGalatField({});
    aturNilai({
      title: '',
      description: '',
      priority: 'MEDIUM',
      assigneeId: '',
      dueDate: '',
    });
    aturForm({ mode: 'buat', status });
    requestAnimationFrame(() => judulRef.current?.focus());
  }

  function bukaUbah(task: BoardTaskView) {
    aturGalatForm(null);
    aturGalatField({});
    aturNilai({
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      assigneeId: task.assignee?.id ?? '',
      dueDate: task.dueDate ?? '',
    });
    aturForm({ mode: 'ubah', task });
    requestAnimationFrame(() => judulRef.current?.focus());
  }

  async function simpanTugas(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || sedangSimpan) return;
    aturSedangSimpan(true);
    aturGalatForm(null);
    aturGalatField({});

    const body = {
      title: nilai.title,
      description: nilai.description.trim().length > 0 ? nilai.description : null,
      priority: nilai.priority,
      assigneeId: nilai.assigneeId.length > 0 ? nilai.assigneeId : null,
      dueDate: nilai.dueDate.length > 0 ? nilai.dueDate : null,
    };

    const result =
      form.mode === 'buat'
        ? await postJson<{ task: BoardTaskView }>(`/api/projects/${project.id}/tasks`, {
            ...body,
            status: form.status,
          })
        : await patchJson<{ task: BoardTaskView }>(`/api/tasks/${form.task.id}`, body);

    aturSedangSimpan(false);

    if (!result.ok) {
      if (result.status === 422 && result.error.fields) {
        aturGalatField(result.error.fields);
        aturGalatForm(result.error.message ?? 'Periksa kembali data tugas Anda.');
        return;
      }
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        aturGalatForm(result.error.message ?? 'Proyek diarsipkan dan hanya dapat dibaca.');
        return;
      }
      if (result.status === 404) {
        aturGalatForm('Tugas sudah tidak ada. Papan akan dimuat ulang.');
        await tanganiKonflik('Data papan berubah.');
        aturForm(null);
        return;
      }
      aturGalatForm(result.error.message ?? 'Gagal menyimpan tugas. Coba lagi.');
      return;
    }

    const simpan = result.data.task;
    const mode = form.mode;
    const judul = simpan.title;
    const statusTujuan = simpan.status;
    aturForm(null);

    const segar = await ambilTugas();
    aturGalatPapan(null);
    if (mode === 'buat') {
      // Fokus kembali ke tombol tambah kolom tujuan agar alur keyboard tetap dekat.
      const idTambah = `tambah-${statusTujuan}`;
      requestAnimationFrame(() => {
        document.getElementById(idTambah)?.focus();
      });
    } else {
      aturFokus({ id: simpan.id, aksi: 'kartu' });
    }
    const jumlahKolom = segar
      ? segar.filter((item) => item.status === statusTujuan).length
      : undefined;
    announce(
      mode === 'buat'
        ? `Tugas "${judul}" ditambahkan ke kolom ${TASK_STATUS_LABELS[statusTujuan]}${jumlahKolom !== undefined ? `, total ${jumlahKolom} tugas di kolom ini` : ''}.`
        : `Tugas "${judul}" diperbarui.`,
    );
    router.refresh();
  }

  async function hapusTugas() {
    if (!hapus || sedangSimpan) return;
    const target = hapus;
    aturSedangSimpan(true);
    aturGalatHapus(null);
    const result = await deleteJson<{ ok: boolean; id: string }>(`/api/tasks/${target.id}`);
    aturSedangSimpan(false);
    if (!result.ok) {
      if (result.status === 409 && result.error.code === 'PROJECT_ARCHIVED') {
        aturGalatHapus(result.error.message ?? 'Proyek diarsipkan dan hanya dapat dibaca.');
        return;
      }
      if (result.status === 404) {
        aturHapus(null);
        await tanganiKonflik('Tugas sudah dihapus oleh pengguna lain.');
        return;
      }
      aturGalatHapus(result.error.message ?? 'Gagal menghapus tugas. Coba lagi.');
      return;
    }
    aturHapus(null);
    const segar = await ambilTugas();
    requestAnimationFrame(() => {
      const tombol = document.getElementById(`tambah-${target.status}`);
      if (tombol instanceof HTMLElement && !(tombol instanceof HTMLButtonElement && tombol.disabled)) {
        tombol.focus();
      } else {
        document.getElementById('konten')?.focus();
      }
    });
    announce(
      `Tugas "${target.title}" dihapus. Checklist dan komentarnya ikut terhapus. Progres proyek dihitung ulang${segar ? `, tersisa ${segar.length} tugas` : ''}.`,
    );
    router.refresh();
  }

  function kolomDari(status: TaskStatus): BoardTaskView[] {
    return tugas
      .filter((t) => t.status === status)
      .sort((a, b) => (a.position !== b.position ? a.position - b.position : a.id < b.id ? -1 : 1));
  }

  function pindahKeyboard(task: BoardTaskView, status: TaskStatus, indeks: number) {
    const indeksKolom = KOLOM_URUT.indexOf(status);
    if (indeksKolom < 0) return;
    const isi = kolomDari(status);
    const posisiSekarang = isi.findIndex((t) => t.id === task.id);

    if (indeks === Number.NEGATIVE_INFINITY) {
      // ArrowLeft: pindah ke akhir kolom sebelumnya.
      if (indeksKolom === 0) return;
      const tujuan = KOLOM_URUT[indeksKolom - 1];
      if (tujuan) void pindah(task, tujuan, 99_999, 'kartu');
    } else if (indeks === Number.POSITIVE_INFINITY) {
      if (indeksKolom === KOLOM_URUT.length - 1) return;
      const tujuan = KOLOM_URUT[indeksKolom + 1];
      if (tujuan) void pindah(task, tujuan, 99_999, 'kartu');
    } else if (indeks < 0) {
      if (posisiSekarang <= 0) return;
      void pindah(task, status, posisiSekarang - 1, 'kartu');
    } else if (indeks > 0) {
      if (posisiSekarang >= isi.length - 1) return;
      void pindah(task, status, posisiSekarang + 1, 'kartu');
    }
  }

  function onCardKeyDown(event: KeyboardEvent<HTMLElement>, task: BoardTaskView) {
    if (event.target !== event.currentTarget) return;
    if (readOnly || sibuk.has(task.id)) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      pindahKeyboard(task, task.status, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      pindahKeyboard(task, task.status, 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      pindahKeyboard(task, task.status, Number.NEGATIVE_INFINITY);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      pindahKeyboard(task, task.status, Number.POSITIVE_INFINITY);
    }
  }

  const total = tugas.length;

  return (
    <div className="papan-bungkus">
      {readOnly ? (
        <div className="catatan-banner" role="note">
          <Ikon nama="lock" ukuran={17} />
          <p>
            <strong>Proyek ini diarsipkan.</strong> Board hanya dapat dibaca. Pulihkan proyek dari
            halaman Proyek untuk kembali mengubah tugas.
          </p>
        </div>
      ) : null}

      {galatPapan ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={17} />
          <span>{galatPapan}</span>
        </div>
      ) : null}

      <div className="papan-kepala">
        <p className="papan-info" aria-live="polite">
          {total} tugas · {readOnly ? 'Hanya baca' : 'Pilih kartu lalu gunakan tombol atau tombol panah untuk memindahkan.'}
        </p>
        {!readOnly ? (
          <button
            type="button"
            className="tombol tombol-utama"
            onClick={() => bukaTambah('TODO')}
            id="tambah-tugas-atas"
          >
            <Ikon nama="plus" ukuran={16} />
            Tambah tugas
          </button>
        ) : null}
      </div>

      <div className="papan" role="region" aria-label={`Board proyek ${project.name}`}>
        {KOLOM_URUT.map((status) => {
          const isi = kolomDari(status);
          const idJudul = `kolom-${status}`;
          return (
            <section
              key={status}
              className="kolom-papan"
              data-status={status}
              aria-labelledby={idJudul}
            >
              <div className="kolom-kepala">
                <h2 className="kolom-judul" id={idJudul}>
                  <span className="kolom-titik" aria-hidden="true" />
                  <span>{TASK_STATUS_LABELS[status]}</span>
                  <span className="kolom-hitung">
                    {isi.length}
                    <span className="sr-only"> tugas</span>
                  </span>
                </h2>
              </div>

              {isi.length === 0 ? (
                <p className="kolom-kosong">Belum ada tugas di kolom ini.</p>
              ) : (
                <ol className="kolom-daftar" aria-label={`Tugas ${TASK_STATUS_LABELS[status]}`}>
                  {isi.map((task, indeks) => {
                    const sibukKartu = sibuk.has(task.id);
                    const tanggal = formatDateOnly(task.dueDate);
                    const lewat = isTaskOverdue(task.dueDate, tanggalHariIni, task.status);
                    return (
                      <li key={task.id}>
                        <article
                          id={`task-${task.id}`}
                          className={kelas('kartu-tugas', sibukKartu && 'sibuk')}
                          tabIndex={readOnly ? undefined : 0}
                          aria-busy={sibukKartu || undefined}
                          aria-label={readOnly ? undefined : `Kartu tugas ${task.title}`}
                          onKeyDown={(event) => onCardKeyDown(event, task)}
                        >
                          <h3 className="tugas-judul">
                            <Link
                              href={`/proyek/${project.id}/tugas/${task.id}`}
                              className="tugas-judul-tautan"
                            >
                              {task.title}
                            </Link>
                          </h3>
                          {task.description ? (
                            <p className="tugas-desk">{task.description}</p>
                          ) : null}

                          <div className="tugas-meta">
                            <span className={kelas('lencana', PRIO_KELAS[task.priority])}>
                              Prioritas {TASK_PRIORITY_LABELS[task.priority]}
                            </span>
                            {task.assignee ? (
                              <span className="tugas-orang">
                                <span
                                  className="av av-xs"
                                  data-tone={toneDari(task.assignee.id)}
                                  aria-hidden="true"
                                >
                                  {initials(task.assignee.name)}
                                </span>
                                <span>{task.assignee.name}</span>
                              </span>
                            ) : (
                              <span className="tugas-orang">Belum ditugaskan</span>
                            )}
                            {tanggal ? (
                              <span className={kelas('tugas-tenggat', lewat && 'lewat')}>
                                <Ikon nama="clock" ukuran={13} />
                                <span>
                                  {lewat ? 'Terlambat · ' : 'Tenggat '}
                                  {tanggal}
                                </span>
                              </span>
                            ) : null}
                            {task.checklist.total > 0 ? (
                              <span className="tugas-orang">
                                <Ikon nama="checkCircle" ukuran={13} />
                                <span>
                                  Checklist {task.checklist.done}/{task.checklist.total}
                                </span>
                              </span>
                            ) : null}
                          </div>

                          {!readOnly ? (
                            <div className="tugas-aksi">
                              <button
                                type="button"
                                id={`task-${task.id}-naik`}
                                className="tombol tombol-kecil"
                                disabled={sibukKartu || indeks === 0}
                                onClick={() => {
                                  const asli = isi[indeks];
                                  if (!asli) return;
                                  void pindah(asli, status, indeks - 1, 'naik');
                                }}
                              >
                                <Ikon nama="arrowUp" ukuran={14} />
                                Naik
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-turun`}
                                className="tombol tombol-kecil"
                                disabled={sibukKartu || indeks === isi.length - 1}
                                onClick={() => {
                                  const asli = isi[indeks];
                                  if (!asli) return;
                                  void pindah(asli, status, indeks + 1, 'turun');
                                }}
                              >
                                <Ikon nama="arrowDown" ukuran={14} />
                                Turun
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-ubah`}
                                className="tombol tombol-kecil"
                                disabled={sibukKartu}
                                onClick={() => bukaUbah(task)}
                              >
                                <Ikon nama="edit" ukuran={14} />
                                Ubah
                              </button>
                              <button
                                type="button"
                                id={`task-${task.id}-hapus`}
                                className="tombol tombol-kecil"
                                disabled={sibukKartu}
                                onClick={() => {
                                  aturGalatHapus(null);
                                  aturHapus(task);
                                }}
                                aria-label={`Hapus tugas ${task.title}`}
                              >
                                <Ikon nama="trash" ukuran={14} />
                                Hapus
                              </button>
                              <div className="tugas-pindah">
                                <label htmlFor={`task-${task.id}-pindah`}>Pindahkan ke</label>
                                <select
                                  id={`task-${task.id}-pindah`}
                                  value={task.status}
                                  disabled={sibukKartu}
                                  aria-label={`Pindahkan ${task.title} ke kolom`}
                                  onChange={(event) => {
                                    const tujuan = event.target.value as TaskStatus;
                                    void pindah(task, tujuan, 99_999, 'pindah');
                                  }}
                                >
                                  {KOLOM_URUT.map((s) => (
                                    <option key={s} value={s}>
                                      {TASK_STATUS_LABELS[s]}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          ) : null}
                        </article>
                      </li>
                    );
                  })}
                </ol>
              )}

              {!readOnly ? (
                <button
                  type="button"
                  id={`tambah-${status}`}
                  className="kolom-tambah"
                  onClick={() => bukaTambah(status)}
                  aria-label={`Tambah tugas di kolom ${TASK_STATUS_LABELS[status]}`}
                >
                  <Ikon nama="plus" ukuran={15} />
                  Tambah tugas
                </button>
              ) : null}
            </section>
          );
        })}
      </div>

      <Dialog
        buka={form !== null}
        tutup={() => {
          if (!sedangSimpan) aturForm(null);
        }}
        ukuran="md"
        judul={form?.mode === 'ubah' ? 'Ubah tugas' : 'Tambah tugas'}
        deskripsi={
          form?.mode === 'ubah'
            ? 'Perubahan akan langsung terlihat di Board.'
            : form
              ? `Tugas baru akan masuk ke kolom ${TASK_STATUS_LABELS[form.status]}.`
              : undefined
        }
        kaki={
          <>
            <button
              type="button"
              className="tombol"
              disabled={sedangSimpan}
              onClick={() => aturForm(null)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="form-tugas"
              className="tombol tombol-utama"
              disabled={sedangSimpan}
            >
              {sedangSimpan ? 'Menyimpan…' : form?.mode === 'ubah' ? 'Simpan perubahan' : 'Tambah tugas'}
            </button>
          </>
        }
      >
        <form id="form-tugas" className="form" onSubmit={simpanTugas} noValidate>
          {galatForm ? (
            <div className="form-alert galat" role="alert">
              <Ikon nama="alert" ukuran={16} />
              <span>{galatForm}</span>
            </div>
          ) : null}

          <div className="form-field">
            <label className="form-label" htmlFor="tugas-judul">
              Judul tugas
            </label>
            <input
              ref={judulRef}
              id="tugas-judul"
              name="title"
              className="form-input"
              type="text"
              value={nilai.title}
              maxLength={200}
              required
              autoComplete="off"
              onChange={(e) => aturNilai({ ...nilai, title: e.target.value })}
              aria-invalid={galatField.title ? true : undefined}
              aria-describedby={galatField.title ? 'tugas-judul-galat' : undefined}
              disabled={sedangSimpan}
            />
            {galatField.title ? (
              <p className="form-error" id="tugas-judul-galat" role="alert">
                {galatField.title}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="tugas-deskripsi">
              Deskripsi <span className="form-hint">(opsional)</span>
            </label>
            <textarea
              id="tugas-deskripsi"
              name="description"
              className="form-input"
              value={nilai.description}
              maxLength={5000}
              rows={3}
              onChange={(e) => aturNilai({ ...nilai, description: e.target.value })}
              aria-invalid={galatField.description ? true : undefined}
              aria-describedby={galatField.description ? 'tugas-deskripsi-galat' : undefined}
              disabled={sedangSimpan}
            />
            {galatField.description ? (
              <p className="form-error" id="tugas-deskripsi-galat" role="alert">
                {galatField.description}
              </p>
            ) : null}
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label className="form-label" htmlFor="tugas-prioritas">
                Prioritas
              </label>
              <select
                id="tugas-prioritas"
                name="priority"
                className="form-input"
                value={nilai.priority}
                onChange={(e) => aturNilai({ ...nilai, priority: e.target.value as TaskPriority })}
                aria-invalid={galatField.priority ? true : undefined}
                aria-describedby={galatField.priority ? 'tugas-prioritas-galat' : undefined}
                disabled={sedangSimpan}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              {galatField.priority ? (
                <p className="form-error" id="tugas-prioritas-galat" role="alert">
                  {galatField.priority}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="tugas-tenggat">
                Tenggat <span className="form-hint">(opsional)</span>
              </label>
              <input
                id="tugas-tenggat"
                name="dueDate"
                className="form-input"
                type="date"
                value={nilai.dueDate}
                onChange={(e) => aturNilai({ ...nilai, dueDate: e.target.value })}
                aria-invalid={galatField.dueDate ? true : undefined}
                aria-describedby={galatField.dueDate ? 'tugas-tenggat-galat' : undefined}
                disabled={sedangSimpan}
              />
              {galatField.dueDate ? (
                <p className="form-error" id="tugas-tenggat-galat" role="alert">
                  {galatField.dueDate}
                </p>
              ) : null}
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="tugas-penanggung">
              Penanggung jawab <span className="form-hint">(opsional)</span>
            </label>
            <select
              id="tugas-penanggung"
              name="assigneeId"
              className="form-input"
              value={nilai.assigneeId}
              onChange={(e) => aturNilai({ ...nilai, assigneeId: e.target.value })}
              aria-invalid={galatField.assigneeId ? true : undefined}
              aria-describedby={galatField.assigneeId ? 'tugas-penanggung-galat' : undefined}
              disabled={sedangSimpan}
            >
              <option value="">Belum ditugaskan</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </select>
            {galatField.assigneeId ? (
              <p className="form-error" id="tugas-penanggung-galat" role="alert">
                {galatField.assigneeId}
              </p>
            ) : null}
            {galatField._form ? (
              <p className="form-error" role="alert">
                {galatField._form}
              </p>
            ) : null}
          </div>
        </form>
      </Dialog>

      <Dialog
        buka={hapus !== null}
        tutup={() => {
          if (!sedangSimpan) aturHapus(null);
        }}
        ukuran="sm"
        judul="Hapus tugas?"
        deskripsi={
          hapus ? (
            <>
              Tugas <strong>{hapus.title}</strong> akan dihapus permanen.
            </>
          ) : undefined
        }
        kaki={
          <>
            <button
              type="button"
              className="tombol"
              disabled={sedangSimpan}
              onClick={() => aturHapus(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              disabled={sedangSimpan}
              onClick={() => void hapusTugas()}
            >
              {sedangSimpan ? 'Menghapus…' : 'Hapus tugas'}
            </button>
          </>
        }
      >
        <div className="form">
          {galatHapus ? (
            <div className="form-alert galat" role="alert">
              <Ikon nama="alert" ukuran={16} />
              <span>{galatHapus}</span>
            </div>
          ) : null}
          <p className="form-hint">
            Checklist dan komentar pada tugas ini ikut terhapus dan tidak dapat dikembalikan.
            Posisi kartu lain di kolom yang sama dirapatkan, lalu progres proyek dihitung ulang.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
