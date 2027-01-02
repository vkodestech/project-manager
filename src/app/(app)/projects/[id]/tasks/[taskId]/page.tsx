import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChecklistPanel } from '@/components/tasks/checklist-panel';
import { CommentPanel } from '@/components/tasks/comment-panel';
import { AttachmentPanel } from '@/components/tasks/attachment-panel';
import { Icon } from '@/components/shell/icons';
import { cn } from '@/components/shell/format';
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  formatDateOnly,
} from '@/domain/tasks';
import { requireUser } from '@/server/auth';
import { listChecklistItems } from '@/server/checklists';
import { listComments } from '@/server/comments';
import { getProjectAccess } from '@/server/projects';
import { getTaskAccess, getTaskById } from '@/server/tasks';
import { listTaskFiles } from '@/server/task-files';
import { getWorkspaceContext } from '@/server/workspace';

export const metadata: Metadata = {
  title: 'Task details',
};

export const dynamic = 'force-dynamic';

interface Props {
  readonly params: Promise<{ readonly id: string; readonly taskId: string }>;
}

export default async function TaskDetailPage({ params }: Props) {
  const user = await requireUser();
  const { id, taskId } = await params;
  const context = await getWorkspaceContext(user.id);
  if (!context.activeTeam) notFound();

  const projectAccess = await getProjectAccess(id, user.id, context.activeTeam.teamId);
  if (!projectAccess) notFound();

  const taskAccess = await getTaskAccess(taskId, user.id, context.activeTeam.teamId);
  if (!taskAccess || taskAccess.task.projectId !== projectAccess.project.id) notFound();

  const [task, items, comments, files] = await Promise.all([
    getTaskById(taskId, projectAccess.project.id),
    listChecklistItems(taskId),
    listComments(taskId, {
      userId: user.id,
      role: taskAccess.membership.role,
    }),
    listTaskFiles(taskId),
  ]);
  if (!task) notFound();

  const { project } = projectAccess;
  const archived = project.archivedAt !== null;
  const dueDate = formatDateOnly(task.dueDate);
  const deadlineDate = formatDateOnly(task.deadline);
  const { delay } = task;
  const lateDays = Math.max(delay.daysLateDeadline, delay.daysLateDue);
  const dueBadgeTone =
    delay.level === 'DELAYED'
      ? 'danger'
      : delay.level === 'DUE_PASSED' || delay.level === 'DONE_LATE'
        ? 'warning'
        : 'outline';

  return (
    <div className="page">
      <Link href={`/projects/${project.id}`} className="back">
        <Icon name="chevronLeft" size={15} />
        Back to project
      </Link>

      <header className="detail-header">
        <div className="page-title">
          <p className="eyebrow">{project.name}</p>
          <h1>{task.title}</h1>
          <div className="detail-meta">
            <span className="badge neutral">{TASK_STATUS_LABELS[task.status]}</span>
            <span className="badge outline">
              Priority {TASK_PRIORITY_LABELS[task.priority]}
            </span>
            <span className="badge outline">
              <Icon name="users" size={13} />
              {task.assignee ? task.assignee.name : 'Unassigned'}
            </span>
            {dueDate ? (
              <span className={cn('badge', dueBadgeTone)}>
                <Icon name="clock" size={13} />
                {delay.level === 'DUE_PASSED'
                  ? 'Due passed · '
                  : delay.level === 'DELAYED'
                    ? 'Overdue · '
                    : 'Due '}
                {dueDate}
              </span>
            ) : null}
            {deadlineDate ? (
              <span
                className={cn(
                  'badge',
                  delay.level === 'DELAYED' && delay.daysLateDeadline > 0 ? 'danger' : 'outline',
                )}
              >
                <Icon name="flag" size={13} />
                {delay.level === 'DELAYED' && delay.daysLateDeadline > 0
                  ? 'Past deadline · '
                  : 'Deadline '}
                {deadlineDate}
              </span>
            ) : null}
            {delay.level === 'DUE_PASSED' ? (
              <span className="badge warning">
                Due passed · {delay.daysLateDue} {delay.daysLateDue === 1 ? 'day' : 'days'} late
              </span>
            ) : null}
            {delay.level === 'DELAYED' ? (
              <span className="badge danger">
                Delayed · {lateDays} {lateDays === 1 ? 'day' : 'days'}{' '}
                {delay.daysLateDeadline > 0 ? 'past deadline' : 'past due'}
              </span>
            ) : null}
            {delay.level === 'DONE_ON_TIME' ? (
              <span className="badge success">Done on time</span>
            ) : null}
            {delay.level === 'DONE_LATE' ? (
              <span className="badge warning">
                Done late · {lateDays} {lateDays === 1 ? 'day' : 'days'}{' '}
                {delay.daysLateDeadline > 0 ? 'past deadline' : 'past due'}
              </span>
            ) : null}
            {archived ? (
              <span className="badge warning">
                <Icon name="lock" size={13} />
                Archived · read only
              </span>
            ) : null}
          </div>
          {task.description ? (
            <p className="page-sub task-detail-description">{task.description}</p>
          ) : null}
        </div>

        <div className="page-actions">
          {!archived ? (
            <Link href={`/board?project=${project.id}`} className="button">
              <Icon name="board" size={16} />
              Open Board
            </Link>
          ) : null}
        </div>
      </header>

      <AttachmentPanel key={task.id} taskId={task.id} initialFiles={files} readOnly={archived} />

      <div className="task-panel">
        <section className="card checklist-card" aria-labelledby="checklist-title">
          <ChecklistPanel taskId={task.id} initialItems={items} readOnly={archived} />
        </section>

        <section className="card comment-card" aria-labelledby="comments-title">
          <CommentPanel taskId={task.id} initialComments={comments} readOnly={archived} />
        </section>
      </div>
    </div>
  );
}
