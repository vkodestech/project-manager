'use client';

import { Fragment, useState } from 'react';
import { GrafikBatang, Sparkline } from '@/components/charts';
import { Ikon } from '@/components/icons';
import { useToast } from '@/components/providers';
import { JudulBagian } from '@/components/ui';
import {
  CABANG_PERHATIAN,
  DATA_HEATMAP,
  HARI_HEATMAP,
  JAM_HEATMAP,
  KOMPOSISI_DEPARTEMEN,
  METRIK_ANALITIK,
  PERTUMBUHAN_TIM,
  PERSEN_HEATMAP,
} from '@/data/analytics';
import { kelas, persen, unduhCsv } from '@/lib/format';

type Rentang = '6B' | '12B';

export function HalamanAnalitik() {
  const { tampil } = useToast();
  const [rentang, setRentang] = useState<Rentang>('12B');
  const data = rentang === '6B' ? PERTUMBUHAN_TIM.slice(-6) : PERTUMBUHAN_TIM;
  const awal = data[0];
  const akhir = data[data.length - 1];
  const selisih = akhir.jumlah - awal.jumlah;
  const pertumbuhan = (selisih / awal.jumlah) * 100;

  const ekspor = () => {
    unduhCsv(
      'pertumbuhan-tim-2026.csv',
      ['Bulan', 'Jumlah karyawan'],
      data.map((d) => [d.panjang, d.jumlah]),
    );
    tampil('Data pertumbuhan tim diunduh sebagai CSV.');
  };

  return (
    <div className="page">
      <div className="page-kepala">
        <div>
          <p className="eyebrow">Wawasan tenaga kerja</p>
          <h1>Analitik</h1>
          <p className="page-sub">Pantau pertumbuhan tim, komposisi departemen, dan pola kehadiran lintas cabang.</p>
        </div>
        <div className="page-aksi">
          <button type="button" className="tombol" onClick={ekspor}>
            <Ikon nama="download" ukuran={17} />
            <span>Ekspor data</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid kpi-grid-3" aria-label="Metrik analitik">
        {METRIK_ANALITIK.map((m) => (
          <article className="kpi" key={m.label}>
            <div className="kpi-atas">
              <span className="kpi-label">{m.label}</span>
              <span className="kpi-ikon"><Ikon nama={m.label === 'Tingkat retensi' ? 'shield' : m.label === 'Rata-rata masa kerja' ? 'clock' : 'wallet'} ukuran={17} /></span>
            </div>
            <p className="kpi-nilai">{m.nilai}</p>
            <div className="kpi-bawah">
              <span className={kelas('kpi-tren', m.baik ? 'naik' : 'turun')}>
                <Ikon nama={m.arah === 'naik' ? 'arrowUpRight' : 'arrowDownRight'} ukuran={14} tebal={2} />
                {m.perubahan}
                <span className="kpi-tren-sub">{m.catatan}</span>
              </span>
              <span className="kpi-spark"><Sparkline data={m.spark} /></span>
            </div>
          </article>
        ))}
      </section>

      <section className="analitik-grid" aria-label="Grafik analitik">
        <article className="kartu kartu-pertumbuhan">
          <JudulBagian
            judul="Pertumbuhan tim"
            anak={`${awal.label}–${akhir.label} · ${selisih > 0 ? '+' : ''}${selisih} karyawan (${persen(pertumbuhan)})`}
            aksi={
              <div className="seg" role="group" aria-label="Rentang pertumbuhan tim">
                {(['6B', '12B'] as Rentang[]).map((r) => (
                  <button key={r} type="button" className={kelas(r === rentang && 'aktif')} aria-pressed={r === rentang} onClick={() => setRentang(r)}>
                    {r === '6B' ? '6 bulan' : '12 bulan'}
                  </button>
                ))}
              </div>
            }
          />
          <GrafikBatang data={data} />
          <div className="pertumbuhan-catatan">
            <span><strong>{akhir.jumlah}</strong> karyawan per {akhir.panjang} 2026</span>
            <span className="titik-pemisah" aria-hidden="true">·</span>
            <span>Puncak rekrutmen terjadi di kuartal keempat.</span>
          </div>
        </article>

        <article className="kartu kartu-departemen">
          <JudulBagian judul="Komposisi departemen" anak="248 karyawan aktif · Desember 2026" />
          <ul className="departemen-daftar">
            {KOMPOSISI_DEPARTEMEN.map((d) => (
              <li key={d.nama}>
                <div className="dep-atas">
                  <span className="dep-nama">{d.nama}</span>
                  <span className="dep-jumlah">{d.jumlah} orang</span>
                  <strong className="dep-persen">{d.persen}%</strong>
                </div>
                <div className="dep-bar" aria-hidden="true">
                  <i style={{ width: `${d.persen}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="kartu-catatan">
            <Ikon nama="info" ukuran={14} />
            Operasional dan Penjualan mencakup 55% dari seluruh tim.
          </p>
        </article>

        <article className="kartu kartu-heatmap">
          <JudulBagian judul="Pola kehadiran mingguan" anak="Kepadatan absen masuk per jam kerja" />
          <div
            className="heatmap"
            role="img"
            aria-label="Peta panas kehadiran: puncak absen masuk terjadi pukul 08.00 sampai 10.00 dan 16.00 sampai 17.00 pada hari Senin sampai Jumat."
          >
            <span aria-hidden="true" />
            {JAM_HEATMAP.map((j) => (
              <span className="heatmap-jam" key={j} aria-hidden="true">{j}</span>
            ))}
            {HARI_HEATMAP.map((hari, i) => (
              <Fragment key={hari}>
                <span className="heatmap-hari" aria-hidden="true">{hari}</span>
                {DATA_HEATMAP[i].map((level, j) => (
                  <span
                    key={j}
                    className="heatmap-sel"
                    data-level={level}
                    title={`${hari} pukul ${JAM_HEATMAP[j]}.00 — ${PERSEN_HEATMAP[Math.max(0, level - 1)] ?? 0}% karyawan hadir`}
                    aria-hidden="true"
                  />
                ))}
              </Fragment>
            ))}
          </div>
          <div className="heatmap-legenda" aria-hidden="true">
            <span>Sepi</span>
            {[0, 1, 2, 3, 4].map((l) => <i key={l} data-level={l} />)}
            <span>Padat</span>
            <span className="heatmap-satuan">% karyawan hadir</span>
          </div>
          <p className="kartu-catatan">
            <Ikon nama="sparkles" ukuran={14} />
            Jam sibuk kantor ada di pukul 08.00–10.00 dan 16.00–17.00.
          </p>
        </article>

        <article className="kartu kartu-perhatian">
          <JudulBagian judul="Cabang yang perlu perhatian" anak="Kehadiran di bawah target 94%" />
          <ul className="perhatian-daftar">
            {CABANG_PERHATIAN.map((c) => (
              <li className="perhatian-item" key={c.nama}>
                <span className="perhatian-ikon"><Ikon nama="building" ukuran={18} /></span>
                <div className="perhatian-teks">
                  <strong>{c.nama} <span>· {c.karyawan} karyawan</span></strong>
                  <p>{c.catatan}</p>
                </div>
                <div className="perhatian-nilai">
                  <strong>{persen(c.kehadiran)}</strong>
                  <span className={kelas(c.delta < 0 && 'turun')}>
                    {c.delta > 0 ? '+' : '−'}{Math.abs(c.delta).toLocaleString('id-ID')} pp
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="kartu-catatan">
            <Ikon nama="info" ukuran={14} />
            Yogyakarta dan Surabaya masih dalam pantauan ringan.
          </p>
        </article>
      </section>
    </div>
  );
}
