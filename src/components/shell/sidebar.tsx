'use client';

import Link from 'next/link';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { Icon } from './icons';
import { cn } from './format';
import { MAIN_NAV, activeAt } from './nav';
import { TeamPicker, ROLE_LABELS, type TeamSummary } from './team-picker';
import { useSide } from './providers';

export interface SidebarUser {
  readonly name: string;
  readonly email: string;
}

interface SidebarContentProps {
  readonly teams: readonly TeamSummary[];
  readonly activeTeamId: string | null;
  readonly user: SidebarUser;
  readonly pathname: string;
  readonly onHelp: () => void;
  readonly onCloseMobile?: () => void;
}

/** Sidebar content used on desktop (rail) and in the mobile drawer. */
export function SidebarContent({
  teams,
  activeTeamId,
  user,
  pathname,
  onHelp,
  onCloseMobile,
}: SidebarContentProps) {
  const { collapsed, setCollapsed } = useSide();
  const active = activeAt(pathname, MAIN_NAV);
  const activeTeam = teams.find((t) => t.teamId === activeTeamId) ?? teams[0] ?? null;

  return (
    <>
      <div className="side-header">
        <Link href="/projects" className="logo">
          <span className="logo-mark" aria-hidden="true">
            PM
          </span>
          <span className="logo-text">
            <span className="logo-word">Project</span>
            <span className="logo-sub">Manager</span>
          </span>
          <span className="sr-only">— Go to Projects</span>
        </Link>
        {onCloseMobile ? (
          <button
            type="button"
            className="icon-button side-close"
            aria-label="Close navigation menu"
            onClick={onCloseMobile}
          >
            <Icon name="x" size={18} />
          </button>
        ) : (
          <button
            type="button"
            className="side-toggle"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="side-nav"
            onClick={() => setCollapsed(!collapsed)}
          >
            <Icon name="sidebar" size={18} />
          </button>
        )}
      </div>

      {onCloseMobile ? (
        <TeamPicker teams={teams} activeTeamId={activeTeamId} onDone={onCloseMobile} />
      ) : (
        <TeamPicker teams={teams} activeTeamId={activeTeamId} />
      )}

      <nav className="nav" aria-label="Main navigation">
        <p className="nav-label">Workspace</p>
        {MAIN_NAV.map((item) => {
          const selected = active?.href === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn('nav-item', selected && 'active')}
              aria-current={selected ? 'page' : undefined}
              aria-label={item.label}
              title={item.label}
              onClick={onCloseMobile}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="side-bottom">
        <div className="help-card">
          <strong>
            <Icon name="help" size={16} />
            Quick help
          </strong>
          <p>Press Ctrl+K or / to search projects and pages.</p>
          <button type="button" className="button button-small" onClick={onHelp}>
            View shortcuts
          </button>
        </div>
        <p className="side-version">
          {activeTeam ? `${ROLE_LABELS[activeTeam.role]} · ${user.name}` : user.name}
        </p>
      </div>
    </>
  );
}

interface MobileNavDialogProps {
  readonly open: boolean;
  readonly close: () => void;
  readonly children: ReactNode;
}

/** Mobile navigation drawer based on native <dialog> (focus trapped, Esc closes). */
export function MobileNavDialog({ open, close, children }: MobileNavDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  function onClickBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }

  return (
    <dialog
      ref={ref}
      id="mobile-nav"
      className="nav-dialog"
      aria-label="Navigation menu"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={onClickBackdrop}
      onClose={() => {
        if (open) close();
      }}
    >
      {open ? (
        <aside className="side side-mobile" aria-label="Side navigation">
          {children}
        </aside>
      ) : null}
    </dialog>
  );
}
