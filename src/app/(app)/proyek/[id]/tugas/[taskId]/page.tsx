import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChecklistPanel } from '@/components/tugas/checklist-panel';
import { CommentPanel } from '@/components/tugas/comment-panel';
import { Ikon } from '@/components/shell/icons';
import { kelas } from '@/components/shell/format';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  formatDateOnly,
  isTaskOverdue,
  todayDateOnly,
} from '@/domain/tasks';
import { requireUser } from '@/server/auth';
import { listChecklistItems } from '@/server/checklists';
import { listComments } from '@/server/comments';
import { getProjectAccess } from '@/server/projects';
import { getTaskAccess, getTaskById } from '@/server/tasks';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Detail tugas',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly params: Promise<{ readonly id: string; readonly taskId: string }>;
}

export default async function TugasDetailPage({ params }: Props) {
  const user = await requireUser();
  const { id, taskId } = await params;
  const context = await getWorkspaceContext(user.id);
  if (!context.activeTeam) notFound();

  const projectAccess = await getProjectAccess(id, user.id, context.activeTeam.teamId);
  if (!projectAccess) notFound();

  const taskAccess = await getTaskAccess(taskId, user.id, context.activeTeam.teamId);
  if (!taskAccess || taskAccess.task.projectId !== projectAccess.project.id) notFound();

  const [task, items, comments] = await Promise.all([
    getTaskById(taskId, projectAccess.project.id),
    listChecklistItems(taskId),
    listComments(taskId, {
      userId: user.id,
      role: taskAccess.membership.role,
    }),
  ]);
  if (!task) notFound();

  const { project } = projectAccess;
  const archived = project.archivedAt !== null;
  const tanggal = formatDateOnly(task.dueDate);
  const lewat = isTaskOverdue(task.dueDate, todayDateOnly(), task.status);

  return (
    <div className="page">
      <Link href={`/proyek/${project.id}`} className="kembali">
        <Ikon nama="chevronLeft" ukuran={15} />
        Kembali ke proyek
      </Link>

      <header className="detail-kepala">
        <div className="page-judul">
          <p className="eyebrow">{project.name}</p>
          <h1>{task.title}</h1>
          <div className="detail-meta">
            <span className="lencana netral">{TASK_STATUS_LABELS[task.status]}</span>
            <span className="lencana garis">
              Prioritas {TASK_PRIORITY_LABELS[task.priority]}
            </span>
            <span className="lencana garis">
              <Ikon nama="users" ukuran={13} />
              {task.assignee ? task.assignee.name : 'Belum ditugaskan'}
            </span>
            {tanggal ? (
              <span className={kelas('lencana', lewat ? 'bahaya' : 'garis')}>
                <Ikon nama="clock" ukuran={13} />
                {lewat ? 'Terlambat · ' : 'Tenggat '}
                {tanggal}
              </span>
            ) : null}
            {archived ? (
              <span className="lencana peringatan">
                <Ikon nama="lock" ukuran={13} />
                Diarsipkan · hanya baca
              </span>
            ) : null}
          </div>
          {task.description ? (
            <p className="page-sub tugas-detail-desk">{task.description}</p>
          ) : null}
        </div>

        <div className="page-aksi">
          {!archived ? (
            <Link href={`/board?proyek=${project.id}`} className="tombol">
              <Ikon nama="papan" ukuran={16} />
              Buka Board
            </Link>
          ) : null}
        </div>
      </header>

      <section className="kartu checklist-kartu" aria-labelledby="judul-checklist">
        <ChecklistPanel taskId={task.id} initialItems={items} readOnly={archived} />
      </section>

      <section className="kartu komentar-kartu" aria-labelledby="judul-komentar">
        <CommentPanel taskId={task.id} initialComments={comments} readOnly={archived} />
      </section>
    </div>
  );
}
