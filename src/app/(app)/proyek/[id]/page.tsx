import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BoardKlien } from '@/components/papan/board-client';
import { AksiArsip } from '@/components/proyek/aksi-arsip';
import { Ikon } from '@/components/shell/icons';
import { getProjectAccess, getProjectDetail } from '@/server/projects';
import { requireUser } from '@/server/auth';
import { listBoardTasks, listTeamMembers } from '@/server/tasks';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Detail proyek',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly params: Promise<{ readonly id: string }>;
}

export default async function ProyekDetailPage({ params }: Props) {
  const user = await requireUser();
  const { id } = await params;
  const context = await getWorkspaceContext(user.id);
  if (!context.activeTeam) notFound();
  const access = await getProjectAccess(id, user.id, context.activeTeam.teamId);
  if (!access) notFound();

  const { project, membership } = access;
  const archived = project.archivedAt !== null;
  const [detail, tasks, members] = await Promise.all([
    getProjectDetail(project.id),
    listBoardTasks(project.id, project.teamId),
    listTeamMembers(project.teamId),
  ]);
  if (!detail) notFound();

  const teamName =
    context.memberships.find((m) => m.teamId === project.teamId)?.teamName ?? 'Tim';
  const { progress } = detail;

  return (
    <div className="page">
      <Link href="/proyek" className="kembali">
        <Ikon nama="chevronLeft" ukuran={15} />
        Semua proyek
      </Link>

      <header className="detail-kepala">
        <div className="page-judul">
          <p className="eyebrow">{teamName}</p>
          <h1>{project.name}</h1>
          {project.description ? <p className="page-sub">{project.description}</p> : null}
          <div className="detail-meta">
            {archived ? (
              <span className="lencana peringatan">
                <Ikon nama="lock" ukuran={13} />
                Diarsipkan · hanya baca
              </span>
            ) : null}
            <span className="lencana garis">
              Peran Anda: {membership.role === 'ADMIN' ? 'Admin' : 'Anggota'}
            </span>
          </div>
          <div className="detail-progres">
            <div className="progres-baris">
              <span>
                {progress.total === 0
                  ? 'Belum ada tugas'
                  : `${progress.done} dari ${progress.total} tugas selesai`}
              </span>
              <strong>{progress.label}</strong>
            </div>
            <div
              className="bar"
              role="progressbar"
              aria-label="Progres proyek"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.percent ?? 0}
              aria-valuetext={progress.label}
            >
              <i style={{ width: `${progress.percent ?? 0}%` }} />
            </div>
          </div>
        </div>

        <div className="page-aksi">
          {membership.role === 'ADMIN' ? (
            <AksiArsip projectId={project.id} projectName={project.name} archived={archived} />
          ) : null}
          {!archived ? (
            <Link href={`/board?proyek=${project.id}`} className="tombol">
              <Ikon nama="papan" ukuran={16} />
              Buka di Board
            </Link>
          ) : null}
        </div>
      </header>

      <BoardKlien
        key={project.id}
        project={{ id: project.id, name: project.name, archivedAt: archived ? 'arsip' : null }}
        initialTasks={tasks}
        members={members}
        readOnly={archived}
      />
    </div>
  );
}
