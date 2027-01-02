'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';

export type Theme = 'light' | 'dark';
export type Side = 'expanded' | 'collapsed';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function writeCookie(name: string, value: string): void {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

type ThemeContext = { theme: Theme; toggleTheme: () => void };
const ThemeContext = createContext<ThemeContext | null>(null);

export function ThemeProvider({ initialTheme, children }: { initialTheme: Theme; children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    writeCookie('vk-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);
  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContext {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider.');
  return ctx;
}

type SideContext = { collapsed: boolean; setCollapsed: (collapsed: boolean) => void };
const SideContext = createContext<SideContext | null>(null);

export function SideProvider({ initialSide, children }: { initialSide: Side; children: ReactNode }) {
  const [collapsed, setCollapsedState] = useState(initialSide === 'collapsed');

  useEffect(() => {
    document.documentElement.dataset.side = collapsed ? 'collapsed' : 'expanded';
    writeCookie('vk-side', collapsed ? 'collapsed' : 'expanded');
  }, [collapsed]);

  const setCollapsed = useCallback((next: boolean) => setCollapsedState(next), []);
  const value = useMemo(() => ({ collapsed, setCollapsed }), [collapsed, setCollapsed]);
  return <SideContext.Provider value={value}>{children}</SideContext.Provider>;
}

export function useSide(): SideContext {
  const ctx = useContext(SideContext);
  if (!ctx) throw new Error('useSide must be used within a SideProvider.');
  return ctx;
}

type AnnounceContext = { announce: (message: string) => void };
const AnnounceContext = createContext<AnnounceContext | null>(null);

/** Accessible announcement (live region) for action results, e.g. after moving a card. */
export function AnnounceProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage('');
    // After the next tick, refill so screen readers announce the same message again.
    requestAnimationFrame(() => setMessage(next));
    timer.current = setTimeout(() => setMessage(''), 8000);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo(() => ({ announce }), [announce]);

  return (
    <AnnounceContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
        {message ? (
          <div className="toast">
            <span className="toast-icon" aria-hidden="true">
              <Icon name="checkCircle" size={16} />
            </span>
            <span className="toast-text">{message}</span>
          </div>
        ) : null}
      </div>
    </AnnounceContext.Provider>
  );
}

export function useAnnounce(): (message: string) => void {
  const ctx = useContext(AnnounceContext);
  if (!ctx) throw new Error('useAnnounce must be used within an AnnounceProvider.');
  return ctx.announce;
}
