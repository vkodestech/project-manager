'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/dialog';
import { Ikon, type NamaIkon } from '@/components/icons';
import { useGerak, useTema, useToast } from '@/components/providers';
import { Avatar, Badge, JudulBagian, Switch } from '@/components/ui';
import { kelas } from '@/lib/format';

type Tab = 'profil' | 'tampilan' | 'notifikasi' | 'tim';
type KunciNotif = 'persetujuan' | 'terlambat' | 'slip' | 'ringkasan';
type Peran = 'Pemilik' | 'Admin HR' | 'Manajer' | 'Peninjau';
type Anggota = { id: string; nama: string; email: string; peran: Peran; status: 'Aktif' | 'Diundang' };

const TAB: Array<{ kunci: Tab; label: string; ikon: NamaIkon }> = [
  { kunci: 'profil', label: 'Profil perusahaan', ikon: 'building' },
  { kunci: 'tampilan', label: 'Tampilan', ikon: 'palette' },
  { kunci: 'notifikasi', label: 'Notifikasi', ikon: 'bell' },
  { kunci: 'tim', label: 'Tim & akses', ikon: 'shield' },
];

const PROFIL_AWAL = {
  nama: 'Nusantara Group',
  industri: 'Teknologi & jasa',
  ukuran: '201–500 karyawan',
  situs: 'https://nusantara.co.id',
  zona: 'WIB (GMT+7) · Jakarta',
  alamat: 'Jl. Jenderal Sudirman No. 52, Jakarta Selatan 12190',
};

const ITEM_NOTIF: Array<{ kunci: KunciNotif; ikon: NamaIkon; judul: string; desk: string }> = [
  { kunci: 'persetujuan', ikon: 'inbox', judul: 'Pengajuan baru menunggu', desk: 'Kirim email saat cuti, izin, koreksi, atau lembur perlu disetujui.' },
  { kunci: 'terlambat', ikon: 'clock', judul: 'Anomali kehadiran', desk: 'Beri tahu saya jika ada karyawan terlambat lebih dari 15 menit atau belum absen.' },
  { kunci: 'slip', ikon: 'wallet', judul: 'Slip gaji siap', desk: 'Kirim notifikasi saat slip gaji bulanan selesai diproses.' },
  { kunci: 'ringkasan', ikon: 'fileText', judul: 'Ringkasan mingguan', desk: 'Rangkuman kehadiran dan pengajuan setiap Senin pagi.' },
];

const NOTIF_AWAL: Record<KunciNotif, boolean> = { persetujuan: true, terlambat: true, slip: true, ringkasan: false };

const TIM_AWAL: Anggota[] = [
  { id: 'pengguna-1', nama: 'Ratna Puspitasari', email: 'ratna.puspitasari@nusantara.co.id', peran: 'Pemilik', status: 'Aktif' },
  { id: 'pengguna-2', nama: 'Dimas Prayoga', email: 'dimas.prayoga@nusantara.co.id', peran: 'Admin HR', status: 'Aktif' },
  { id: 'pengguna-3', nama: 'Sinta Maharani', email: 'sinta.maharani@nusantara.co.id', peran: 'Manajer', status: 'Aktif' },
  { id: 'pengguna-4', nama: 'Bayu Prakoso', email: 'bayu.prakoso@nusantara.co.id', peran: 'Peninjau', status: 'Aktif' },
];

const TOKEN_WARNA = [
  { nama: 'Biru aksi', nilai: '#0A6CF0' },
  { nama: 'Biru langit', nilai: '#0F76FC' },
  { nama: 'Biru redup', nilai: '#0A4DAE' },
  { nama: 'Tinta', nilai: '#0C0D10' },
  { nama: 'Tinta pudar', nilai: '#5C6066' },
  { nama: 'Latar', nilai: '#EBECEE' },
];

