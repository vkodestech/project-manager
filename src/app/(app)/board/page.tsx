import type { Metadata } from 'next';
import Link from 'next/link';
import { BoardKlien } from '@/components/papan/board-client';
import { PilihTimAktif } from '@/components/shell/pilih-tim-aktif';
import { Ikon } from '@/components/shell/icons';
import { listProjects } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { listBoardTasks, listTeamMembers } from '@/server/tasks';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Board',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly searchParams: Promise<{ readonly proyek?: string }>;
}

export default async function BoardPage({ searchParams }: Props) {
  const user = await requireUser();
  const [context, params] = await Promise.all([getWorkspaceContext(user.id), searchParams]);

  if (!context.activeTeam) {
    if (context.memberships.length > 0) {
      return (
        <div className="page">
          <header className="page-kepala">
            <div className="page-judul">
              <p className="eyebrow">Board</p>
              <h1>Board</h1>
              <p className="page-sub">
                Tim aktif yang tersimpan sudah tidak tersedia. Pilih tim yang masih Anda ikuti
                untuk membuka Board-nya.
              </p>
            </div>
          </header>
          <PilihTimAktif teams={context.memberships} />
        </div>
      );
    }
    return (
      <div className="page">
        <header className="page-kepala">
          <div className="page-judul">
            <p className="eyebrow">Board</p>
            <h1>Board</h1>
            <p className="page-sub">Board menampilkan tugas dari proyek aktif pada tim Anda.</p>
          </div>
        </header>
        <div className="kartu">
          <div className="kosong">
            <span className="kosong-ikon" aria-hidden="true">
              <Ikon nama="proyek" ukuran={24} />
            </span>
            <h2>Belum ada tim</h2>
            <p>Buat tim pertama Anda terlebih dahulu, lalu tambahkan proyek untuk mulai memakai Board.</p>
            <Link href="/proyek" className="tombol tombol-utama">
              Ke halaman Proyek
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const teamId = context.activeTeam.teamId;
  const projects = await listProjects(teamId, { archived: false });
  const terpilih =
    projects.find((project) => project.id === params.proyek) ?? projects[0] ?? null;

  if (!terpilih) {
    return (
      <div className="page">
        <header className="page-kepala">
          <div className="page-judul">
            <p className="eyebrow">{context.activeTeam.teamName}</p>
            <h1>Board</h1>
            <p className="page-sub">Pilih proyek untuk melihat papan tugas empat kolom.</p>
          </div>
        </header>
        <div className="kartu">
          <div className="kosong">
            <span className="kosong-ikon" aria-hidden="true">
              <Ikon nama="papan" ukuran={24} />
            </span>
            <h2>Belum ada proyek aktif</h2>
            <p>
              Board menampilkan tugas dari proyek yang aktif. Buat proyek terlebih dahulu, lalu
              kembali ke sini untuk mengelola tugasnya.
            </p>
            <Link href="/proyek" className="tombol tombol-utama">
              Ke halaman Proyek
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [tasks, members] = await Promise.all([
    listBoardTasks(terpilih.id, teamId),
    listTeamMembers(teamId),
  ]);
  const { progress } = terpilih;

  return (
    <div className="page">
      <header className="page-kepala">
        <div className="page-judul">
          <p className="eyebrow">{context.activeTeam.teamName}</p>
          <h1>Board</h1>
          <p className="page-sub">
            {terpilih.name} · {progress.total === 0 ? 'Belum ada tugas' : `${progress.done} dari ${progress.total} tugas selesai`} · {progress.label}
          </p>
        </div>
        <div className="page-aksi">
          <Link href={`/proyek/${terpilih.id}`} className="tombol">
            <Ikon nama="proyek" ukuran={16} />
            Detail proyek
          </Link>
        </div>
      </header>

      {projects.length > 1 ? (
        <form method="get" action="/board" className="pilih-proyek">
          <label htmlFor="pilih-proyek">Proyek</label>
          <select id="pilih-proyek" name="proyek" defaultValue={terpilih.id}>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <button type="submit" className="tombol">
            Tampilkan
          </button>
        </form>
      ) : null}

      <BoardKlien
        key={terpilih.id}
        project={{ id: terpilih.id, name: terpilih.name, archivedAt: null }}
        initialTasks={tasks}
        members={members}
        readOnly={false}
      />
    </div>
  );
}
