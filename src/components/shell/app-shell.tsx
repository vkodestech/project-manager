'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { postJson } from '@/lib/http-client';
import { Dialog } from './dialog';
import { cn, initials } from './format';
import { Icon } from './icons';
import { MAIN_DOCK, MAIN_NAV, activeAt } from './nav';
import { NotificationPanel } from './notification-panel';
import { ROLE_LABELS, type TeamSummary } from './team-picker';
import { AnnounceProvider, SideProvider, ThemeProvider, useAnnounce, useTheme, type Side, type Theme } from './providers';
import { SearchDialog, type SearchItem } from './search-dialog';
import { MobileNavDialog, SidebarContent, type SidebarUser } from './sidebar';
import { useDismiss } from './use-dismiss';

export interface ProjectSearchItem {
  readonly id: string;
  readonly name: string;
}

interface Props {
  readonly user: SidebarUser;
  readonly teams: readonly TeamSummary[];
  readonly activeTeamId: string | null;
  readonly projects: readonly ProjectSearchItem[];
  readonly initialTheme: Theme;
  readonly initialSide: Side;
  readonly children: ReactNode;
}

const SEARCH_PAGES: readonly SearchItem[] = [
  { id: 'page-projects', title: 'Projects', sub: 'Page · manage team projects', href: '/projects', group: 'Pages', icon: 'project' },
  { id: 'page-board', title: 'Board', sub: 'Page · 4-column task board', href: '/board', group: 'Pages', icon: 'board' },
  { id: 'page-members', title: 'Members', sub: 'Page · team members', href: '/members', group: 'Pages', icon: 'users' },
  { id: 'page-workspace', title: 'Workspace settings', sub: 'Page · manage workspace', href: '/workspace', group: 'Pages', icon: 'settings' },
  { id: 'page-profile', title: 'Profile', sub: 'Page · account settings', href: '/profile', group: 'Pages', icon: 'edit' },
];

function copyPathname(pathname: string): string {
  return pathname;
}

export function AppShell({ user, teams, activeTeamId, projects, initialTheme, initialSide, children }: Props) {
  return (
    <ThemeProvider initialTheme={initialTheme}>
      <SideProvider initialSide={initialSide}>
        <AnnounceProvider>
          <ShellInner
            user={user}
            teams={teams}
            activeTeamId={activeTeamId}
            projects={projects}
          >
            {children}
          </ShellInner>
        </AnnounceProvider>
      </SideProvider>
    </ThemeProvider>
  );
}

