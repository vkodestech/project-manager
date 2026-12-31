'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/dialog';
import { Ikon, type NamaIkon } from '@/components/icons';
import { useToast } from '@/components/providers';
import { Avatar, BadgeAbsen, JudulBagian, Kosong } from '@/components/ui';
import {
  BULAN_KALENDER,
  FILTER_ABSEN,
  HARI_KALENDER,
  LABEL_ABSEN,
  LOG_ABSEN,
  RINGKASAN_ABSEN,
  cocokFilter,
  hitungDurasi,
  menitDariJam,
  type KunciFilterAbsen,
  type LogAbsen,
  type StatusAbsen,
} from '@/data/attendance';
import { HARI_INI_LABEL, KARYAWAN, RINGKASAN_ORGANISASI, type Karyawan } from '@/data/employees';
import { angka, jamDesimal, kelas, persen, unduhCsv } from '@/lib/format';

type NadaStat = 'biru' | 'kuning' | 'netral' | 'merah';

const STAT_HARI_INI: Array<{ kunci: KunciFilterAbsen; label: string; nilai: number; ikon: NamaIkon; nada: NadaStat }> = [
  { kunci: 'hadir', label: 'Hadir', nilai: RINGKASAN_ABSEN.hadir, ikon: 'checkCircle', nada: 'biru' },
  { kunci: 'telat', label: 'Terlambat', nilai: RINGKASAN_ABSEN.telat, ikon: 'clock', nada: 'kuning' },
  { kunci: 'cuti-izin', label: 'Cuti & izin', nilai: RINGKASAN_ABSEN.cutiIzin, ikon: 'calendar', nada: 'netral' },
  { kunci: 'belum', label: 'Belum absen', nilai: RINGKASAN_ABSEN.belum, ikon: 'alert', nada: 'merah' },
];

const SEBARAN_SHIFT = [
  { nama: 'Shift pagi', jam: '07.00–15.00', jumlah: 142, warna: 'var(--c1)' },
  { nama: 'Shift siang', jam: '14.00–22.00', jumlah: 56, warna: 'var(--c2)' },
  { nama: 'Shift malam', jam: '22.00–07.00', jumlah: 21, warna: 'var(--c3)' },
  { nama: 'Libur / cuti', jam: 'Tidak terjadwal', jumlah: 18, warna: 'var(--c4)' },
];

function cariKaryawan(id: string): Karyawan | undefined {
  return KARYAWAN.find((k) => k.id === id);
}

function untukInput(jam: string) {
  return jam.replace('.', ':');
}

function untukTampil(jam: string) {
  return jam.replace(':', '.');
}

