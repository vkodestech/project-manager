'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Ikon } from './icons';

export type Tema = 'light' | 'dark';
export type Sisi = 'lebar' | 'ciut';

const SATU_TAHUN = 31536000;

function tulisCookie(nama: string, nilai: string) {
  document.cookie = `${nama}=${nilai}; path=/; max-age=${SATU_TAHUN}; samesite=lax`;
}

type KonteksTema = { tema: Tema; aturTema: (t: Tema) => void; gantiTema: () => void };
const KonteksTema = createContext<KonteksTema | null>(null);

export function ThemeProvider({ temaAwal, children }: { temaAwal: Tema; children: ReactNode }) {
  const [tema, aturTema] = useState<Tema>(temaAwal);

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    document.documentElement.style.colorScheme = tema;
    tulisCookie('vk-tema', tema);
  }, [tema]);

  const gantiTema = useCallback(() => aturTema((t) => (t === 'light' ? 'dark' : 'light')), []);

  return <KonteksTema.Provider value={{ tema, aturTema, gantiTema }}>{children}</KonteksTema.Provider>;
}

export function useTema() {
  const ctx = useContext(KonteksTema);
  if (!ctx) throw new Error('useTema harus dipakai di dalam ThemeProvider');
  return ctx;
}

type KonteksSisi = { ciut: boolean; aturCiut: (v: boolean) => void; toggleSisi: () => void };
const KonteksSisi = createContext<KonteksSisi | null>(null);

export function SideProvider({ sisiAwal, children }: { sisiAwal: Sisi; children: ReactNode }) {
  const [ciut, aturCiut] = useState<boolean>(sisiAwal === 'ciut');

  useEffect(() => {
    const nilai: Sisi = ciut ? 'ciut' : 'lebar';
    document.documentElement.dataset.side = nilai;
    tulisCookie('vk-side', nilai);
  }, [ciut]);

  const toggleSisi = useCallback(() => aturCiut((v) => !v), []);

  return <KonteksSisi.Provider value={{ ciut, aturCiut, toggleSisi }}>{children}</KonteksSisi.Provider>;
}

export function useSide() {
  const ctx = useContext(KonteksSisi);
  if (!ctx) throw new Error('useSide harus dipakai di dalam SideProvider');
  return ctx;
}

type KonteksGerak = { kurangiGerak: boolean; aturKurangiGerak: (v: boolean) => void; toggleKurangiGerak: () => void };
const KonteksGerak = createContext<KonteksGerak | null>(null);

export function GerakProvider({ kurangiGerakAwal, children }: { kurangiGerakAwal: boolean; children: ReactNode }) {
  const [kurangiGerak, aturKurangiGerakState] = useState<boolean>(kurangiGerakAwal);

  useEffect(() => {
    document.documentElement.dataset.gerak = kurangiGerak ? 'kurang' : 'normal';
    tulisCookie('vk-gerak', kurangiGerak ? 'kurang' : 'normal');
    try {
      window.localStorage.setItem('vkblue:kurangi-gerak', kurangiGerak ? '1' : '0');
    } catch {
      /* penyimpanan lokal tidak tersedia, cookie tetap berlaku */
    }
  }, [kurangiGerak]);

  const aturKurangiGerak = useCallback((v: boolean) => aturKurangiGerakState(v), []);
  const toggleKurangiGerak = useCallback(() => aturKurangiGerakState((v) => !v), []);

  return (
    <KonteksGerak.Provider value={{ kurangiGerak, aturKurangiGerak, toggleKurangiGerak }}>{children}</KonteksGerak.Provider>
  );
}

export function useGerak() {
  const ctx = useContext(KonteksGerak);
  if (!ctx) throw new Error('useGerak harus dipakai di dalam GerakProvider');
  return ctx;
}

type Toast = { id: number; pesan: string; nada: 'sukses' | 'info' };
type KonteksToast = { tampil: (pesan: string, nada?: Toast['nada']) => void };
const KonteksToast = createContext<KonteksToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<Toast[]>([]);
  const idBerikut = useRef(1);

  const tampil = useCallback((pesan: string, nada: Toast['nada'] = 'sukses') => {
    const id = idBerikut.current++;
    setDaftar((d) => [...d.slice(-2), { id, pesan, nada }]);
    window.setTimeout(() => setDaftar((d) => d.filter((t) => t.id !== id)), 4200);
  }, []);

  return (
    <KonteksToast.Provider value={{ tampil }}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
        {daftar.map((t) => (
          <div className="toast" key={t.id}>
            <span className={`toast-ikon${t.nada === 'info' ? ' info' : ''}`}>
              <Ikon nama={t.nada === 'info' ? 'info' : 'check'} ukuran={15} tebal={2.2} />
            </span>
            <span className="toast-teks">{t.pesan}</span>
            <button
              type="button"
              className="toast-tutup"
              aria-label="Tutup pemberitahuan"
              onClick={() => setDaftar((d) => d.filter((x) => x.id !== t.id))}
            >
              <Ikon nama="x" ukuran={15} />
            </button>
          </div>
        ))}
      </div>
    </KonteksToast.Provider>
  );
}

export function useToast() {
  const ctx = useContext(KonteksToast);
  if (!ctx) throw new Error('useToast harus dipakai di dalam ToastProvider');
  return ctx;
}

export function Providers({
  temaAwal,
  sisiAwal,
  kurangiGerakAwal,
  children,
}: {
  temaAwal: Tema;
  sisiAwal: Sisi;
  kurangiGerakAwal: boolean;
  children: ReactNode;
}) {
  return (
    <ThemeProvider temaAwal={temaAwal}>
      <SideProvider sisiAwal={sisiAwal}>
        <GerakProvider kurangiGerakAwal={kurangiGerakAwal}>
          <ToastProvider>{children}</ToastProvider>
        </GerakProvider>
      </SideProvider>
    </ThemeProvider>
  );
}