export function HalamanPengaturan() {
  const { tampil } = useToast();
  const { tema, aturTema } = useTema();
  const { kurangiGerak, aturKurangiGerak } = useGerak();
  const [tab, setTab] = useState<Tab>('profil');

  // Profil perusahaan
  const [profil, setProfil] = useState(PROFIL_AWAL);
  const [galatProfil, setGalatProfil] = useState<{ nama?: string; situs?: string }>({});
  const [menyimpanProfil, setMenyimpanProfil] = useState(false);

  // Tampilan: preferensi gerak global berasal dari GerakProvider (cookie + class root)

  // Notifikasi
  const [prefs, setPrefs] = useState<Record<KunciNotif, boolean>>(NOTIF_AWAL);
  const [siapPrefs, setSiapPrefs] = useState(false);

  // Tim
  const [tim, setTim] = useState<Anggota[]>(TIM_AWAL);
  const [undangBuka, setUndangBuka] = useState(false);
  const [formUndang, setFormUndang] = useState<{ nama: string; email: string; peran: Peran }>({ nama: '', email: '', peran: 'Admin HR' });
  const [galatUndang, setGalatUndang] = useState<{ nama?: string; email?: string }>({});

  useEffect(() => {
    try {
      const simpan = JSON.parse(window.localStorage.getItem('vkblue:notif') ?? 'null') as Partial<Record<KunciNotif, boolean>> | null;
      if (simpan && typeof simpan === 'object') {
        setPrefs((p) => ({
          persetujuan: typeof simpan.persetujuan === 'boolean' ? simpan.persetujuan : p.persetujuan,
          terlambat: typeof simpan.terlambat === 'boolean' ? simpan.terlambat : p.terlambat,
          slip: typeof simpan.slip === 'boolean' ? simpan.slip : p.slip,
          ringkasan: typeof simpan.ringkasan === 'boolean' ? simpan.ringkasan : p.ringkasan,
        }));
      }
    } catch {
      /* preferensi rusak diabaikan, pakai bawaan */
    }
    setSiapPrefs(true);
  }, []);

  useEffect(() => {
    if (!siapPrefs) return;
    window.localStorage.setItem('vkblue:notif', JSON.stringify(prefs));
  }, [prefs, siapPrefs]);

  const pilihTema = (baru: 'light' | 'dark') => {
    if (baru === tema) return;
    aturTema(baru);
    tampil(`Tema ${baru === 'light' ? 'terang' : 'gelap'} diterapkan.`, 'info');
  };

  const simpanProfil = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (menyimpanProfil) return;
    const e: { nama?: string; situs?: string } = {};
    if (!profil.nama.trim()) e.nama = 'Nama perusahaan wajib diisi.';
    if (!/^https:\/\/[^\s.]+\.[^\s]+/.test(profil.situs.trim())) e.situs = 'Gunakan alamat lengkap yang diawali https://, contoh: https://nusantara.co.id.';
    setGalatProfil(e);
    if (e.nama) {
      window.setTimeout(() => document.getElementById('p-nama')?.focus(), 0);
      return;
    }
    if (e.situs) {
      window.setTimeout(() => document.getElementById('p-situs')?.focus(), 0);
      return;
    }
    setMenyimpanProfil(true);
    window.setTimeout(() => {
      setMenyimpanProfil(false);
      tampil('Profil perusahaan disimpan (demo).');
    }, 480);
  };

  const bukaUndang = () => {
    setFormUndang({ nama: '', email: '', peran: 'Admin HR' });
    setGalatUndang({});
    setUndangBuka(true);
    window.setTimeout(() => document.getElementById('u-nama')?.focus(), 90);
  };

  const kirimUndangan = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const e: { nama?: string; email?: string } = {};
    const nama = formUndang.nama.trim();
    const email = formUndang.email.trim().toLowerCase();
    if (nama.length < 3) e.nama = 'Nama lengkap minimal 3 karakter.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Masukkan alamat email yang valid.';
    else if (tim.some((m) => m.email.toLowerCase() === email)) e.email = 'Email ini sudah terdaftar di workspace.';
    setGalatUndang(e);
    if (e.nama) {
      window.setTimeout(() => document.getElementById('u-nama')?.focus(), 0);
      return;
    }
    if (e.email) {
      window.setTimeout(() => document.getElementById('u-email')?.focus(), 0);
      return;
    }
    setTim((t) => [...t, { id: `pengguna-${Date.now()}`, nama, email, peran: formUndang.peran, status: 'Diundang' }]);
    setUndangBuka(false);
    tampil(`Undangan dikirim ke ${email} sebagai ${formUndang.peran}.`);
  };

  return (
    <div className="page">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">Preferensi workspace</p>
          <h1>Pengaturan</h1>
          <p className="page-sub">Atur profil perusahaan, tampilan, notifikasi, dan akses tim untuk workspace demo.</p>
        </div>
      </div>

      <div className="pengaturan-nav" role="group" aria-label="Bagian pengaturan">
        {TAB.map((t) => (
          <button
            key={t.kunci}
            type="button"
            className={kelas('pengaturan-tab', tab === t.kunci && 'aktif')}
            aria-pressed={tab === t.kunci}
            onClick={() => setTab(t.kunci)}
          >
            <Ikon nama={t.ikon} ukuran={17} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'profil' && (
        <section className="pengaturan-grid" aria-label="Profil perusahaan">
          <article className="kartu kartu-pengaturan">
            <JudulBagian judul="Profil perusahaan" anak="Informasi ini tampil di kop laporan dan halaman publik workspace." />
            <form id="form-profil" className="form" onSubmit={simpanProfil} noValidate>
              <div className="logo-baris">
                <span className="logo-perusahaan" aria-hidden="true">NG</span>
                <div>
                  <strong>Logo perusahaan</strong>
                  <p>Template demo memakai inisial workspace. Ganti dengan logo sendiri saat mengadaptasi proyek.</p>
                </div>
              </div>

              <div className="form-grid-2">
                <div className={kelas('bidang', galatProfil.nama && 'galat')}>
                  <label htmlFor="p-nama">Nama perusahaan <span aria-hidden="true">*</span></label>
                  <input
                    id="p-nama"
                    className="isian"
                    value={profil.nama}
                    onChange={(e) => {
                      setProfil((p) => ({ ...p, nama: e.target.value }));
                      setGalatProfil((g) => ({ ...g, nama: undefined }));
                    }}
                    aria-invalid={!!galatProfil.nama}
                    aria-describedby={galatProfil.nama ? 'g-p-nama' : undefined}
                  />
                  {galatProfil.nama && <p className="galat-teks" id="g-p-nama"><Ikon nama="alert" ukuran={13} />{galatProfil.nama}</p>}
                </div>
                <div className="bidang">
                  <label htmlFor="p-industri">Industri</label>
                  <input id="p-industri" className="isian" value={profil.industri} onChange={(e) => setProfil((p) => ({ ...p, industri: e.target.value }))} />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="bidang">
                  <label htmlFor="p-ukuran">Ukuran perusahaan</label>
                  <div className="pilih-bungkus">
                    <select id="p-ukuran" className="isian" value={profil.ukuran} onChange={(e) => setProfil((p) => ({ ...p, ukuran: e.target.value }))}>
                      <option>1–50 karyawan</option>
                      <option>51–200 karyawan</option>
                      <option>201–500 karyawan</option>
                      <option>500+ karyawan</option>
                    </select>
                    <Ikon nama="chevronDown" ukuran={16} />
                  </div>
                </div>
                <div className={kelas('bidang', galatProfil.situs && 'galat')}>
                  <label htmlFor="p-situs">Situs web <span aria-hidden="true">*</span></label>
                  <input
                    id="p-situs"
                    className="isian"
                    type="url"
                    value={profil.situs}
                    onChange={(e) => {
                      setProfil((p) => ({ ...p, situs: e.target.value }));
                      setGalatProfil((g) => ({ ...g, situs: undefined }));
                    }}
                    aria-invalid={!!galatProfil.situs}
                    aria-describedby={galatProfil.situs ? 'g-p-situs' : undefined}
                    spellCheck={false}
                  />
                  {galatProfil.situs && <p className="galat-teks" id="g-p-situs"><Ikon nama="alert" ukuran={13} />{galatProfil.situs}</p>}
                </div>
              </div>

              <div className="bidang">
                <label htmlFor="p-zona">Zona waktu &amp; kantor pusat</label>
                <div className="pilih-bungkus">
                  <select id="p-zona" className="isian" value={profil.zona} onChange={(e) => setProfil((p) => ({ ...p, zona: e.target.value }))}>
                    <option>WIB (GMT+7) · Jakarta</option>
                    <option>WIB (GMT+7) · Bandung</option>
                    <option>WITA (GMT+8) · Makassar</option>
                    <option>WIT (GMT+9) · Jayapura</option>
                  </select>
                  <Ikon nama="chevronDown" ukuran={16} />
                </div>
              </div>

              <div className="bidang">
                <label htmlFor="p-alamat">Alamat</label>
                <textarea id="p-alamat" className="isian isian-area" rows={3} value={profil.alamat} onChange={(e) => setProfil((p) => ({ ...p, alamat: e.target.value }))} />
              </div>
            </form>
            <div className="kartu-kaki">
              <p className="bantuan-teks">Perubahan hanya tersimpan di sesi demo ini.</p>
              <button type="submit" form="form-profil" className="tombol tombol-utama" disabled={menyimpanProfil} aria-busy={menyimpanProfil}>
                {menyimpanProfil ? (
                  <><Ikon nama="refresh" ukuran={16} className="memutar" />Menyimpan…</>
                ) : (
                  <><Ikon nama="check" ukuran={16} />Simpan profil</>
                )}
              </button>
            </div>
          </article>

          <aside className="pengaturan-samping" aria-label="Informasi workspace">
            <article className="kartu kartu-info">
              <JudulBagian judul="Info workspace" />
              <dl className="info-daftar">
                <div><dt>ID workspace</dt><dd className="angka">VK-NSG-2481</dd></div>
                <div><dt>Paket</dt><dd><Badge varian="blue" ikon="sparkles">Demo</Badge></dd></div>
                <div><dt>Anggota</dt><dd>{tim.length} pengguna</dd></div>
                <div><dt>Dibuat</dt><dd>12 Jan 2024</dd></div>
              </dl>
            </article>
            <article className="kartu kartu-tips">
              <span className="tips-ikon" aria-hidden="true"><Ikon nama="sparkles" ukuran={18} /></span>
              <h3>Siap diadaptasi</h3>
              <p>Token warna, komponen, dan pola halaman di template ini bisa kamu salin ke proyek baru tanpa backend.</p>
            </article>
          </aside>
        </section>
      )}

      {tab === 'tampilan' && (
        <section className="pengaturan-grid" aria-label="Pengaturan tampilan">
          <div className="pengaturan-kolom">
            <article className="kartu kartu-pengaturan">
              <JudulBagian judul="Tema antarmuka" anak="Pilih tampilan terang atau gelap. Preferensi disimpan di cookie browser ini." />
              <div className="pilihan-tema-grup" role="group" aria-label="Tema antarmuka">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={kelas('pilihan-tema', tema === t && 'aktif')}
                    aria-pressed={tema === t}
                    onClick={() => pilihTema(t)}
                  >
                    <span className={kelas('pratinjau-tema', t === 'dark' ? 'pratinjau-gelap' : 'pratinjau-terang')} aria-hidden="true">
                      <i className="pt-side" />
                      <i className="pt-top" />
                      <i className="pt-kartu pt-k1" />
                      <i className="pt-kartu pt-k2" />
                      <i className="pt-kartu pt-k3" />
                      <i className="pt-grafik" />
                    </span>
                    <span className="pilihan-teks">
                      <span>
                        <strong>{t === 'light' ? 'Terang' : 'Gelap'}</strong>
                        <small>{t === 'light' ? 'Latar abu sejuk dengan kartu putih.' : 'Permukaan gelap dengan aksen biru langit.'}</small>
                      </span>
                      <span className="pilihan-cek" aria-hidden="true">{tema === t && <Ikon nama="check" ukuran={15} tebal={2.4} />}</span>
                    </span>
                  </button>
                ))}
              </div>
            </article>

            <article className="kartu kartu-pengaturan">
              <JudulBagian judul="Gerak & aksesibilitas" anak="Hormati kenyamanan mata dan pengguna yang sensitif terhadap animasi." />
              <div className="pref-daftar">
                <Switch
                  checked={kurangiGerak}
                  onChange={(v) => {
                    aturKurangiGerak(v);
                    tampil(v ? 'Animasi dikurangi.' : 'Animasi normal aktif.', 'info');
                  }}
                  label="Kurangi animasi"
                  deskripsi="Matikan transisi, animasi masuk, dan efek gerak di seluruh halaman."
                />
              </div>
            </article>
          </div>

          <aside className="pengaturan-samping" aria-label="Token warna">
            <article className="kartu kartu-pengaturan">
              <JudulBagian judul="Token warna" anak="Nilai mode terang. Di mode gelap, token dipetakan ulang otomatis." />
              <ul className="token-daftar">
                {TOKEN_WARNA.map((w) => (
                  <li key={w.nama}>
                    <span className="token-swatch" style={{ background: w.nilai }} aria-hidden="true" />
                    <span className="token-nama">{w.nama}</span>
                    <code>{w.nilai}</code>
                  </li>
                ))}
              </ul>
            </article>
          </aside>
        </section>
      )}

      {tab === 'notifikasi' && (
        <section className="pengaturan-grid" aria-label="Preferensi notifikasi">
          <article className="kartu kartu-pengaturan">
            <JudulBagian judul="Notifikasi email" anak="Pilih kejadian yang ingin kamu ketahui. Perubahan tersimpan otomatis di browser ini." />
            <div className="pref-daftar">
              {ITEM_NOTIF.map((n) => (
                <div className="pref-baris" key={n.kunci}>
                  <span className="pref-ikon" aria-hidden="true"><Ikon nama={n.ikon} ukuran={18} /></span>
                  <div className="pref-isi">
                    <Switch
                      checked={prefs[n.kunci]}
                      onChange={(v) => {
                        setPrefs((p) => ({ ...p, [n.kunci]: v }));
                        tampil(`${n.judul} ${v ? 'diaktifkan' : 'dinonaktifkan'}.`, 'info');
                      }}
                      label={n.judul}
                      deskripsi={n.desk}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="kartu-kaki">
              <p className="bantuan-teks">Notifikasi dalam aplikasi tetap tampil di lonceng atas.</p>
              <button type="button" className="tombol" onClick={() => { setPrefs(NOTIF_AWAL); tampil('Preferensi dikembalikan ke bawaan.', 'info'); }}>
                <Ikon nama="refresh" ukuran={15} />
                Kembalikan bawaan
              </button>
            </div>
          </article>
        </section>
      )}

      {tab === 'tim' && (
        <section aria-label="Tim dan akses">
          <article className="kartu kartu-tabel">
            <div className="tabel-atas">
              <JudulBagian judul="Anggota tim" anak={`${tim.length} pengguna dengan akses ke workspace demo`} />
              <button type="button" className="tombol tombol-utama" onClick={bukaUndang}>
                <Ikon nama="userPlus" ukuran={17} />
                Undang anggota
              </button>
            </div>
            <div className="tabel-gulir" tabIndex={0} role="region" aria-label="Tabel anggota tim">
              <table className="tabel tabel-tim">
                <thead>
                  <tr>
                    <th>Pengguna</th>
                    <th>Peran</th>
                    <th>Status</th>
                    <th>Akses</th>
                  </tr>
                </thead>
                <tbody>
                  {tim.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="sel-orang">
                          <Avatar nama={m.nama} id={m.id} ukuran="sm" />
                          <div>
                            <strong className="sel-nama">{m.nama}</strong>
                            <span className="sel-kecil">{m.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge varian={m.peran === 'Pemilik' ? 'blue' : 'neutral'} ikon={m.peran === 'Pemilik' ? 'shield' : 'briefcase'}>{m.peran}</Badge>
                      </td>
                      <td>
                        {m.status === 'Aktif' ? <Badge varian="ok" ikon="checkCircle">Aktif</Badge> : <Badge varian="warn" ikon="mail">Diundang</Badge>}
                      </td>
                      <td>
                        <span className="sel-kecil">
                          {m.peran === 'Pemilik'
                            ? 'Semua fitur, termasuk penggajian'
                            : m.peran === 'Admin HR'
                              ? 'Karyawan, kehadiran, penggajian'
                              : m.peran === 'Manajer'
                                ? 'Kehadiran & persetujuan tim'
                                : 'Lihat laporan dan data'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="gulir-petunjuk"><Ikon nama="arrowRight" ukuran={14} />Geser tabel ke samping untuk melihat semua kolom.</p>
          </article>
        </section>
      )}

      <Dialog
        buka={undangBuka}
        tutup={() => setUndangBuka(false)}
        judul="Undang anggota tim"
        deskripsi="Mereka akan menerima email undangan untuk bergabung ke workspace demo."
        labelAtas="Tim & akses"
        ukuran="md"
        kaki={
          <>
            <button type="button" className="tombol" onClick={() => setUndangBuka(false)}>Batal</button>
            <button type="submit" form="form-undang" className="tombol tombol-utama">
              <Ikon nama="send" ukuran={16} />
              Kirim undangan
            </button>
          </>
        }
      >
        <form id="form-undang" className="form" onSubmit={kirimUndangan} noValidate>
          <div className={kelas('bidang', galatUndang.nama && 'galat')}>
            <label htmlFor="u-nama">Nama lengkap <span aria-hidden="true">*</span></label>
            <input
              id="u-nama"
              className="isian"
              value={formUndang.nama}
              onChange={(e) => {
                setFormUndang((f) => ({ ...f, nama: e.target.value }));
                setGalatUndang((g) => ({ ...g, nama: undefined }));
              }}
              placeholder="Contoh: Andini Kusuma"
              autoComplete="off"
              aria-invalid={!!galatUndang.nama}
              aria-describedby={galatUndang.nama ? 'g-u-nama' : undefined}
            />
            {galatUndang.nama && <p className="galat-teks" id="g-u-nama"><Ikon nama="alert" ukuran={13} />{galatUndang.nama}</p>}
          </div>
          <div className={kelas('bidang', galatUndang.email && 'galat')}>
            <label htmlFor="u-email">Email <span aria-hidden="true">*</span></label>
            <input
              id="u-email"
              className="isian"
              type="email"
              value={formUndang.email}
              onChange={(e) => {
                setFormUndang((f) => ({ ...f, email: e.target.value }));
                setGalatUndang((g) => ({ ...g, email: undefined }));
              }}
              placeholder="nama@nusantara.co.id"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={!!galatUndang.email}
              aria-describedby={galatUndang.email ? 'g-u-email' : undefined}
            />
            {galatUndang.email && <p className="galat-teks" id="g-u-email"><Ikon nama="alert" ukuran={13} />{galatUndang.email}</p>}
          </div>
          <div className="bidang">
            <label htmlFor="u-peran">Peran</label>
            <div className="pilih-bungkus">
              <select id="u-peran" className="isian" value={formUndang.peran} onChange={(e) => setFormUndang((f) => ({ ...f, peran: e.target.value as Peran }))}>
                <option value="Admin HR">Admin HR — kelola karyawan, kehadiran, penggajian</option>
                <option value="Manajer">Manajer — setujui pengajuan tim</option>
                <option value="Peninjau">Peninjau — lihat laporan dan data</option>
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