export function HalamanKehadiran() {
  const { tampil } = useToast();
  const [log, setLog] = useState<LogAbsen[]>(LOG_ABSEN);
  const [filter, setFilter] = useState<KunciFilterAbsen>('semua');
  const [cari, setCari] = useState('');
  const [tampilSemua, setTampilSemua] = useState(false);
  const [bulanIdx, setBulanIdx] = useState(1);
  const [koreksiId, setKoreksiId] = useState<string | null>(null);

  const [form, setForm] = useState<{ status: StatusAbsen; masuk: string; pulang: string; alasan: string }>({
    status: 'hadir',
    masuk: '',
    pulang: '',
    alasan: '',
  });
  const [galat, setGalat] = useState<{ waktu?: string; alasan?: string }>({});

  const bulan = BULAN_KALENDER[bulanIdx];
  const koreksi = koreksiId ? log.find((l) => l.id === koreksiId) ?? null : null;
  const karyawanKoreksi = koreksi ? cariKaryawan(koreksi.karyawanId) : undefined;
  const butuhWaktu = form.status === 'hadir' || form.status === 'telat';

  const jumlahPerFilter = useMemo(() => {
    const peta: Record<KunciFilterAbsen, number> = { semua: log.length, hadir: 0, telat: 0, 'cuti-izin': 0, belum: 0 };
    log.forEach((l) => {
      if (l.status === 'hadir') peta.hadir += 1;
      else if (l.status === 'telat') peta.telat += 1;
      else if (l.status === 'cuti' || l.status === 'izin') peta['cuti-izin'] += 1;
      else peta.belum += 1;
    });
    return peta;
  }, [log]);

  const terfilter = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return log.filter((l) => {
      if (!cocokFilter(l.status, filter)) return false;
      if (!q) return true;
      const k = cariKaryawan(l.karyawanId);
      return !!k && `${k.nama} ${k.id} ${k.cabang} ${k.posisi}`.toLowerCase().includes(q);
    });
  }, [log, filter, cari]);

  const tampilLog = tampilSemua ? terfilter : terfilter.slice(0, 8);

  const liburBulan = Object.entries(bulan.libur);
  const labelKalender = `Kalender ${bulan.label}. Hari ini Senin, 21 Desember 2026.${liburBulan.length ? ` Hari libur: ${liburBulan.map(([tgl, nama]) => `${tgl} ${bulan.label.split(' ')[0]}, ${nama}`).join('; ')}.` : ''}`;

  const bukaKoreksi = (l: LogAbsen) => {
    setForm({ status: l.status, masuk: untukInput(l.masuk), pulang: untukInput(l.pulang), alasan: '' });
    setGalat({});
    setKoreksiId(l.id);
  };

  const eksporRekap = () => {
    if (!terfilter.length) {
      tampil('Tidak ada log yang cocok untuk diekspor.', 'info');
      return;
    }
    unduhCsv(
      'rekap-kehadiran-21-des-2026.csv',
      ['ID', 'Nama', 'Cabang', 'Status', 'Masuk', 'Pulang', 'Durasi (menit)', 'Catatan'],
      terfilter.map((l) => {
        const k = cariKaryawan(l.karyawanId);
        return [l.id, k?.nama ?? '-', k?.cabang ?? '-', LABEL_ABSEN[l.status], l.masuk || '-', l.pulang || '-', l.durasiMenit ?? '-', l.catatan ?? ''];
      }),
    );
    tampil('Rekap kehadiran diunduh sebagai CSV.');
  };

  const resetFilter = () => {
    setFilter('semua');
    setCari('');
  };

  const simpanKoreksi = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!koreksi) return;
    const e: { waktu?: string; alasan?: string } = {};
    if (butuhWaktu && (!form.masuk || !form.pulang)) e.waktu = 'Jam masuk dan jam pulang wajib diisi untuk status hadir atau terlambat.';
    else if (butuhWaktu && hitungDurasi(form.masuk, form.pulang) === null) e.waktu = 'Jam pulang harus lebih lambat dari jam masuk.';
    if (form.alasan.trim().length < 5) e.alasan = 'Tulis alasan koreksi minimal 5 karakter.';
    setGalat(e);
    if (e.waktu) {
      window.setTimeout(() => document.getElementById('k-masuk')?.focus(), 0);
      return;
    }
    if (e.alasan) {
      window.setTimeout(() => document.getElementById('k-alasan')?.focus(), 0);
      return;
    }
    const masuk = butuhWaktu ? untukTampil(form.masuk) : '';
    const pulang = butuhWaktu ? untukTampil(form.pulang) : '';
    const telat = form.status === 'telat' ? Math.max(0, (menitDariJam(masuk) ?? 0) - 8 * 60) : undefined;
    setLog((d) =>
      d.map((l) =>
        l.id === koreksi.id
          ? {
              ...l,
              status: form.status,
              masuk,
              pulang,
              durasiMenit: butuhWaktu ? hitungDurasi(masuk, pulang) : null,
              telatMenit: telat && telat > 0 ? telat : undefined,
              catatan: form.alasan.trim(),
            }
          : l,
      ),
    );
    setKoreksiId(null);
    tampil(`Absensi ${karyawanKoreksi?.nama ?? 'karyawan'} berhasil dikoreksi.`);
  };

  return (
    <div className="page">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">Absensi &amp; jadwal</p>
          <h1>Kehadiran</h1>
          <p className="page-sub">Senin, 21 Desember 2026 — pantau absensi masuk dan pulang karyawan hari ini.</p>
        </div>
        <div className="page-aksi">
          <button type="button" className="tombol" onClick={eksporRekap}>
            <Ikon nama="download" ukuran={17} />
            <span>Ekspor rekap</span>
          </button>
        </div>
      </div>

      <section className="kartu ringkas-absen" aria-label="Ringkasan kehadiran hari ini">
        {STAT_HARI_INI.map((s) => (
          <div className="absen-stat" key={s.kunci}>
            <span className={`absen-stat-ikon nada-${s.nada}`} aria-hidden="true"><Ikon nama={s.ikon} ukuran={18} /></span>
            <div>
              <span className="absen-stat-label">{s.label}</span>
              <strong className="absen-stat-nilai">{s.nilai}</strong>
            </div>
          </div>
        ))}
        <div className="absen-progres">
          <div className="absen-progres-atas">
            <span>Kehadiran</span>
            <strong>{persen(RINGKASAN_ORGANISASI.kehadiranHariIni)}</strong>
          </div>
          <div className="bar" aria-hidden="true"><i style={{ width: `${RINGKASAN_ORGANISASI.kehadiranHariIni}%` }} /></div>
          <span className="sel-kecil">{angka(RINGKASAN_ORGANISASI.hadirHariIni)} dari {angka(RINGKASAN_ORGANISASI.terjadwalHariIni)} terjadwal</span>
        </div>
      </section>

      <section className="absen-grid" aria-label="Log kehadiran dan kalender">
        <article className="kartu kartu-log">
          <div className="log-kepala">
            <JudulBagian judul="Log kehadiran" anak={`${HARI_INI_LABEL} · data contoh`} />
            <label className="cari-kotak cari-log">
              <Ikon nama="search" ukuran={17} />
              <span className="sr-only">Cari log kehadiran</span>
              <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau cabang…" autoComplete="off" />
              {cari && (
                <button type="button" className="cari-bersih" aria-label="Bersihkan pencarian" onClick={() => setCari('')}>
                  <Ikon nama="x" ukuran={14} />
                </button>
              )}
            </label>
          </div>

          <div className="cip-baris" role="group" aria-label="Saring status kehadiran">
            {FILTER_ABSEN.map((f) => (
              <button
                key={f.kunci}
                type="button"
                className={kelas('cip', filter === f.kunci && 'aktif')}
                aria-pressed={filter === f.kunci}
                onClick={() => setFilter(f.kunci)}
              >
                {f.label}
                <b>{jumlahPerFilter[f.kunci]}</b>
              </button>
            ))}
          </div>

          {terfilter.length === 0 ? (
            <Kosong
              ikon="search"
              judul="Tidak ada log yang cocok"
              isi="Ubah kata kunci atau pilih saringan status lain."
              aksi={
                <button type="button" className="tombol" onClick={resetFilter}>
                  <Ikon nama="refresh" ukuran={15} />
                  Hapus saringan
                </button>
              }
            />
          ) : (
            <>
              <div className="tabel-gulir" tabIndex={0} role="region" aria-label="Tabel log kehadiran">
                <table className="tabel tabel-log">
                  <thead>
                    <tr>
                      <th>Karyawan</th>
                      <th>Cabang</th>
                      <th>Masuk</th>
                      <th>Pulang</th>
                      <th>Durasi kerja</th>
                      <th>Status</th>
                      <th><span className="sr-only">Aksi</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tampilLog.map((l) => {
                      const k = cariKaryawan(l.karyawanId);
                      if (!k) return null;
                      return (
                        <tr key={l.id}>
                          <td>
                            <div className="sel-orang">
                              <Avatar nama={k.nama} id={k.id} ukuran="sm" />
                              <div>
                                <strong className="sel-nama">{k.nama}</strong>
                                <span className="sel-kecil">{k.posisi}</span>
                              </div>
                            </div>
                          </td>
                          <td>{k.cabang}</td>
                          <td className="angka">{l.masuk || '—'}</td>
                          <td className="angka">{l.pulang || '—'}</td>
                          <td className="angka">{l.durasiMenit ? jamDesimal(l.durasiMenit) : '—'}</td>
                          <td>
                            <BadgeAbsen status={l.status} tambahan={l.status === 'telat' && l.telatMenit ? `${l.telatMenit} mnt` : undefined} />
                            {l.catatan && <span className="sel-kecil sel-catatan">{l.catatan}</span>}
                          </td>
                          <td className="kolom-aksi">
                            <button
                              type="button"
                              className="tombol tombol-kecil tombol-ghost"
                              aria-label={`Koreksi absen ${k.nama}`}
                              onClick={() => bukaKoreksi(l)}
                            >
                              <Ikon nama="edit" ukuran={14} />
                              <span className="sembunyi-hp">Koreksi</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="gulir-petunjuk"><Ikon nama="arrowRight" ukuran={14} />Geser tabel ke samping untuk melihat semua kolom.</p>
              <div className="log-kaki">
                <p className="log-info">Menampilkan {tampilLog.length} dari {terfilter.length} log</p>
                {terfilter.length > 8 && (
                  <button type="button" className="tombol tombol-kecil tombol-ghost" onClick={() => setTampilSemua((v) => !v)} aria-expanded={tampilSemua}>
                    <Ikon nama={tampilSemua ? 'chevronUp' : 'chevronDown'} ukuran={15} />
                    {tampilSemua ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${terfilter.length})`}
                  </button>
                )}
              </div>
            </>
          )}
        </article>

        <div className="absen-samping">
          <article className="kartu kartu-kalender">
            <div className="kalender-kepala">
              <h2 className="bagian-judul" aria-live="polite">{bulan.label}</h2>
              <div className="kalender-nav">
                <button
                  type="button"
                  className="ikon-btn kecil"
                  aria-label="Bulan sebelumnya"
                  disabled={bulanIdx === 0}
                  onClick={() => setBulanIdx((i) => Math.max(0, i - 1))}
                >
                  <Ikon nama="chevronLeft" ukuran={17} />
                </button>
                <button
                  type="button"
                  className="ikon-btn kecil"
                  aria-label="Bulan berikutnya"
                  disabled={bulanIdx === BULAN_KALENDER.length - 1}
                  onClick={() => setBulanIdx((i) => Math.min(BULAN_KALENDER.length - 1, i + 1))}
                >
                  <Ikon nama="chevronRight" ukuran={17} />
                </button>
              </div>
            </div>
            <div className="kalender-grid" role="group" aria-label={labelKalender}>
              {HARI_KALENDER.map((h, i) => (
                <span key={h} className={kelas('kalender-nama', i >= 5 && 'akhir-pekan')} aria-hidden="true">{h}</span>
              ))}
              {Array.from({ length: bulan.offset }, (_, i) => (
                <span key={`kosong-${i}`} className="kalender-sel kosong" aria-hidden="true" />
              ))}
              {Array.from({ length: bulan.jumlahHari }, (_, i) => {
                const hari = i + 1;
                const kolom = (bulan.offset + i) % 7;
                const akhirPekan = kolom >= 5;
                const libur = bulan.libur[hari];
                const hariIni = bulan.kunci === '2026-12' && hari === 21;
                return (
                  <span
                    key={hari}
                    className={kelas('kalender-sel', akhirPekan && 'akhir-pekan', libur && 'libur', hariIni && 'hari-ini')}
                    title={libur ? `${hari} ${bulan.label.split(' ')[0]} · ${libur}` : undefined}
                    aria-hidden="true"
                  >
                    {hari}
                    {libur && <i className="kalender-titik" />}
                  </span>
                );
              })}
            </div>
            <div className="kalender-kaki">
              <span className="kalender-legenda"><i className="legenda-hari-ini" aria-hidden="true" />Hari ini</span>
              <span className="kalender-legenda"><i className="legenda-libur" aria-hidden="true" />Libur</span>
              {bulanIdx !== 1 && (
                <button type="button" className="tautan tautan-tombol" onClick={() => setBulanIdx(1)}>Kembali ke Desember</button>
              )}
            </div>
            {liburBulan.length > 0 && (
              <p className="kalender-catatan">
                <Ikon nama="info" ukuran={14} />
                {liburBulan.map(([tgl, nama]) => `${tgl} ${bulan.label.split(' ')[0]} · ${nama}`).join(' · ')}
              </p>
            )}
          </article>

          <article className="kartu kartu-shift">
            <JudulBagian judul="Sebaran shift" anak={`${angka(RINGKASAN_ORGANISASI.terjadwalHariIni)} terjadwal · 18 libur / cuti`} />
            <ul className="shift-daftar">
              {SEBARAN_SHIFT.map((s) => (
                <li key={s.nama}>
                  <div className="shift-atas">
                    <span className="shift-nama"><i style={{ background: s.warna }} aria-hidden="true" />{s.nama}</span>
                    <span className="shift-jam">{s.jam}</span>
                    <strong className="shift-jumlah">{s.jumlah}</strong>
                  </div>
                  <div className="shift-bar" aria-hidden="true"><i style={{ width: `${(s.jumlah / 150) * 100}%`, background: s.warna }} /></div>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <Dialog
        buka={!!koreksi}
        tutup={() => setKoreksiId(null)}
        judul={`Koreksi absen ${karyawanKoreksi?.nama ?? ''}`}
        deskripsi="Perubahan tersimpan di log contoh selama halaman ini terbuka."
        labelAtas="Koreksi absensi"
        ukuran="md"
        kaki={
          <>
            <button type="button" className="tombol" onClick={() => setKoreksiId(null)}>Batal</button>
            <button type="submit" form="form-koreksi" className="tombol tombol-utama">
              <Ikon nama="check" ukuran={16} />
              Simpan koreksi
            </button>
          </>
        }
      >
        {koreksi && karyawanKoreksi && (
          <form id="form-koreksi" className="form" onSubmit={simpanKoreksi} noValidate>
            <div className="koreksi-orang">
              <Avatar nama={karyawanKoreksi.nama} id={karyawanKoreksi.id} ukuran="sm" />
              <div>
                <strong>{karyawanKoreksi.nama}</strong>
                <span>{karyawanKoreksi.posisi} · {karyawanKoreksi.cabang}</span>
              </div>
              <BadgeAbsen status={koreksi.status} />
            </div>

            <div className="bidang">
              <label htmlFor="k-status">Status kehadiran</label>
              <div className="pilih-bungkus">
                <select
                  id="k-status"
                  className="isian"
                  value={form.status}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, status: e.target.value as StatusAbsen }));
                    setGalat((g) => ({ ...g, waktu: undefined }));
                  }}
                >
                  {(Object.keys(LABEL_ABSEN) as StatusAbsen[]).map((s) => (
                    <option key={s} value={s}>{LABEL_ABSEN[s]}</option>
                  ))}
                </select>
                <Ikon nama="chevronDown" ukuran={16} />
              </div>
            </div>

            <div className="form-grid-2">
              <div className={kelas('bidang', galat.waktu && 'galat')}>
                <label htmlFor="k-masuk">Jam masuk</label>
                <input
                  id="k-masuk"
                  className="isian"
                  type="time"
                  value={form.masuk}
                  disabled={!butuhWaktu}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, masuk: e.target.value }));
                    setGalat((g) => ({ ...g, waktu: undefined }));
                  }}
                  aria-invalid={!!galat.waktu}
                  aria-describedby={galat.waktu ? 'g-waktu' : 'h-waktu'}
                />
              </div>
              <div className={kelas('bidang', galat.waktu && 'galat')}>
                <label htmlFor="k-pulang">Jam pulang</label>
                <input
                  id="k-pulang"
                  className="isian"
                  type="time"
                  value={form.pulang}
                  disabled={!butuhWaktu}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, pulang: e.target.value }));
                    setGalat((g) => ({ ...g, waktu: undefined }));
                  }}
                  aria-invalid={!!galat.waktu}
                  aria-describedby={galat.waktu ? 'g-waktu' : 'h-waktu'}
                />
              </div>
            </div>
            {galat.waktu ? (
              <p className="galat-teks" id="g-waktu"><Ikon nama="alert" ukuran={13} />{galat.waktu}</p>
            ) : (
              <p className="bantuan-teks" id="h-waktu">
                {butuhWaktu ? 'Durasi kerja dihitung otomatis dikurangi istirahat 60 menit bila lebih dari 6 jam.' : 'Jam masuk dan pulang tidak diperlukan untuk status ini.'}
              </p>
            )}

            <div className={kelas('bidang', galat.alasan && 'galat')}>
              <label htmlFor="k-alasan">Alasan koreksi <span aria-hidden="true">*</span></label>
              <textarea
                id="k-alasan"
                className="isian isian-area"
                rows={3}
                value={form.alasan}
                onChange={(e) => {
                  setForm((f) => ({ ...f, alasan: e.target.value }));
                  setGalat((g) => ({ ...g, alasan: undefined }));
                }}
                placeholder="Contoh: lupa tap keluar, konfirmasi ke atasan langsung."
                aria-invalid={!!galat.alasan}
                aria-describedby={galat.alasan ? 'g-alasan' : undefined}
              />
              {galat.alasan && <p className="galat-teks" id="g-alasan"><Ikon nama="alert" ukuran={13} />{galat.alasan}</p>}
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
