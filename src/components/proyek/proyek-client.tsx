'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { patchJson, postJson } from '@/lib/http-client';
import { Dialog } from '@/components/shell/dialog';
import { Ikon } from '@/components/shell/icons';
import { useAnnounce } from '@/components/shell/providers';

export interface ProyekItem {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly archivedAt: string | null;
  readonly taskTotal: number;
  readonly taskDone: number;
  readonly progress: { readonly percent: number | null; readonly label: string };
}

interface Props {
  readonly projects: readonly ProyekItem[];
  readonly role: 'ADMIN' | 'MEMBER';
  readonly arsip: boolean;
  readonly teamName: string;
}

const DUPLICATE_MESSAGE = 'Nama proyek sudah dipakai di tim ini.';

export function DaftarProyek({ projects: awal, role, arsip, teamName }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const projects = awal;
  const [formBuka, aturFormBuka] = useState(false);
  const [editId, aturEditId] = useState<string | null>(null);
  const [nama, aturNama] = useState('');
  const [deskripsi, aturDeskripsi] = useState('');
  const [fieldErrors, aturFieldErrors] = useState<Record<string, string>>({});
  const [formGalat, aturFormGalat] = useState<string | null>(null);
  const [pending, aturPending] = useState(false);
  const [konfirmasi, aturKonfirmasi] = useState<ProyekItem | null>(null);
  const [pendingArsip, aturPendingArsip] = useState(false);
  const [aksiGalat, aturAksiGalat] = useState<string | null>(null);
  const pemicuRef = useRef<HTMLButtonElement | null>(null);

  const admin = role === 'ADMIN';

  function bukaBuat() {
    aturEditId(null);
    aturNama('');
    aturDeskripsi('');
    aturFieldErrors({});
    aturFormGalat(null);
    aturFormBuka(true);
  }

  function bukaEdit(project: ProyekItem) {
    aturEditId(project.id);
    aturNama(project.name);
    aturDeskripsi(project.description ?? '');
    aturFieldErrors({});
    aturFormGalat(null);
    aturFormBuka(true);
  }

  function tutupForm() {
    if (pending) return;
    aturFormBuka(false);
  }

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    aturPending(true);
    aturFieldErrors({});
    aturFormGalat(null);

    const payload = {
      name: nama,
      description: deskripsi.trim().length === 0 ? null : deskripsi,
    };
    const result = editId
      ? await patchJson<{ project: { id: string; name: string } }>(
          `/api/projects/${editId}`,
          payload,
        )
      : await postJson<{ project: { id: string; name: string } }>('/api/projects', payload);

    aturPending(false);
    if (!result.ok) {
      if (result.error.fields && Object.keys(result.error.fields).length > 0) {
        aturFieldErrors(result.error.fields);
      } else if (result.status === 409) {
        aturFieldErrors({ name: result.error.message ?? DUPLICATE_MESSAGE });
      } else if (result.status === 403) {
        aturFormGalat('Hanya admin tim yang dapat membuat atau mengubah proyek.');
      } else if (result.error.code === 'PROJECT_ARCHIVED') {
        aturFormGalat('Proyek diarsipkan dan hanya dapat dibaca.');
      } else {
        aturFormGalat(result.error.message ?? 'Gagal menyimpan proyek. Coba lagi.');
      }
      return;
    }

    const namaTersimpan = result.data.project.name;
    aturFormBuka(false);
    announce(
      editId
        ? `Proyek ${namaTersimpan} diperbarui.`
        : `Proyek ${namaTersimpan} dibuat.`,
    );
    router.refresh();
  }

  async function arsipkan() {
    const project = konfirmasi;
    if (!project || pendingArsip) return;
    aturPendingArsip(true);
    aturAksiGalat(null);
    const result = await postJson<{ project: { id: string } }>(
      `/api/projects/${project.id}/arsip`,
      {},
    );
    aturPendingArsip(false);
    if (!result.ok) {
      aturAksiGalat(result.error.message ?? 'Gagal mengarsipkan proyek. Coba lagi.');
      return;
    }
    aturKonfirmasi(null);
    announce(`Proyek ${project.name} diarsipkan.`);
    pemicuRef.current?.focus();
    router.refresh();
  }

  async function pulihkan(project: ProyekItem) {
    if (pendingArsip) return;
    aturPendingArsip(true);
    aturAksiGalat(null);
    const result = await postJson<{ project: { id: string } }>(
      `/api/projects/${project.id}/pulihkan`,
      {},
    );
    aturPendingArsip(false);
    if (!result.ok) {
      aturAksiGalat(result.error.message ?? 'Gagal memulihkan proyek. Coba lagi.');
      return;
    }
    announce(`Proyek ${project.name} dipulihkan ke daftar aktif.`);
    router.refresh();
  }

  return (
    <>
      <div className="seg" role="navigation" aria-label="Filter proyek">
        <Link href="/proyek" aria-current={!arsip ? 'page' : undefined}>
          Aktif
        </Link>
        {admin ? (
          <Link href="/proyek?arsip=1" aria-current={arsip ? 'page' : undefined}>
            Arsip
          </Link>
        ) : null}
      </div>

      {aksiGalat ? (
        <div className="form-alert galat" role="alert">
          <Ikon nama="alert" ukuran={16} />
          <span>{aksiGalat}</span>
        </div>
      ) : null}

      <p className="papan-info" aria-live="polite">
        {arsip
          ? `${projects.length} proyek di arsip ${teamName}.`
          : `${projects.length} proyek aktif di ${teamName}.`}
      </p>

      {projects.length === 0 ? (
        <div className="kartu">
          <div className="kosong">
            <span className="kosong-ikon" aria-hidden="true">
              <Ikon nama="proyek" ukuran={24} />
            </span>
            {arsip ? (
              <>
                <h2>Arsip masih kosong</h2>
                <p>Proyek yang diarsipkan akan muncul di sini dan dapat dipulihkan oleh admin.</p>
              </>
            ) : (
              <>
                <h2>Belum ada proyek</h2>
                <p>
                  {admin
                    ? 'Buat proyek pertama untuk mulai mencatat tugas di Board tim.'
                    : 'Admin tim belum membuat proyek. Proyek yang dibuat akan muncul di sini.'}
                </p>
                {admin ? (
                  <button type="button" className="tombol tombol-utama" onClick={bukaBuat}>
                    <Ikon nama="plus" ukuran={16} />
                    Buat proyek
                  </button>
                ) : null}
              </>
            )}
          </div>
        </div>
      ) : (
        <ul className="proyek-grid">
          {projects.map((project) => (
            <li key={project.id} className="kartu proyek-kartu">
              <div className="proyek-kepala">
                <h2 className="proyek-judul">
                  <Link href={`/proyek/${project.id}`}>{project.name}</Link>
                </h2>
                {project.archivedAt ? (
                  <span className="lencana netral">
                    <Ikon nama="lock" ukuran={13} />
                    Diarsipkan
                  </span>
                ) : null}
              </div>
              {project.description ? <p className="proyek-desk">{project.description}</p> : null}

              <div>
                <div className="progres-baris">
                  <strong>{project.progress.label}</strong>
                  <span>
                    {project.taskTotal === 0
                      ? 'Belum ada tugas'
                      : `${project.taskDone} dari ${project.taskTotal} tugas selesai`}
                  </span>
                </div>
                {project.progress.percent !== null ? (
                  <div className="bar" aria-hidden="true" style={{ marginTop: 6 }}>
                    <i style={{ width: `${project.progress.percent}%` }} />
                  </div>
                ) : null}
              </div>

              <div className="proyek-aksi">
                <Link href={`/proyek/${project.id}`} className="tombol tombol-kecil">
                  <Ikon nama="papan" ukuran={15} />
                  Buka Board
                </Link>
                {admin && !project.archivedAt ? (
                  <>
                    <button
                      type="button"
                      className="tombol tombol-kecil"
                      onClick={() => bukaEdit(project)}
                    >
                      <Ikon nama="edit" ukuran={15} />
                      Ubah
                    </button>
                    <button
                      type="button"
                      className="tombol tombol-kecil tombol-ghost"
                      onClick={(event) => {
                        pemicuRef.current = event.currentTarget;
                        aturAksiGalat(null);
                        aturKonfirmasi(project);
                      }}
                    >
                      <Ikon nama="lock" ukuran={15} />
                      Arsipkan
                    </button>
                  </>
                ) : null}
                {admin && project.archivedAt ? (
                  <button
                    type="button"
                    className="tombol tombol-kecil"
                    disabled={pendingArsip}
                    onClick={() => void pulihkan(project)}
                  >
                    <Ikon nama="refresh" ukuran={15} />
                    Pulihkan
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {admin && !arsip ? (
        <div className="page-aksi">
          <button type="button" className="tombol tombol-utama" onClick={bukaBuat}>
            <Ikon nama="plus" ukuran={16} />
            Proyek baru
          </button>
        </div>
      ) : null}

      <Dialog
        buka={formBuka}
        tutup={tutupForm}
        judul={editId ? 'Ubah proyek' : 'Proyek baru'}
        deskripsi={
          editId
            ? 'Perbarui nama atau deskripsi proyek. Perubahan langsung berlaku untuk seluruh tim.'
            : 'Beri nama yang mudah dikenali. Nama proyek unik di dalam satu tim.'
        }
        labelAtas={editId ? 'Proyek' : 'Proyek baru'}
        kaki={
          <>
            <button type="button" className="tombol" onClick={tutupForm} disabled={pending}>
              Batal
            </button>
            <button
              type="submit"
              form="form-proyek"
              className="tombol tombol-utama"
              disabled={pending}
            >
              {pending ? 'Menyimpan…' : editId ? 'Simpan perubahan' : 'Buat proyek'}
            </button>
          </>
        }
      >
        <form id="form-proyek" className="form" onSubmit={simpan} noValidate>
          {formGalat ? (
            <div className="form-alert galat" role="alert">
              <Ikon nama="alert" ukuran={16} />
              <span>{formGalat}</span>
            </div>
          ) : null}
          <div className="form-field">
            <label className="form-label" htmlFor="proyek-nama">
              Nama proyek
            </label>
            <input
              id="proyek-nama"
              className="form-input"
              type="text"
              value={nama}
              maxLength={160}
              autoFocus
              required
              autoComplete="off"
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={fieldErrors.name ? 'proyek-nama-galat' : undefined}
              onChange={(event) => aturNama(event.target.value)}
              disabled={pending}
            />
            {fieldErrors.name ? (
              <p className="form-error" id="proyek-nama-galat" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="proyek-deskripsi">
              Deskripsi <span className="form-hint">(opsional)</span>
            </label>
            <textarea
              id="proyek-deskripsi"
              className="form-input"
              value={deskripsi}
              maxLength={4000}
              rows={4}
              aria-invalid={fieldErrors.description ? true : undefined}
              aria-describedby={fieldErrors.description ? 'proyek-deskripsi-galat' : undefined}
              onChange={(event) => aturDeskripsi(event.target.value)}
              disabled={pending}
            />
            {fieldErrors.description ? (
              <p className="form-error" id="proyek-deskripsi-galat" role="alert">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>
        </form>
      </Dialog>

      <Dialog
        buka={konfirmasi !== null}
        tutup={() => {
          if (!pendingArsip) aturKonfirmasi(null);
        }}
        judul="Arsipkan proyek?"
        deskripsi={
          konfirmasi
            ? `Proyek "${konfirmasi.name}" akan dipindahkan ke arsip dan disembunyikan dari daftar aktif anggota. Data tugas tetap tersimpan.`
            : undefined
        }
        ukuran="sm"
        kaki={
          <>
            <button
              type="button"
              className="tombol"
              disabled={pendingArsip}
              onClick={() => {
                aturKonfirmasi(null);
                pemicuRef.current?.focus();
              }}
            >
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-utama"
              disabled={pendingArsip}
              onClick={() => void arsipkan()}
            >
              {pendingArsip ? 'Mengarsipkan…' : 'Arsipkan proyek'}
            </button>
          </>
        }
      >
        <p className="form-hint">
          Proyek yang diarsipkan menjadi hanya-baca. Admin tetap dapat melihatnya di filter Arsip
          dan memulihkannya kapan saja.
        </p>
      </Dialog>
    </>
  );
}
