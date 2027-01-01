'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Ikon } from './icons';

export type Tema = 'light' | 'dark';
export type Sisi = 'lebar' | 'ciut';

const SATU_TAHUN = 60 * 60 * 24 * 365;

function tulisCookie(nama: string, nilai: string): void {
  document.cookie = `${nama}=${nilai}; path=/; max-age=${SATU_TAHUN}; samesite=lax`;
}

type KonteksTema = { tema: Tema; gantiTema: () => void };
const KonteksTema = createContext<KonteksTema | null>(null);

export function ThemeProvider({ temaAwal, children }: { temaAwal: Tema; children: ReactNode }) {
  const [tema, aturTema] = useState<Tema>(temaAwal);

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    document.documentElement.style.colorScheme = tema;
    tulisCookie('vk-tema', tema);
  }, [tema]);

  const gantiTema = useCallback(() => aturTema((t) => (t === 'light' ? 'dark' : 'light')), []);
  const value = useMemo(() => ({ tema, gantiTema }), [tema, gantiTema]);
  return <KonteksTema.Provider value={value}>{children}</KonteksTema.Provider>;
}

export function useTema(): KonteksTema {
  const ctx = useContext(KonteksTema);
  if (!ctx) throw new Error('useTema harus dipakai di dalam ThemeProvider.');
  return ctx;
}

type KonteksSisi = { ciut: boolean; aturCiut: (ciut: boolean) => void };
const KonteksSisi = createContext<KonteksSisi | null>(null);

export function SideProvider({ sisiAwal, children }: { sisiAwal: Sisi; children: ReactNode }) {
  const [ciut, aturCiutState] = useState(sisiAwal === 'ciut');

  useEffect(() => {
    document.documentElement.dataset.side = ciut ? 'ciut' : 'lebar';
    tulisCookie('vk-side', ciut ? 'ciut' : 'lebar');
  }, [ciut]);

  const aturCiut = useCallback((next: boolean) => aturCiutState(next), []);
  const value = useMemo(() => ({ ciut, aturCiut }), [ciut, aturCiut]);
  return <KonteksSisi.Provider value={value}>{children}</KonteksSisi.Provider>;
}

export function useSisi(): KonteksSisi {
  const ctx = useContext(KonteksSisi);
  if (!ctx) throw new Error('useSisi harus dipakai di dalam SideProvider.');
  return ctx;
}

type KonteksUmum = { announce: (pesan: string) => void };
const KonteksUmum = createContext<KonteksUmum | null>(null);

/** Pengumuman aksesibel (live region) untuk hasil aksi, mis. setelah memindah kartu. */
export function AnnounceProvider({ children }: { children: ReactNode }) {
  const [pesan, aturPesan] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    aturPesan('');
    // Setelah tick berikutnya, isi ulang agar pembaca layar mengumumkan pesan yang sama lagi.
    requestAnimationFrame(() => aturPesan(next));
    timer.current = setTimeout(() => aturPesan(''), 8000);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo(() => ({ announce }), [announce]);

  return (
    <KonteksUmum.Provider value={value}>
      {children}
      <div className="toast-daerah" role="status" aria-live="polite" aria-atomic="true">
        {pesan ? (
          <div className="toast">
            <span className="toast-ikon" aria-hidden="true">
              <Ikon nama="checkCircle" ukuran={16} />
            </span>
            <span className="toast-teks">{pesan}</span>
          </div>
        ) : null}
      </div>
    </KonteksUmum.Provider>
  );
}

export function useAnnounce(): (pesan: string) => void {
  const ctx = useContext(KonteksUmum);
  if (!ctx) throw new Error('useAnnounce harus dipakai di dalam AnnounceProvider.');
  return ctx.announce;
}
