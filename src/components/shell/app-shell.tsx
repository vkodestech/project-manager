'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { postJson } from '@/lib/http-client';
import { Dialog } from './dialog';
import { kelas, initials } from './format';
import { Ikon } from './icons';
import { DOCK_UTAMA, NAV_UTAMA, aktifDi } from './nav';
import { PanelNotif } from './notification-panel';
import { PERAN_LABEL, type TimRingkas } from './pemilih-tim';
import { AnnounceProvider, SideProvider, ThemeProvider, useAnnounce, useTema, type Sisi, type Tema } from './providers';
import { SearchDialog, type ItemCari } from './search-dialog';
import { DialogNavPonsel, IsiSamping, type SidebarUser } from './sidebar';
import { useDismiss } from './use-dismiss';

export interface ProyekCari {
  readonly id: string;
  readonly name: string;
}

interface Props {
  readonly user: SidebarUser;
  readonly teams: readonly TimRingkas[];
  readonly activeTeamId: string | null;
  readonly projects: readonly ProyekCari[];
  readonly temaAwal: Tema;
  readonly sisiAwal: Sisi;
  readonly children: ReactNode;
}

const HALAMAN_CARI: readonly ItemCari[] = [
  { id: 'hal-proyek', judul: 'Proyek', sub: 'Halaman · kelola proyek tim', href: '/proyek', grup: 'Halaman', ikon: 'proyek' },
  { id: 'hal-board', judul: 'Board', sub: 'Halaman · papan tugas 4 kolom', href: '/board', grup: 'Halaman', ikon: 'papan' },
  { id: 'hal-anggota', judul: 'Anggota', sub: 'Halaman · anggota tim', href: '/anggota', grup: 'Halaman', ikon: 'users' },
];

function salinPathname(pathname: string): string {
  return pathname;
}

