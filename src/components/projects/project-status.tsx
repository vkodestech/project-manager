import { PROJECT_STATUS_LABELS, type ProjectStatus } from '@/domain/projects';
import { Icon, type IconName } from '@/components/shell/icons';

const DISPLAY: Record<ProjectStatus, { readonly cn: string; readonly icon: IconName }> = {
  ACTIVE: { cn: 'ok', icon: 'play' },
  ON_HOLD: { cn: 'warning', icon: 'pause' },
  COMPLETED: { cn: 'neutral', icon: 'checkCircle' },
  CANCELLED: { cn: 'danger', icon: 'xCircle' },
};

/** Project status badge (icon + text, not color alone). */
export function ProjectStatus({ status }: { readonly status: ProjectStatus }) {
  const { cn, icon } = DISPLAY[status];
  return (
    <span className={`badge ${cn}`} data-status={status}>
      <Icon name={icon} size={13} />
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}