function ShellInner({ user, teams, activeTeamId, projects, children }: Omit<Props, 'initialTheme' | 'initialSide'>) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const announce = useAnnounce();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [leavePending, setLeavePending] = useState(false);

  const notificationRef = useRef<HTMLDivElement>(null);
  const notificationButtonRef = useRef<HTMLButtonElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLButtonElement>(null);
  const initialPath = useRef(pathname);

  useDismiss(notificationRef, notificationsOpen, () => setNotificationsOpen(false), notificationButtonRef);
  useDismiss(accountRef, accountOpen, () => setAccountOpen(false), accountButtonRef);

  const closeAll = useCallback(() => {
    setDrawerOpen(false);
    setNotificationsOpen(false);
    setAccountOpen(false);
  }, []);

  // After client-side navigation: close panels, focus main content, scroll to top.
  useEffect(() => {
    if (initialPath.current === pathname) return;
    initialPath.current = copyPathname(pathname);
    setDrawerOpen(false);
    setNotificationsOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
    const dialog = document.querySelector('dialog[open]');
    if (dialog) return;
    const content = document.getElementById('content');
    content?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  // Ctrl+K / '/' opens search (except while typing or when another dialog is open).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const ctrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
      const slash = event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!ctrlK && !slash) return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      setDrawerOpen(false);
      setSearchOpen(true);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function toggleThemeAndAnnounce() {
    const next = theme === 'light' ? 'dark' : 'light';
    toggleTheme();
    announce(`${next === 'dark' ? 'Dark' : 'Light'} mode active.`);
  }

  async function signOut() {
    if (leavePending) return;
    setLeavePending(true);
    setLeaveError(null);
    const result = await postJson<{ ok: boolean }>('/api/auth/logout', {});
    setLeavePending(false);
    if (!result.ok) {
      setLeaveError(result.error.message ?? 'Failed to sign out. Try again.');
      return;
    }
    setLeaveOpen(false);
    router.replace('/login?status=logout');
    router.refresh();
  }

  const activeTeam = teams.find((t) => t.teamId === activeTeamId) ?? teams[0] ?? null;
  const roleLabel = activeTeam ? ROLE_LABELS[activeTeam.role] : 'No team';
  const activeNav = activeAt(pathname, MAIN_NAV);

  const searchItem: SearchItem[] = [
    ...SEARCH_PAGES,
    ...projects.map((p) => ({
      id: `project-${p.id}`,
      title: p.name,
      sub: 'Project',
      href: `/projects/${p.id}`,
      group: 'Projects' as const,
      icon: 'project' as const,
    })),
  ];

  const sidebarContent = (mobile: boolean) => (
    <SidebarContent
      teams={teams}
      activeTeamId={activeTeamId}
      user={user}
      pathname={pathname}
      onHelp={() => {
        setDrawerOpen(false);
        setHelpOpen(true);
      }}
      onCloseMobile={mobile ? () => setDrawerOpen(false) : undefined}
    />
  );

  return (
    <div className="shell">
      <aside className="side side-desktop" id="side-nav" aria-label="Side navigation">
        {sidebarContent(false)}
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={mobileMenuRef}
              type="button"
              className="icon-button topbar-menu"
              aria-label="Open navigation menu"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav"
              onClick={() => {
                closeAll();
                setDrawerOpen(true);
              }}
            >
              <Icon name="menu" size={18} />
            </button>

            <Link href="/projects" className="topbar-logo">
              <span className="logo-mark" aria-hidden="true">
                PM
              </span>
              <span className="logo-text">
                <span className="logo-word">Project</span>
                <span className="logo-sub">Manager</span>
              </span>
              <span className="sr-only">— Go to Projects</span>
            </Link>

            <button
              type="button"
              className="search-trigger"
              aria-haspopup="dialog"
              onClick={() => {
                closeAll();
                setSearchOpen(true);
              }}
            >
              <Icon name="search" size={16} />
              <span className="search-text">Search projects or pages...</span>
              <span className="search-kbd" aria-hidden="true">
                <kbd className="kbd">Ctrl</kbd>
                <kbd className="kbd">K</kbd>
              </span>
            </button>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="icon-button search-mobile"
              aria-label="Search projects or pages"
              aria-haspopup="dialog"
              onClick={() => {
                closeAll();
                setSearchOpen(true);
              }}
            >
              <Icon name="search" size={18} />
            </button>

            <button
              type="button"
              role="switch"
              className="theme-switch"
              aria-checked={theme === 'dark'}
              aria-label={`Dark mode: ${theme === 'dark' ? 'Dark' : 'Light'}`}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleThemeAndAnnounce}
            >
              <span className="theme-switch-track" aria-hidden="true">
                <span className="theme-switch-knob">
                  <Icon name={theme === 'dark' ? 'moon' : 'sun'} size={12} />
                </span>
              </span>
              <span className="theme-switch-text" aria-hidden="true">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>

            <div className="popover-wrapper" ref={notificationRef}>
              <button
                ref={notificationButtonRef}
                type="button"
                className="icon-button"
                aria-label="Notifications"
                aria-haspopup="true"
                aria-expanded={notificationsOpen}
                aria-controls={notificationsOpen ? 'panel-notifications' : undefined}
                onClick={() => {
                  setAccountOpen(false);
                  setDrawerOpen(false);
                  setNotificationsOpen((v) => !v);
                }}
              >
                <Icon name="bell" size={18} />
              </button>
              {notificationsOpen ? <NotificationPanel onClose={() => setNotificationsOpen(false)} /> : null}
            </div>

            <div className="popover-wrapper" ref={accountRef}>
              <button
                ref={accountButtonRef}
                type="button"
                className="profile-trigger"
                aria-haspopup="true"
                aria-expanded={accountOpen}
                aria-controls={accountOpen ? 'account-menu' : undefined}
                onClick={() => {
                  setNotificationsOpen(false);
                  setDrawerOpen(false);
                  setAccountOpen((v) => !v);
                }}
              >
                <span className="sr-only">Account menu: </span>
                <span className="av av-sm" data-tone="0" aria-hidden="true">
                  {initials(user.name)}
                </span>
                <span className="profile-text">
                  <strong>{user.name}</strong>
                  <span>{roleLabel}</span>
                </span>
                <Icon name="chevronDown" size={15} />
              </button>

              {accountOpen ? (
                <div className="popover-panel menu-profile" id="account-menu">
                  <div className="profile-card">
                    <span className="av av-md" data-tone="0" aria-hidden="true">
                      {initials(user.name)}
                    </span>
                    <span className="profile-card-text">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </span>
                  </div>
                  <nav aria-label="Account menu">
                    <ul className="menu-list">
                      <li>
                        <Link href="/profile" className="menu-item" onClick={() => setAccountOpen(false)}>
                          <Icon name="edit" size={16} />
                          Profile settings
                        </Link>
                      </li>
                      <li>
                        <Link href="/projects" className="menu-item" onClick={() => setAccountOpen(false)}>
                          <Icon name="project" size={16} />
                          Projects
                        </Link>
                      </li>
                      <li>
                        <Link href="/members" className="menu-item" onClick={() => setAccountOpen(false)}>
                          <Icon name="users" size={16} />
                          Team members
                        </Link>
                      </li>
                      <li>
                        <Link href="/workspace" className="menu-item" onClick={() => setAccountOpen(false)}>
                          <Icon name="settings" size={16} />
                          Workspace settings
                        </Link>
                      </li>
                      <li>
                        <button
                          type="button"
                          className="menu-item"
                          onClick={() => {
                            setAccountOpen(false);
                            setHelpOpen(true);
                          }}
                        >
                          <Icon name="help" size={16} />
                          Help &amp; shortcuts
                        </button>
                      </li>
                      <li>
                        <button type="button" className="menu-item" onClick={toggleThemeAndAnnounce}>
                          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                          Switch to {theme === 'dark' ? 'light' : 'dark'} mode
                        </button>
                      </li>
                    </ul>
                  </nav>
                  <div className="menu-divider" />
                  <ul className="menu-list">
                    <li>
                      <button
                        type="button"
                        className="menu-item leave"
                        onClick={() => {
                          setAccountOpen(false);
                          setLeaveError(null);
                          setLeaveOpen(true);
                        }}
                      >
                        <Icon name="logout" size={16} />
                        Sign out
                      </button>
                    </li>
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main id="content" tabIndex={-1}>
          <div className="page-content">{children}</div>
        </main>
      </div>

      <MobileNavDialog open={drawerOpen} close={() => setDrawerOpen(false)}>
        {sidebarContent(true)}
      </MobileNavDialog>

      <nav className="dock" aria-label="Bottom navigation">
        {MAIN_DOCK.map((item) => {
          const selected = activeNav?.href === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn('dock-item', selected && 'active')}
              aria-current={selected ? 'page' : undefined}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={cn('dock-item', drawerOpen && 'active')}
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav"
          onClick={() => {
            closeAll();
            setDrawerOpen(true);
          }}
        >
          <Icon name="menu" size={20} />
          <span>Menu</span>
        </button>
      </nav>

      <SearchDialog open={searchOpen} close={() => setSearchOpen(false)} items={searchItem} />

      <Dialog
        open={helpOpen}
        close={() => setHelpOpen(false)}
        title="Help & shortcuts"
        description="Quick ways to explore Project Manager with the keyboard."
        size="sm"
        footer={
          <button type="button" className="button button-primary" onClick={() => setHelpOpen(false)}>
            Close
          </button>
        }
      >
        <dl className="help-list">
          <div>
            <dt>
              <kbd className="kbd">Ctrl</kbd> + <kbd className="kbd">K</kbd> or <kbd className="kbd">/</kbd>
            </dt>
            <dd>Open search for projects and pages.</dd>
          </div>
          <div>
            <dt>
              <kbd className="kbd">Esc</kbd>
            </dt>
            <dd>Close open dialogs, panels, or menus.</dd>
          </div>
          <div>
            <dt>Up / Down / Move to buttons</dt>
            <dd>
              On a task card in the Board, use these buttons to move tasks without drag-and-drop.
              Changes are saved and announced immediately.
            </dd>
          </div>
          <div>
            <dt>Focus after changing page</dt>
            <dd>Focus moves to the main content; press Tab to start from the navigation.</dd>
          </div>
        </dl>
      </Dialog>

      <Dialog
        open={leaveOpen}
        close={() => {
          if (!leavePending) setLeaveOpen(false);
        }}
        title="Sign out of your account?"
        description="Your session will end on this device. Project and task data remains saved."
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="button button-ghost"
              disabled={leavePending}
              onClick={() => setLeaveOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-danger"
              disabled={leavePending}
              onClick={() => void signOut()}
            >
              {leavePending ? 'Signing out...' : 'Sign out'}
            </button>
          </>
        }
      >
        {leaveError ? (
          <p className="form-alert error" role="alert">
            <Icon name="alert" size={16} />
            <span>{leaveError}</span>
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}