export function AppShell({ user, teams, activeTeamId, projects, temaAwal, sisiAwal, children }: Props) {
  return (
    <ThemeProvider temaAwal={temaAwal}>
      <SideProvider sisiAwal={sisiAwal}>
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

function ShellInner({ user, teams, activeTeamId, projects, children }: Omit<Props, 'temaAwal' | 'sisiAwal'>) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { tema, gantiTema } = useTema();
  const announce = useAnnounce();
  const [drawerBuka, aturDrawer] = useState(false);
  const [cariBuka, aturCari] = useState(false);
  const [notifBuka, aturNotif] = useState(false);
  const [akunBuka, aturAkun] = useState(false);
  const [bantuanBuka, aturBantuan] = useState(false);
  const [keluarBuka, aturKeluar] = useState(false);
  const [keluarGalat, aturKeluarGalat] = useState<string | null>(null);
  const [keluarPending, aturKeluarPending] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const notifBtnRef = useRef<HTMLButtonElement>(null);
  const akunRef = useRef<HTMLDivElement>(null);
  const akunBtnRef = useRef<HTMLButtonElement>(null);
  const menuPonselRef = useRef<HTMLButtonElement>(null);
  const pathAwal = useRef(pathname);

  useDismiss(notifRef, notifBuka, () => aturNotif(false), notifBtnRef);
  useDismiss(akunRef, akunBuka, () => aturAkun(false), akunBtnRef);

  const tutupSemua = useCallback(() => {
    aturDrawer(false);
    aturNotif(false);
    aturAkun(false);
  }, []);

  // Setelah navigasi sisi klien: tutup panel, fokus ke konten utama, gulir ke atas.
  useEffect(() => {
    if (pathAwal.current === pathname) return;
    pathAwal.current = salinPathname(pathname);
    aturDrawer(false);
    aturNotif(false);
    aturAkun(false);
    aturCari(false);
    const dialog = document.querySelector('dialog[open]');
    if (dialog) return;
    const konten = document.getElementById('konten');
    konten?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  // Ctrl+K / '/' membuka pencarian (kecuali sedang mengetik atau dialog lain terbuka).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const sedangMengetik =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const ctrlK = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';
      const slash = event.key === '/' && !sedangMengetik && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!ctrlK && !slash) return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      aturDrawer(false);
      aturCari(true);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function gantiTemaDanUmumkan() {
    const berikut = tema === 'light' ? 'gelap' : 'terang';
    gantiTema();
    announce(`Mode ${berikut} aktif.`);
  }

  async function keluarkan() {
    if (keluarPending) return;
    aturKeluarPending(true);
    aturKeluarGalat(null);
    const hasil = await postJson<{ ok: boolean }>('/api/auth/logout', {});
    aturKeluarPending(false);
    if (!hasil.ok) {
      aturKeluarGalat(hasil.error.message ?? 'Gagal keluar. Coba lagi.');
      return;
    }
    aturKeluar(false);
    router.replace('/masuk?status=logout');
    router.refresh();
  }

  const timAktif = teams.find((t) => t.teamId === activeTeamId) ?? teams[0] ?? null;
  const roleLabel = timAktif ? PERAN_LABEL[timAktif.role] : 'Tanpa tim';
  const navAktif = aktifDi(pathname, NAV_UTAMA);

  const itemCari: ItemCari[] = [
    ...HALAMAN_CARI,
    ...projects.map((p) => ({
      id: `proyek-${p.id}`,
      judul: p.name,
      sub: 'Proyek',
      href: `/proyek/${p.id}`,
      grup: 'Proyek' as const,
      ikon: 'proyek' as const,
    })),
  ];

  const isiSamping = (ponsel: boolean) => (
    <IsiSamping
      teams={teams}
      activeTeamId={activeTeamId}
      user={user}
      pathname={pathname}
      onBantuan={() => {
        aturDrawer(false);
        aturBantuan(true);
      }}
      onTutupPonsel={ponsel ? () => aturDrawer(false) : undefined}
    />
  );

  return (
    <div className="shell">
      <aside className="side side-desktop" id="nav-samping" aria-label="Navigasi samping">
        {isiSamping(false)}
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-kiri">
            <button
              ref={menuPonselRef}
              type="button"
              className="ikon-btn topbar-menu"
              aria-label="Buka menu navigasi"
              aria-haspopup="dialog"
              aria-expanded={drawerBuka}
              aria-controls="nav-ponsel"
              onClick={() => {
                tutupSemua();
                aturDrawer(true);
              }}
            >
              <Ikon nama="menu" ukuran={18} />
            </button>

            <Link href="/proyek" className="topbar-logo">
              <span className="logo-tanda" aria-hidden="true">
                PM
              </span>
              <span className="logo-teks">
                <span className="logo-kata">Project</span>
                <span className="logo-sub">Manager</span>
              </span>
              <span className="sr-only">— ke Proyek</span>
            </Link>

            <button
              type="button"
              className="cari-pemicu"
              aria-haspopup="dialog"
              onClick={() => {
                tutupSemua();
                aturCari(true);
              }}
            >
              <Ikon nama="search" ukuran={16} />
              <span className="cari-teks">Cari proyek atau halaman…</span>
              <span className="cari-kbd" aria-hidden="true">
                <kbd className="kbd">Ctrl</kbd>
                <kbd className="kbd">K</kbd>
              </span>
            </button>
          </div>

          <div className="topbar-kanan">
            <button
              type="button"
              className="ikon-btn cari-ponsel"
              aria-label="Cari proyek atau halaman"
              aria-haspopup="dialog"
              onClick={() => {
                tutupSemua();
                aturCari(true);
              }}
            >
              <Ikon nama="search" ukuran={18} />
            </button>

            <button
              type="button"
              role="switch"
              className="tema-switch"
              aria-checked={tema === 'dark'}
              aria-label={`Mode gelap: ${tema === 'dark' ? 'Gelap' : 'Terang'}`}
              title={tema === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              onClick={gantiTemaDanUmumkan}
            >
              <span className="tema-switch-track" aria-hidden="true">
                <span className="tema-switch-knob">
                  <Ikon nama={tema === 'dark' ? 'moon' : 'sun'} ukuran={12} />
                </span>
              </span>
              <span className="tema-switch-teks" aria-hidden="true">
                {tema === 'dark' ? 'Gelap' : 'Terang'}
              </span>
            </button>

            <div className="pop-bungkus" ref={notifRef}>
              <button
                ref={notifBtnRef}
                type="button"
                className="ikon-btn"
                aria-label="Pemberitahuan"
                aria-haspopup="true"
                aria-expanded={notifBuka}
                aria-controls={notifBuka ? 'panel-notif' : undefined}
                onClick={() => {
                  aturAkun(false);
                  aturDrawer(false);
                  aturNotif((v) => !v);
                }}
              >
                <Ikon nama="bell" ukuran={18} />
              </button>
              {notifBuka ? <PanelNotif onTutup={() => aturNotif(false)} /> : null}
            </div>

            <div className="pop-bungkus" ref={akunRef}>
              <button
                ref={akunBtnRef}
                type="button"
                className="profil-pemicu"
                aria-haspopup="true"
                aria-expanded={akunBuka}
                aria-controls={akunBuka ? 'menu-akun' : undefined}
                onClick={() => {
                  aturNotif(false);
                  aturDrawer(false);
                  aturAkun((v) => !v);
                }}
              >
                <span className="sr-only">Menu akun: </span>
                <span className="av av-sm" data-tone="0" aria-hidden="true">
                  {initials(user.name)}
                </span>
                <span className="profil-teks">
                  <strong>{user.name}</strong>
                  <span>{roleLabel}</span>
                </span>
                <Ikon nama="chevronDown" ukuran={15} />
              </button>

              {akunBuka ? (
                <div className="pop-panel menu-profil" id="menu-akun">
                  <div className="profil-kartu">
                    <span className="av av-md" data-tone="0" aria-hidden="true">
                      {initials(user.name)}
                    </span>
                    <span className="profil-kartu-teks">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </span>
                  </div>
                  <nav aria-label="Menu akun">
                    <ul className="menu-daftar">
                      <li>
                        <Link href="/proyek" className="menu-item" onClick={() => aturAkun(false)}>
                          <Ikon nama="proyek" ukuran={16} />
                          Proyek
                        </Link>
                      </li>
                      <li>
                        <Link href="/anggota" className="menu-item" onClick={() => aturAkun(false)}>
                          <Ikon nama="users" ukuran={16} />
                          Anggota tim
                        </Link>
                      </li>
                      <li>
                        <button
                          type="button"
                          className="menu-item"
                          onClick={() => {
                            aturAkun(false);
                            aturBantuan(true);
                          }}
                        >
                          <Ikon nama="help" ukuran={16} />
                          Bantuan &amp; pintasan
                        </button>
                      </li>
                      <li>
                        <button type="button" className="menu-item" onClick={gantiTemaDanUmumkan}>
                          <Ikon nama={tema === 'dark' ? 'sun' : 'moon'} ukuran={16} />
                          Ganti ke mode {tema === 'dark' ? 'terang' : 'gelap'}
                        </button>
                      </li>
                    </ul>
                  </nav>
                  <div className="menu-pisah" />
                  <ul className="menu-daftar">
                    <li>
                      <button
                        type="button"
                        className="menu-item keluar"
                        onClick={() => {
                          aturAkun(false);
                          aturKeluarGalat(null);
                          aturKeluar(true);
                        }}
                      >
                        <Ikon nama="logout" ukuran={16} />
                        Keluar
                      </button>
                    </li>
                  </ul>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main id="konten" tabIndex={-1}>
          <div className="halaman">{children}</div>
        </main>
      </div>

      <DialogNavPonsel buka={drawerBuka} tutup={() => aturDrawer(false)}>
        {isiSamping(true)}
      </DialogNavPonsel>

      <nav className="dock" aria-label="Navigasi bawah">
        {DOCK_UTAMA.map((item) => {
          const terpilih = navAktif?.href === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={kelas('dock-item', terpilih && 'aktif')}
              aria-current={terpilih ? 'page' : undefined}
            >
              <Ikon nama={item.ikon} ukuran={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={kelas('dock-item', drawerBuka && 'aktif')}
          aria-haspopup="dialog"
          aria-expanded={drawerBuka}
          aria-controls="nav-ponsel"
          onClick={() => {
            tutupSemua();
            aturDrawer(true);
          }}
        >
          <Ikon nama="menu" ukuran={20} />
          <span>Menu</span>
        </button>
      </nav>

      <SearchDialog buka={cariBuka} tutup={() => aturCari(false)} items={itemCari} />

      <Dialog
        buka={bantuanBuka}
        tutup={() => aturBantuan(false)}
        judul="Bantuan & pintasan"
        deskripsi="Cara cepat menjelajah Project Manager dengan papan ketik."
        ukuran="sm"
        kaki={
          <button type="button" className="tombol tombol-utama" onClick={() => aturBantuan(false)}>
            Tutup
          </button>
        }
      >
        <dl className="bantuan-daftar">
          <div>
            <dt>
              <kbd className="kbd">Ctrl</kbd> + <kbd className="kbd">K</kbd> atau <kbd className="kbd">/</kbd>
            </dt>
            <dd>Membuka pencarian proyek dan halaman.</dd>
          </div>
          <div>
            <dt>
              <kbd className="kbd">Esc</kbd>
            </dt>
            <dd>Menutup dialog, panel, atau menu yang sedang terbuka.</dd>
          </div>
          <div>
            <dt>Tombol Naik / Turun / Pindahkan ke</dt>
            <dd>
              Di kartu tugas Board, gunakan tombol ini untuk memindahkan tugas tanpa seret-lepas.
              Perubahan langsung tersimpan dan diumumkan.
            </dd>
          </div>
          <div>
            <dt>Fokus setelah berpindah halaman</dt>
            <dd>Fokus dipindahkan ke konten utama; tekan Tab untuk mulai dari navigasi.</dd>
          </div>
        </dl>
      </Dialog>

      <Dialog
        buka={keluarBuka}
        tutup={() => {
          if (!keluarPending) aturKeluar(false);
        }}
        judul="Keluar dari akun?"
        deskripsi="Sesi Anda akan diakhiri di perangkat ini. Data proyek dan tugas tetap tersimpan."
        ukuran="sm"
        kaki={
          <>
            <button
              type="button"
              className="tombol tombol-ghost"
              disabled={keluarPending}
              onClick={() => aturKeluar(false)}
            >
              Batal
            </button>
            <button
              type="button"
              className="tombol tombol-bahaya"
              disabled={keluarPending}
              onClick={() => void keluarkan()}
            >
              {keluarPending ? 'Keluar…' : 'Keluar'}
            </button>
          </>
        }
      >
        {keluarGalat ? (
          <p className="form-alert galat" role="alert">
            <Ikon nama="alert" ukuran={16} />
            <span>{keluarGalat}</span>
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}
