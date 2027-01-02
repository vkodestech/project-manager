import type { IconName } from './icons';

export interface ItemNav {
  readonly href: string;
  readonly label: string;
  readonly icon: IconName;
}

/** Main navigation (left rail & mobile drawer). */
export const MAIN_NAV: readonly ItemNav[] = [
  { href: '/projects', label: 'Projects', icon: 'project' },
  { href: '/board', label: 'Board', icon: 'board' },
  { href: '/members', label: 'Members', icon: 'users' },
  { href: '/divisions', label: 'Divisions', icon: 'division' },
  { href: '/workspace', label: 'Workspace settings', icon: 'settings' },
];

/** Bottom dock items (≤760px only): Menu opens the drawer, not a link. */
export const MAIN_DOCK: readonly ItemNav[] = [
  { href: '/projects', label: 'Projects', icon: 'project' },
  { href: '/board', label: 'Board', icon: 'board' },
  { href: '/members', label: 'Members', icon: 'users' },
];

/** Whether `href` matches the pathname (exact or segment prefix). */
export function matchesRoute(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Active item = longest matching prefix, so /projects/abc
 * highlights "Projects" and not another item. Returns null when none match.
 */
export function activeAt<T extends { readonly href: string }>(
  pathname: string,
  items: readonly T[],
): T | null {
  let best: T | null = null;
  for (const item of items) {
    if (!matchesRoute(pathname, item.href)) continue;
    if (!best || item.href.length > best.href.length) best = item;
  }
  return best;
}
