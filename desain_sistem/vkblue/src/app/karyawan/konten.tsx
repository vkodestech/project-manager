'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Dialog } from '@/components/dialog';
import { Ikon } from '@/components/icons';
import { useToast } from '@/components/providers';
import { Avatar, Badge, BadgeKaryawan, Kosong, Paginasi } from '@/components/ui';
import {
  CABANG,
  DEPARTEMEN,
  KARYAWAN,
  STATUS_KARYAWAN,
  type Cabang,
  type Departemen,
  type Karyawan,
  type StatusKaryawan,
} from '@/data/employees';
import { angka, kelas, persen, rupiah, tanggal, unduhCsv } from '@/lib/format';
import { FormKaryawanDialog, type ModeForm } from './form-karyawan';

type Saringan<T extends string> = 'Semua' | T;
type Urutan = 'nama' | 'terbaru' | 'gaji';
const PER_HALAMAN = 8;

export function HalamanKaryawan() {
  const { tampil } = useToast();
  const router = useRouter();
  const sp = useSearchParams();
  const cariParam = sp.get('cari');
  const tambahParam = sp.get('tambah');

  const [daftar, setDaftar] = useState<Karyawan[]>(KARYAWAN);
  const [memuat, setMemuat] = useState(true);
  const [cari, setCari] = useState(cariParam ?? '');
  const [dept, setDept] = useState<Saringan<Departemen>>('Semua');
  const [cabang, setCabang] = useState<Saringan<Cabang>>('Semua');
  const [status, setStatus] = useState<Saringan<StatusKaryawan>>('Semua');
  const [urut, setUrut] = useState<Urutan>('nama');
  const [halaman, setHalaman] = useState(1);
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [tersorot, setTersorot] = useState<string | null>(null);

  const [formBuka, setFormBuka] = useState(false);
  const [mode, setMode] = useState<ModeForm>({ jenis: 'tambah' });
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setMemuat(false), 480);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (cariParam !== null) setCari(cariParam);
  }, [cariParam]);

  useEffect(() => {
    if (tambahParam !== '1') return;
    setMode({ jenis: 'tambah' });
    setDetailId(null);
    setFormBuka(true);
    router.replace('/karyawan', { scroll: false });
  }, [tambahParam, router]);

  useEffect(() => {
    setHalaman(1);
  }, [cari, dept, cabang, status, urut]);

  useEffect(() => {
    if (!tersorot) return;
    const t = window.setTimeout(() => setTersorot(null), 2800);
    return () => window.clearTimeout(t);
  }, [tersorot]);

  const hasil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const cocok = daftar.filter(
      (k) =>
        (dept === 'Semua' || k.departemen === dept) &&
        (cabang === 'Semua' || k.cabang === cabang) &&
        (status === 'Semua' || k.status === status) &&
        (!q || `${k.nama} ${k.email} ${k.posisi} ${k.id}`.toLowerCase().includes(q)),
    );
    return cocok.sort((a, b) => {
      if (urut === 'gaji') return b.gaji - a.gaji || a.nama.localeCompare(b.nama, 'id');
      if (urut === 'terbaru') return b.bergabung.localeCompare(a.bergabung) || a.nama.localeCompare(b.nama, 'id');
      return a.nama.localeCompare(b.nama, 'id');
    });
  }, [daftar, cari, dept, cabang, status, urut]);

  const totalHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman);
  const mulai = (halamanAman - 1) * PER_HALAMAN;
  const baris = hasil.slice(mulai, mulai + PER_HALAMAN);

  useEffect(() => {
    setPilih(new Set());
  }, [halamanAman, cari, dept, cabang, status, urut]);

  const detail = detailId ? daftar.find((k) => k.id === detailId) ?? null : null;
  const diubah = mode.jenis === 'ubah' ? daftar.find((k) => k.id === mode.id) ?? null : null;
  const terpilih = baris.filter((k) => pilih.has(k.id));
  const semuaTerpilih = baris.length > 0 && baris.every((k) => pilih.has(k.id));
  const sebagian = !semuaTerpilih && baris.some((k) => pilih.has(k.id));
  const adaSaringan = cari.trim() !== '' || dept !== 'Semua' || cabang !== 'Semua' || status !== 'Semua' || urut !== 'nama';

  const togglePilih = (id: string) => {
    setPilih((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSemua = () => {
    setPilih((prev) => {
      const next = new Set(prev);
      if (semuaTerpilih) baris.forEach((k) => next.delete(k.id));
      else baris.forEach((k) => next.add(k.id));
      return next;
    });
  };

  const resetSaringan = () => {
    setCari('');
    setDept('Semua');
    setCabang('Semua');
    setStatus('Semua');
    setUrut('nama');
  };

  const bukaTambah = () => {
    setMode({ jenis: 'tambah' });
    setDetailId(null);
    setFormBuka(true);
  };

  const bukaDetail = (k: Karyawan) => setDetailId(k.id);

  const bukaUbah = (k: Karyawan) => {
    setMode({ jenis: 'ubah', id: k.id });
    setDetailId(null);
    setFormBuka(true);
  };

  const simpanKaryawan = (data: Omit<Karyawan, 'id' | 'kehadiran'>) => {
    if (mode.jenis === 'tambah') {
      const nomor = Math.max(30, ...daftar.map((k) => Number(k.id.replace(/\D/g, '')) || 0)) + 1;
      const baru: Karyawan = { ...data, id: `VK-${String(nomor).padStart(3, '0')}`, kehadiran: 100 };
      setDaftar((d) => [baru, ...d]);
      setFormBuka(false);
      setCari('');
      setDept('Semua');
      setCabang('Semua');
      setStatus('Semua');
      setUrut('terbaru');
      setHalaman(1);
      setTersorot(baru.id);
      tampil(`${baru.nama} ditambahkan ke daftar karyawan.`);
    } else {
      const id = mode.id;
      setDaftar((d) => d.map((k) => (k.id === id ? { ...k, ...data } : k)));
      setFormBuka(false);
      tampil(`Data ${data.nama} berhasil diperbarui.`);
    }
  };

  const ekspor = () => {
    if (!hasil.length) {
      tampil('Tidak ada data yang cocok untuk diekspor.', 'info');
      return;
    }
    unduhCsv(
      'data-karyawan-vkblue.csv',
      ['ID', 'Nama', 'Email', 'Posisi', 'Departemen', 'Cabang', 'Jenis kerja', 'Status', 'Bergabung', 'Gaji pokok', 'Kehadiran (%)'],
      hasil.map((k) => [k.id, k.nama, k.email, k.posisi, k.departemen, k.cabang, k.jenis, k.status, k.bergabung, k.gaji, k.kehadiran]),
    );
    tampil(`${hasil.length} baris data karyawan diekspor.`);
  };

  const kirimPengingat = () => {
    const jumlah = terpilih.length;
    tampil(`${jumlah} pengingat terkirim ke karyawan terpilih (demo).`);
    setPilih(new Set());
  };

  const hadirBulan = detail ? Math.round((20 * detail.kehadiran) / 100) : 0;

  return (
    <div className="page">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">Direktori tim</p>
          <h1>Karyawan</h1>
          <p className="page-sub">Kelola data, peran, dan status karyawan. <span className="sembunyi-hp">Data contoh menampilkan 30 dari 248 karyawan aktif.</span></p>
        </div>
        <div className="page-aksi">
          <button type="button" className="tombol" onClick={ekspor}>
            <Ikon nama="download" ukuran={17} />
            <span>Ekspor CSV</span>
          </button>
          <button type="button" className="tombol tombol-utama" onClick={bukaTambah}>
            <Ikon nama="plus" ukuran={17} />
            <span>Tambah karyawan</span>
          </button>
        </div>
      </div>

      <article className="kartu kartu-tabel">
        <div className="tabel-alat">
          <label className="cari-kotak">
            <Ikon nama="search" ukuran={18} />
            <span className="sr-only">Cari karyawan</span>
            <input
              type="search"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama, email, atau posisi…"
              autoComplete="off"
            />
            {cari && (
              <button type="button" className="cari-bersih" aria-label="Bersihkan pencarian" onClick={() => setCari('')}>
                <Ikon nama="x" ukuran={15} />
              </button>
            )}
          </label>
          <div className="filter-grup" role="group" aria-label="Saring daftar karyawan">
            <div className="pilih-bungkus filter-pilih">
              <label className="sr-only" htmlFor="saring-dept">Departemen</label>
              <select id="saring-dept" className="isian" value={dept} onChange={(e) => setDept(e.target.value as Saringan<Departemen>)}>
                <option value="Semua">Semua departemen</option>
                {DEPARTEMEN.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
            <div className="pilih-bungkus filter-pilih">
              <label className="sr-only" htmlFor="saring-cabang">Cabang</label>
              <select id="saring-cabang" className="isian" value={cabang} onChange={(e) => setCabang(e.target.value as Saringan<Cabang>)}>
                <option value="Semua">Semua cabang</option>
                {CABANG.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
            <div className="pilih-bungkus filter-pilih">
              <label className="sr-only" htmlFor="saring-status">Status karyawan</label>
              <select id="saring-status" className="isian" value={status} onChange={(e) => setStatus(e.target.value as Saringan<StatusKaryawan>)}>
                <option value="Semua">Semua status</option>
                {STATUS_KARYAWAN.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
            <div className="pilih-bungkus filter-pilih">
              <label className="sr-only" htmlFor="saring-urut">Urutkan</label>
              <select id="saring-urut" className="isian" value={urut} onChange={(e) => setUrut(e.target.value as Urutan)}>
                <option value="nama">Urut: Nama A–Z</option>
                <option value="terbaru">Urut: Bergabung terbaru</option>
                <option value="gaji">Urut: Gaji tertinggi</option>
              </select>
              <Ikon nama="chevronDown" ukuran={16} />
            </div>
            {adaSaringan && (
              <button type="button" className="tombol tombol-kecil tombol-ghost" onClick={resetSaringan}>
                <Ikon nama="refresh" ukuran={14} />
                Reset
              </button>
            )}
          </div>
        </div>

        {terpilih.length > 0 && (
          <div className="pilih-bar" role="status">
            <span><strong>{terpilih.length}</strong> karyawan dipilih</span>
            <div className="pilih-bar-aksi">
              <button type="button" className="tombol tombol-kecil" onClick={kirimPengingat}>
                <Ikon nama="send" ukuran={14} />
                Kirim pengingat
              </button>
              <button type="button" className="tombol tombol-kecil tombol-ghost" onClick={() => setPilih(new Set())}>
                Batalkan
              </button>
            </div>
          </div>
        )}

        {memuat ? (
          <div className="tabel-kerangka" aria-busy="true" aria-label="Memuat data karyawan">
            {Array.from({ length: 7 }, (_, i) => (
              <div className="kerangka-baris" key={i}>
                <span className="sk sk-bulat" />
                <span className="sk sk-garis" style={{ width: `${30 - (i % 3) * 5}%` }} />
                <span className="sk sk-garis sk-pendek" />
                <span className="sk sk-garis sk-pendek" />
                <span className="sk sk-lencana" />
              </div>
            ))}
          </div>
        ) : hasil.length === 0 ? (
          <Kosong
            ikon="search"
            judul="Tidak ada karyawan yang cocok"
            isi="Coba ubah kata kunci atau hapus beberapa saringan untuk melihat hasil lainnya."
            aksi={
              <button type="button" className="tombol" onClick={resetSaringan}>
                <Ikon nama="refresh" ukuran={15} />
                Hapus semua saringan
              </button>
            }
          />
        ) : (
          <>
            <div className="tabel-gulir" tabIndex={0} role="region" aria-label="Tabel karyawan, geser ke samping bila perlu">
              <table className="tabel tabel-karyawan">
                <thead>
                  <tr>
                    <th className="kolom-pilih">
                      <input
                        type="checkbox"
                        checked={semuaTerpilih}
                        ref={(el) => {
                          if (el) el.indeterminate = sebagian;
                        }}
                        onChange={toggleSemua}
                        aria-label="Pilih semua karyawan di halaman ini"
                      />
                    </th>
                    <th>Karyawan</th>
                    <th>Posisi</th>
                    <th>Departemen</th>
                    <th>Cabang</th>
                    <th>Bergabung</th>
                    <th>Status</th>
                    <th><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((k) => {
                    const dipilih = pilih.has(k.id);
                    return (
                      <tr
                        key={k.id}
                        className={kelas('baris-klik', dipilih && 'baris-pilih', tersorot === k.id && 'baris-baru')}
                        onClick={() => bukaDetail(k)}
                      >
                        <td className="kolom-pilih">
                          <input
                            type="checkbox"
                            checked={dipilih}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => togglePilih(k.id)}
                            aria-label={`Pilih ${k.nama}`}
                          />
                        </td>
                        <td>
                          <div className="sel-orang">
                            <Avatar nama={k.nama} id={k.id} ukuran="md" />
                            <button
                              type="button"
                              className="nama-tombol"
                              onClick={(e) => {
                                e.stopPropagation();
                                bukaDetail(k);
                              }}
                            >
                              <strong>{k.nama}</strong>
                              <span>{k.email}</span>
                            </button>
                          </div>
                        </td>
                        <td>
                          <span className="sel-utama">{k.posisi}</span>
                          <span className="sel-kecil">{k.jenis}</span>
                        </td>
                        <td>{k.departemen}</td>
                        <td>{k.cabang}</td>
                        <td className="angka">{tanggal(k.bergabung)}</td>
                        <td><BadgeKaryawan status={k.status} /></td>
                        <td className="kolom-aksi">
                          <button
                            type="button"
                            className="ikon-btn kecil"
                            aria-label={`Lihat detail ${k.nama}`}
                            title="Lihat detail"
                            onClick={(e) => {
                              e.stopPropagation();
                              bukaDetail(k);
                            }}
                          >
                            <Ikon nama="more" ukuran={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="gulir-petunjuk"><Ikon nama="arrowRight" ukuran={14} />Geser tabel ke samping untuk melihat semua kolom.</p>
            <div className="tabel-kaki">
              <Paginasi
                halaman={halamanAman}
                totalHalaman={totalHalaman}
                onHalaman={setHalaman}
                info={`Menampilkan ${mulai + 1}–${Math.min(mulai + PER_HALAMAN, hasil.length)} dari ${hasil.length} karyawan`}
              />
            </div>
          </>
        )}
      </article>

      <FormKaryawanDialog
        buka={formBuka}
        tutup={() => setFormBuka(false)}
        mode={mode}
        awal={diubah}
        daftar={daftar}
        onSimpan={simpanKaryawan}
      />

      <Dialog
        buka={!!detail}
        tutup={() => setDetailId(null)}
        judul={detail?.nama ?? 'Detail karyawan'}
        labelAtas={detail ? `Profil karyawan · ${detail.id}` : 'Profil karyawan'}
        ukuran="md"
        varian="drawer"
        kaki={
          detail && (
            <>
              <button
                type="button"
                className="tombol"
                onClick={() => {
                  tampil(`Pesan contoh dikirim ke ${detail.nama}.`, 'info');
                  setDetailId(null);
                }}
              >
                <Ikon nama="send" ukuran={16} />
                Kirim pesan
              </button>
              <button type="button" className="tombol tombol-utama" onClick={() => bukaUbah(detail)}>
                <Ikon nama="edit" ukuran={16} />
                Ubah data
              </button>
            </>
          )
        }
      >
        {detail && (
          <>
            <div className="profil-ringkas">
              <Avatar nama={detail.nama} id={detail.id} ukuran="xl" />
              <div>
                <h3>{detail.nama}</h3>
                <p>{detail.posisi} · {detail.departemen}</p>
                <div className="profil-lencana">
                  <BadgeKaryawan status={detail.status} />
                  <Badge varian="neutral" ikon="briefcase">{detail.jenis}</Badge>
                </div>
              </div>
            </div>

            <dl className="detail-grid">
              <div><dt>Email</dt><dd><a className="tautan" href={`mailto:${detail.email}`}>{detail.email}</a></dd></div>
              <div><dt>Cabang</dt><dd>{detail.cabang}</dd></div>
              <div><dt>Bergabung</dt><dd>{tanggal(detail.bergabung, 'panjang')}</dd></div>
              <div><dt>Gaji pokok</dt><dd className="angka">{rupiah(detail.gaji)}</dd></div>
            </dl>

            <section className="kehadiran-kartu" aria-label="Ringkasan kehadiran bulan ini">
              <div className="kehadiran-atas">
                <span>Tingkat kehadiran</span>
                <strong>{persen(detail.kehadiran, 0)}</strong>
              </div>
              <div className="bar" aria-hidden="true"><i style={{ width: `${detail.kehadiran}%` }} /></div>
              <div className="kehadiran-statistik">
                <div><strong>{hadirBulan} hari</strong><span>Hadir</span></div>
                <div><strong>{20 - hadirBulan} hari</strong><span>Terlambat / izin</span></div>
                <div><strong>{angka(detail.gaji / 1_000_000, 1)} jt</strong><span>Gaji / bulan</span></div>
              </div>
            </section>

            <section aria-label="Aktivitas terbaru">
              <h4 className="sub-judul">Aktivitas terbaru</h4>
              <ul className="aktivitas-daftar">
                <li>
                  <span className="aktivitas-ikon"><Ikon nama="checkCircle" ukuran={16} /></span>
                  <div><strong>Absen masuk tercatat</strong><span>Hari ini · 07.52 di cabang {detail.cabang}</span></div>
                </li>
                <li>
                  <span className="aktivitas-ikon"><Ikon nama="fileText" ukuran={16} /></span>
                  <div><strong>Slip gaji Desember disiapkan</strong><span>Menunggu proses pembayaran</span></div>
                </li>
                <li>
                  <span className="aktivitas-ikon"><Ikon nama="users" ukuran={16} /></span>
                  <div><strong>Bergabung dengan tim {detail.departemen}</strong><span>{tanggal(detail.bergabung, 'panjang')}</span></div>
                </li>
              </ul>
            </section>
          </>
        )}
      </Dialog>
    </div>
  );
}
