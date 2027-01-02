'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CommandPalette } from './command-palette';
import { Dialog } from './dialog';
import { Ikon, type NamaIkon } from './icons';
import { useTema, useToast } from './providers';
import { DialogNavPonsel, IsiSamping } from './sidebar';
import { Avatar, Kbd, Logo } from './ui';
import { KontenBantuan, MenuProfil, PanelNotif } from './topbar-panels';
import { NOTIFIKASI, type Notifikasi } from '@/data/dashboard';
import { useDismiss } from '@/lib/use-dismiss';
import { kelas } from '@/lib/format';

const DOCK: Array<{ href: string; label: string; ikon: NamaIkon }> = [
  { href: '/', label: 'Ringkasan', ikon: 'grid' },
  { href: '/kehadiran', label: 'Kehadiran', ikon: 'calendar' },
  { href: '/karyawan', label: 'Karyawan', ikon: 'users' },
];

function aktifDi(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { tema, gantiTema } = useTema();
  const { tampil } = useToast();

  const [menuPonsel, setMenuPonsel] = useState(false);
  const [paletBuka, setPaletBuka] = useState(false);
  const [bantuanBuka, setBantuanBuka] = useState(false);
  const [notifBuka, setNotifBuka] = useState(false);
  const [profilBuka, setProfilBuka] = useState(false);
  const [notif, setNotif] = useState<Notifikasi[]>(NOTIFIKASI);
  const [memuatNotif, setMemuatNotif] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profilRef = useRef<HTMLDivElement>(null);
  const pernahBukaNotif = useRef(false);
  const timerNotif = useRef<number | undefined>(undefined);
  const renderPertama = useRef(true);

  const belumDibaca = notif.filter((n) => n.belumDibaca).length;

  const tutupNotif = useCallback(() => setNotifBuka(false), []);
  const tutupProfil = useCallback(() => setProfilBuka(false), []);
  useDismiss(notifRef, notifBuka, tutupNotif);
  useDismiss(profilRef, profilBuka, tutupProfil);

  useEffect(() => {
    setMenuPonsel(false);
    setNotifBuka(false);
    setProfilBuka(false);
  }, [pathname]);

  // Pindahkan fokus ke konten utama setelah navigasi klien (kecuali render pertama)
  // dan jangan merampas fokus saat dialog/palet sedang terbuka.
  useEffect(() => {
    if (renderPertama.current) {
      renderPertama.current = false;
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    const utama = document.getElementById('konten');
    if (!utama) return;
    utama.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => () => window.clearTimeout(timerNotif.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      const mengetik = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      const dialogLain = document.querySelector('dialog[open]:not(.palet-dlg)');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (dialogLain) return;
        e.preventDefault();
        setPaletBuka((v) => !v);
        return;
      }
      if (e.key === '/' && !mengetik && !dialogLain) {
        e.preventDefault();
        setPaletBuka(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleNotif = () => {
    if (!notifBuka) {
      setProfilBuka(false);
      if (!pernahBukaNotif.current) {
        setMemuatNotif(true);
        window.clearTimeout(timerNotif.current);
        timerNotif.current = window.setTimeout(() => {
          setMemuatNotif(false);
          pernahBukaNotif.current = true;
        }, 420);
      }
    }
    setNotifBuka((v) => !v);
  };

  const tandaiSemua = () => {
    setNotif((d) => d.map((n) => ({ ...n, belumDibaca: false })));
    tampil('Semua pemberitahuan ditandai sudah dibaca.');
  };

  const diLuarDock = !DOCK.some((d) => aktifDi(pathname, d.href));

  return (
    <div className="shell">
      <aside className="side side-desktop" id="nav-samping" aria-label="Navigasi samping">
        <IsiSamping onBantuan={() => setBantuanBuka(true)} bisaCiut />
      </aside>

      <main className="main" id="konten" tabIndex={-1}>
        <header className="topbar">
          <div className="topbar-kiri">
            <button
              type="button"
              className="ikon-btn topbar-menu"
              aria-label="Buka menu navigasi"
              aria-haspopup="dialog"
              onClick={() => setMenuPonsel(true)}
            >
              <Ikon nama="menu" ukuran={20} />
            </button>
            <span className="topbar-logo"><Logo /></span>
            <button
              type="button"
              className="cari-pemicu"
              aria-label="Buka pencarian cepat"
              aria-keyshortcuts="Control+K"
              onClick={() => setPaletBuka(true)}
            >
              <Ikon nama="search" ukuran={18} />
              <span className="cari-teks">Cari apa saja…</span>
              <span className="cari-kbd" aria-hidden="true"><Kbd>Ctrl</Kbd><Kbd>K</Kbd></span>
            </button>
            <button
              type="button"
              className="ikon-btn cari-ponsel"
              aria-label="Buka pencarian cepat"
              onClick={() => setPaletBuka(true)}
            >
              <Ikon nama="search" ukuran={19} />
            </button>
          </div>

          <div className="topbar-kanan">
            <span className="chip-periode" title="Periode data demo">
              <Ikon nama="calendar" ukuran={15} />
              Des 2026
            </span>
            <button
              type="button"
              className="ikon-btn"
              aria-label={`Ganti ke mode ${tema === 'light' ? 'gelap' : 'terang'}`}
              title={`Mode ${tema === 'light' ? 'terang' : 'gelap'} — klik untuk mengganti`}
              onClick={gantiTema}
            >
              <Ikon nama={tema === 'light' ? 'moon' : 'sun'} ukuran={19} />
            </button>

            <div className="pop-bungkus" ref={notifRef}>
              <button
                type="button"
                className="ikon-btn"
                aria-label={`Pemberitahuan, ${belumDibaca} belum dibaca`}
                aria-haspopup="true"
                aria-expanded={notifBuka}
                aria-controls={notifBuka ? 'panel-notif' : undefined}
                onClick={toggleNotif}
              >
                <Ikon nama="bell" ukuran={19} />
                {belumDibaca > 0 && <span className="notif-lencana" aria-hidden="true">{belumDibaca}</span>}
              </button>
              {notifBuka && (
                <PanelNotif
                  daftar={notif}
                  memuat={memuatNotif}
                  belumDibaca={belumDibaca}
                  onTandai={(id) => setNotif((d) => d.map((n) => (n.id === id ? { ...n, belumDibaca: false } : n)))}
                  onTandaiSemua={tandaiSemua}
                  onPilih={() => setNotifBuka(false)}
                />
              )}
            </div>

            <div className="pop-bungkus" ref={profilRef}>
              <button
                type="button"
                className="profil-pemicu"
                aria-label="Menu akun: Ratna Puspitasari"
                aria-haspopup="true"
                aria-expanded={profilBuka}
                onClick={() => {
                  setNotifBuka(false);
                  setProfilBuka((v) => !v);
                }}
              >
                <Avatar nama="Ratna Puspitasari" id="VK-001" ukuran="sm" />
                <span className="profil-teks">
                  <strong>Ratna</strong>
                  <span>Admin HR</span>
                </span>
                <Ikon nama="chevronDown" ukuran={15} />
              </button>
              {profilBuka && (
                <MenuProfil
                  tema={tema}
                  onTutup={tutupProfil}
                  onBantuan={() => setBantuanBuka(true)}
                  onGantiTema={() => {
                    gantiTema();
                    tampil(`Mode ${tema === 'light' ? 'gelap' : 'terang'} aktif.`, 'info');
                  }}
                  onKeluar={() => tampil('Mode demo: sesi tidak benar-benar berakhir.', 'info')}
                />
              )}
            </div>
          </div>
        </header>

        <div key={pathname} className="halaman">
          {children}
        </div>
      </main>

      <nav className="dock" aria-label="Navigasi cepat">
        {DOCK.map((item) => {
          const aktif = aktifDi(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={kelas('dock-item', aktif && 'aktif')}
              aria-current={aktif ? 'page' : undefined}
            >
              <Ikon nama={item.ikon} ukuran={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={kelas('dock-item', diLuarDock && 'aktif')}
          aria-haspopup="dialog"
          aria-label="Buka menu lainnya"
          onClick={() => setMenuPonsel(true)}
        >
          <Ikon nama="menu" ukuran={20} />
          <span>Menu</span>
        </button>
      </nav>

      <DialogNavPonsel
        buka={menuPonsel}
        tutup={() => setMenuPonsel(false)}
        onBantuan={() => {
          setMenuPonsel(false);
          setBantuanBuka(true);
        }}
      />

      <CommandPalette buka={paletBuka} tutup={() => setPaletBuka(false)} />

      <Dialog
        buka={bantuanBuka}
        tutup={() => setBantuanBuka(false)}
        judul="Pintasan & panduan"
        deskripsi="Semua yang kamu butuhkan untuk menjelajahi VKBlue Template."
        labelAtas="Bantuan"
        ukuran="md"
        kaki={
          <button type="button" className="tombol tombol-utama" onClick={() => setBantuanBuka(false)}>
            Mengerti
          </button>
        }
      >
        <KontenBantuan />
      </Dialog>
    </div>
  );
}
