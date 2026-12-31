'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Ikon } from '@/components/icons';
import { Avatar, Badge, JudulBagian } from '@/components/ui';
import { Donut, GrafikArea, Sparkline } from '@/components/charts';
import { useToast } from '@/components/providers';
import { HARI_INI_LABEL, KARYAWAN, RINGKASAN_ORGANISASI } from '@/data/employees';
import { KEHADIRAN_CABANG, KOMPOSISI_KEHADIRAN, PENGAJUAN, TREN_KEHADIRAN, type JenisPengajuan, type KunciTren } from '@/data/dashboard';
import { angka, kelas, persen, rupiahRingkas, unduhCsv } from '@/lib/format';
import type { NamaIkon } from '@/components/icons';

const LABEL_RENTANG: Record<KunciTren, string> = { '7H': '7 hari', '30H': '30 hari', '6B': '6 bulan' };
const IKON_JENIS: Record<JenisPengajuan, NamaIkon> = { Cuti: 'calendar', Izin: 'fileText', Koreksi: 'clock', Lembur: 'clock' };

function cariKaryawan(id: string) {
  return KARYAWAN.find((k) => k.id === id);
}

export function Ringkasan() {
  const { tampil } = useToast();
  const [rentang, setRentang] = useState<KunciTren>('30H');
  const [antrean, setAntrean] = useState<string[]>(() => PENGAJUAN.slice(0, 3).map((p) => p.id));
  const tren = TREN_KEHADIRAN[rentang];
  const terakhir = tren[tren.length - 1];

  const unduhLaporan = () => {
    unduhCsv(
      'ringkasan-nusantara-group-des-2026.csv',
      ['Metrik', 'Nilai'],
      [
        ['Karyawan aktif', RINGKASAN_ORGANISASI.karyawanAktif],
        ['Karyawan baru bulan ini', RINGKASAN_ORGANISASI.karyawanBaruBulanIni],
        ['Kehadiran hari ini (%)', RINGKASAN_ORGANISASI.kehadiranHariIni],
        ['Hadir dari terjadwal', `${RINGKASAN_ORGANISASI.hadirHariIni} dari ${RINGKASAN_ORGANISASI.terjadwalHariIni}`],
        ['Pengajuan menunggu', RINGKASAN_ORGANISASI.pengajuanMenunggu],
        ['Biaya gaji Desember (Rp)', RINGKASAN_ORGANISASI.biayaGajiBulanIni],
      ],
    );
    tampil('Laporan ringkasan diunduh sebagai CSV.');
  };

  const putuskan = (id: string, setuju: boolean) => {
    const p = PENGAJUAN.find((x) => x.id === id);
    const k = p ? cariKaryawan(p.karyawanId) : undefined;
    setAntrean((a) => a.filter((x) => x !== id));
    if (k) tampil(setuju ? `Pengajuan ${k.nama} disetujui.` : `Pengajuan ${k.nama} ditolak.`, setuju ? 'sukses' : 'info');
  };

  return (
    <div className="page page-dash">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">{HARI_INI_LABEL}</p>
          <div className="judul-sebaris">
            <h1>Ringkasan</h1>
            <p className="page-sub">Selamat pagi, Ratna — <span className="sembunyi-hp">12 karyawan baru bergabung bulan ini.</span><span className="tampil-hp">12 karyawan baru bulan ini.</span></p>
          </div>
        </div>
        <div className="page-aksi">
          <button type="button" className="tombol" onClick={unduhLaporan}>
            <Ikon nama="download" ukuran={17} />
            <span>Unduh laporan</span>
          </button>
          <Link href="/karyawan?tambah=1" className="tombol tombol-utama">
            <Ikon nama="plus" ukuran={17} />
            <span>Tambah karyawan</span>
          </Link>
        </div>
      </div>

      <div className="dash-body">
        <section className="kpi-grid" aria-label="Metrik utama">
          <article className="kpi">
            <div className="kpi-atas">
              <span className="kpi-label">Karyawan aktif</span>
              <span className="kpi-ikon"><Ikon nama="users" ukuran={17} /></span>
            </div>
            <p className="kpi-nilai">{angka(RINGKASAN_ORGANISASI.karyawanAktif)}</p>
            <div className="kpi-bawah">
              <span className="kpi-tren naik"><Ikon nama="arrowUpRight" ukuran={14} tebal={2} />+12 bulan ini</span>
              <span className="kpi-spark"><Sparkline data={[212, 218, 224, 229, 235, 243, 248]} /></span>
            </div>
          </article>

          <article className="kpi kpi-inv">
            <div className="kpi-atas">
              <span className="kpi-label">Kehadiran hari ini</span>
              <span className="kpi-ikon"><Ikon nama="calendar" ukuran={17} /></span>
            </div>
            <p className="kpi-nilai">{persen(RINGKASAN_ORGANISASI.kehadiranHariIni)}</p>
            <div className="kpi-bawah">
              <span className="kpi-tren"><Ikon nama="arrowUpRight" ukuran={14} tebal={2} />+2,4% vs kemarin</span>
              <span className="kpi-spark"><Sparkline data={[92.8, 93.6, 94.9, 94.1, 91.7, 89.8, 94.2]} /></span>
            </div>
            <span className="sr-only">223 dari 237 karyawan terjadwal hadir.</span>
          </article>

          <article className="kpi">
            <div className="kpi-atas">
              <span className="kpi-label">Pengajuan menunggu</span>
              <span className="kpi-ikon"><Ikon nama="inbox" ukuran={17} /></span>
            </div>
            <p className="kpi-nilai">{RINGKASAN_ORGANISASI.pengajuanMenunggu}</p>
            <div className="kpi-bawah">
              <span className="kpi-tren netral"><Ikon nama="alert" ukuran={14} />6 butuh keputusanmu</span>
              <span className="kpi-spark"><Sparkline data={[9, 11, 10, 14, 12, 16, 18]} /></span>
            </div>
          </article>

          <article className="kpi">
            <div className="kpi-atas">
              <span className="kpi-label">Biaya gaji Desember</span>
              <span className="kpi-ikon"><Ikon nama="wallet" ukuran={17} /></span>
            </div>
            <p className="kpi-nilai">{rupiahRingkas(RINGKASAN_ORGANISASI.biayaGajiBulanIni)}</p>
            <div className="kpi-bawah">
              <span className="kpi-tren naik"><Ikon nama="arrowDownRight" ukuran={14} tebal={2} />−2,1% vs November</span>
              <span className="kpi-spark"><Sparkline data={[1.66, 1.64, 1.62, 1.61, 1.59, 1.58, 1.56]} /></span>
            </div>
          </article>
        </section>

        <section className="dash-main" aria-label="Tren dan komposisi">
          <article className="kartu kartu-grafik">
            <JudulBagian
              judul="Tren kehadiran"
              anak={`Rata-rata harian terhadap target ${persen(94, 0)}`}
              aksi={
                <div className="seg" role="group" aria-label="Rentang waktu grafik">
                  {(Object.keys(TREN_KEHADIRAN) as KunciTren[]).map((k) => (
                    <button key={k} type="button" className={kelas(k === rentang && 'aktif')} aria-pressed={k === rentang} onClick={() => setRentang(k)}>
                      {LABEL_RENTANG[k]}
                    </button>
                  ))}
                </div>
              }
            />
            <div className="grafik-info">
              <p>
                <strong>{persen(terakhir.value)}</strong>
                <span>titik terakhir · {terakhir.label}</span>
              </p>
              <div className="legenda">
                <span><i className="legenda-garis" aria-hidden="true" />Kehadiran</span>
                <span><i className="legenda-putus" aria-hidden="true" />Target 94%</span>
              </div>
            </div>
            <GrafikArea data={tren} />
          </article>

          <article className="kartu kartu-komposisi">
            <JudulBagian judul="Komposisi kehadiran" anak="Dari 237 karyawan terjadwal" />
            <div className="komposisi-isi">
              <Donut data={KOMPOSISI_KEHADIRAN} tengah="86%" label="Hadir" />
              <ul className="donat-legenda">
                {KOMPOSISI_KEHADIRAN.map((d) => (
                  <li key={d.label}>
                    <span className="legenda-titik" style={{ background: d.warna }} aria-hidden="true" />
                    <span className="legenda-label">{d.label}</span>
                    <strong>{d.value}%</strong>
                  </li>
                ))}
              </ul>
            </div>
            <p className="komposisi-catatan">
              <Ikon nama="info" ukuran={14} />
              Kehadiran naik 2,4 poin dibanding Senin lalu.
            </p>
          </article>
        </section>

        <section className="dash-bottom" aria-label="Antrean dan cabang">
          <article className="kartu kartu-antrean">
            <div className="bagian-kepala">
              <div className="judul-dengan-hitung">
                <h2 className="bagian-judul">Menunggu persetujuan</h2>
                <span className="hitung" aria-label={`${antrean.length} pengajuan menunggu`}>{antrean.length}</span>
              </div>
              <div className="bagian-aksi">
                <Link href="/kehadiran" className="tautan">
                  Lihat kehadiran
                  <Ikon nama="arrowRight" ukuran={15} />
                </Link>
              </div>
            </div>
            {antrean.length === 0 ? (
              <div className="antrean-kosong">
                <span className="antrean-kosong-ikon"><Ikon nama="checkCircle" ukuran={20} /></span>
                <p><strong>Antrean bersih.</strong> Semua pengajuan contoh sudah diproses.</p>
                <button
                  type="button"
                  className="tombol tombol-kecil"
                  onClick={() => {
                    setAntrean(PENGAJUAN.slice(0, 3).map((p) => p.id));
                    tampil('Antrean contoh dikembalikan.', 'info');
                  }}
                >
                  <Ikon nama="refresh" ukuran={14} />
                  Muat ulang contoh
                </button>
              </div>
            ) : (
              <ul className="antrean-daftar">
                {PENGAJUAN.filter((p) => antrean.includes(p.id)).map((p) => {
                  const k = cariKaryawan(p.karyawanId);
                  if (!k) return null;
                  return (
                    <li className="antrean-baris" key={p.id}>
                      <Avatar nama={k.nama} id={k.id} ukuran="sm" />
                      <span className="antrean-teks">
                        <strong>{k.nama}</strong>
                        <span>{p.judul} · {p.rincian}</span>
                      </span>
                      <Badge varian="neutral" ikon={IKON_JENIS[p.jenis]}>{p.jenis}</Badge>
                      <span className="antrean-aksi">
                        <button type="button" className="ikon-btn kecil" aria-label={`Setujui pengajuan ${k.nama}`} title="Setujui" onClick={() => putuskan(p.id, true)}>
                          <Ikon nama="check" ukuran={16} tebal={2.2} />
                        </button>
                        <button type="button" className="ikon-btn kecil" aria-label={`Tolak pengajuan ${k.nama}`} title="Tolak" onClick={() => putuskan(p.id, false)}>
                          <Ikon nama="x" ukuran={16} tebal={2} />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>

          <article className="kartu kartu-cabang">
            <div className="bagian-kepala">
              <h2 className="bagian-judul">Kehadiran per cabang</h2>
              <div className="bagian-aksi">
                <Link href="/analitik" className="tautan">
                  Analitik
                  <Ikon nama="arrowRight" ukuran={15} />
                </Link>
              </div>
            </div>
            <ul className="cabang-daftar">
              {KEHADIRAN_CABANG.map((c) => (
                <li className="cabang-baris" key={c.nama}>
                  <span className="cabang-nama">{c.nama}</span>
                  <span className="cabang-bar" aria-hidden="true">
                    <i style={{ width: `${Math.max(8, Math.min(100, ((c.kehadiran - 85) / 15) * 100))}%` }} />
                  </span>
                  <strong className="cabang-persen">{persen(c.kehadiran)}</strong>
                  <span className={kelas('cabang-delta', c.delta < 0 && 'turun')} aria-label={`${c.delta > 0 ? 'naik' : 'turun'} ${Math.abs(c.delta).toLocaleString('id-ID')} poin`}>
                    {c.delta > 0 ? '+' : '−'}{Math.abs(c.delta).toLocaleString('id-ID')}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </section>
      </div>
    </div>
  );
}
