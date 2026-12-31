'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { persen } from '@/lib/format';
import type { TitikTren } from '@/data/dashboard';
import { TARGET_KEHADIRAN } from '@/data/dashboard';

export function Sparkline({ data, lebar = 86, tinggi = 28 }: { data: number[]; lebar?: number; tinggi?: number }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const rentang = max - min || 1;
  const titik = data.map((v, i) => [4 + (i / Math.max(data.length - 1, 1)) * (lebar - 8), tinggi - 4 - ((v - min) / rentang) * (tinggi - 8)] as const);
  const d = titik.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const akhir = titik[titik.length - 1];
  return (
    <svg className="sparkline" width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={akhir[0]} cy={akhir[1]} r="2.6" fill="currentColor" />
    </svg>
  );
}

function jalurHalus(titik: Array<[number, number]>) {
  if (titik.length === 0) return '';
  if (titik.length === 1) return `M ${titik[0][0]} ${titik[0][1]}`;
  let d = `M ${titik[0][0].toFixed(1)} ${titik[0][1].toFixed(1)}`;
  for (let i = 0; i < titik.length - 1; i++) {
    const p0 = titik[i - 1] ?? titik[i];
    const p1 = titik[i];
    const p2 = titik[i + 1];
    const p3 = titik[i + 2] ?? p2;
    const t = 0.16;
    const c1x = p1[0] + (p2[0] - p0[0]) * t;
    const c1y = p1[1] + (p2[1] - p0[1]) * t;
    const c2x = p2[0] - (p3[0] - p1[0]) * t;
    const c2y = p2[1] - (p3[1] - p1[1]) * t;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function GrafikArea({
  data,
  target = TARGET_KEHADIRAN,
  namaSeri = 'Kehadiran',
}: {
  data: TitikTren[];
  target?: number;
  namaSeri?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idGradien = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [ukuran, setUkuran] = useState({ lebar: 620, tinggi: 210 });
  const [aktif, setAktif] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setUkuran({ lebar: Math.round(r.width), tinggi: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { lebar, tinggi } = ukuran;
  const pad = { kiri: 36, kanan: 10, atas: 22, bawah: 24 };
  const nilai = data.map((d) => d.value);
  const minY = Math.floor((Math.min(...nilai, target) - 1.2) / 2) * 2;
  const maxY = Math.ceil((Math.max(...nilai, target) + 0.8) / 2) * 2;
  const dalamW = Math.max(lebar - pad.kiri - pad.kanan, 10);
  const dalamH = Math.max(tinggi - pad.atas - pad.bawah, 10);
  const xs = data.map((_, i) => pad.kiri + (data.length <= 1 ? dalamW / 2 : (i / (data.length - 1)) * dalamW));
  const yDari = (v: number) => pad.atas + (1 - (v - minY) / (maxY - minY)) * dalamH;
  const ys = nilai.map(yDari);
  const garis = jalurHalus(xs.map((x, i) => [x, ys[i]] as [number, number]));
  const dasar = pad.atas + dalamH;
  const area = `${garis} L ${xs[xs.length - 1].toFixed(1)} ${dasar.toFixed(1)} L ${xs[0].toFixed(1)} ${dasar.toFixed(1)} Z`;
  const ticks = Array.from({ length: 4 }, (_, i) => minY + ((maxY - minY) / 3) * i);
  const langkahLabel = Math.max(1, Math.ceil(data.length / (lebar < 460 ? 4 : 7)));
  const kandidatLabel = data.map((_, i) => i).filter((i) => i === data.length - 1 || i % langkahLabel === 0);
  const labelX = kandidatLabel.filter((i, pos) => {
    if (pos === kandidatLabel.length - 1) return true;
    const berikut = kandidatLabel[pos + 1];
    if (berikut === data.length - 1 && Math.abs(xs[berikut] - xs[i]) < 58) return false;
    return true;
  });

  const pilihDariX = (clientX: number, rect: DOMRect) => {
    const x = clientX - rect.left;
    let terdekat = 0;
    let jarak = Infinity;
    xs.forEach((px, i) => {
      const d = Math.abs(px - x);
      if (d < jarak) {
        jarak = d;
        terdekat = i;
      }
    });
    setAktif(terdekat);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && e.buttons === 0) return;
    pilihDariX(e.clientX, e.currentTarget.getBoundingClientRect());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = data.length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setAktif((k) => {
        if (k === null) return e.key === 'ArrowRight' ? 0 : n - 1;
        return Math.min(n - 1, Math.max(0, k + (e.key === 'ArrowRight' ? 1 : -1)));
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setAktif(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setAktif(n - 1);
    } else if (e.key === 'Escape') {
      setAktif(null);
    }
  };

  const indeks = aktif !== null ? Math.min(aktif, data.length - 1) : null;
  const tipX = indeks !== null ? Math.min(Math.max(xs[indeks], 70), lebar - 70) : 0;
  const tipDiBawah = indeks !== null && ys[indeks] < 74;

  return (
    <div
      ref={ref}
      className="grafik-area"
      tabIndex={0}
      role="group"
      aria-label={`Grafik ${namaSeri.toLowerCase()} dengan target ${persen(target, 0)}. Gunakan tombol panah kiri dan kanan untuk menjelajahi titik data.`}
      onPointerMove={onPointerMove}
      onPointerDown={(e) => pilihDariX(e.clientX, e.currentTarget.getBoundingClientRect())}
      onPointerLeave={() => setAktif(null)}
      onBlur={() => setAktif(null)}
      onKeyDown={onKeyDown}
    >
      <svg className="grafik-svg" width={lebar} height={tinggi} viewBox={`0 0 ${lebar} ${tinggi}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={idGradien} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--act)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--act)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t, i) => (
          <g key={t}>
            <line
              x1={pad.kiri}
              x2={lebar - pad.kanan}
              y1={yDari(t)}
              y2={yDari(t)}
              stroke="var(--line)"
              strokeWidth="1"
              strokeDasharray={i === 0 ? undefined : '3 5'}
            />
            <text x={pad.kiri - 8} y={yDari(t) + 3.5} textAnchor="end">
              {Math.round(t)}%
            </text>
          </g>
        ))}
        {target > minY && target < maxY && (
          <line
            x1={pad.kiri}
            x2={lebar - pad.kanan}
            y1={yDari(target)}
            y2={yDari(target)}
            stroke="var(--tintink)"
            strokeOpacity="0.65"
            strokeWidth="1.4"
            strokeDasharray="5 5"
          />
        )}
        <path d={area} fill={`url(#${idGradien})`} />
        <path d={garis} fill="none" stroke="var(--act)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        {indeks !== null && (
          <line
            x1={xs[indeks]}
            x2={xs[indeks]}
            y1={pad.atas}
            y2={dasar}
            stroke="var(--act)"
            strokeOpacity="0.3"
            strokeDasharray="3 4"
          />
        )}
        {xs.map((x, i) => (
          <circle
            key={i}
            cx={x}
            cy={ys[i]}
            r={indeks === i ? 5 : data.length <= 7 ? 3 : 2.2}
            fill={indeks === i ? 'var(--act)' : 'var(--card)'}
            stroke="var(--act)"
            strokeWidth={indeks === i ? 2.5 : 1.8}
          />
        ))}
        {labelX.map((i) => (
          <text key={i} x={xs[i]} y={tinggi - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>
            {data[i].label}
          </text>
        ))}
      </svg>
      {indeks !== null && (
        <div className={`grafik-tip${tipDiBawah ? ' bawah' : ''}`} style={{ left: tipX, top: ys[indeks] }} aria-hidden="true">
          <span className="grafik-tip-label">{data[indeks].label}</span>
          <strong>{persen(data[indeks].value)}</strong>
          <span className="grafik-tip-sub">{namaSeri} · target {persen(target, 0)}</span>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {indeks !== null ? `${data[indeks].label}: ${persen(data[indeks].value)}, target ${persen(target, 0)}` : ''}
      </span>
      <table className="sr-only">
        <caption>{namaSeri} per periode</caption>
        <thead>
          <tr><th scope="col">Periode</th><th scope="col">Nilai</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}><th scope="row">{d.label}</th><td>{persen(d.value)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Donut({
  data,
  total,
  tengah,
  label,
}: {
  data: Array<{ label: string; value: number; warna: string }>;
  total?: number;
  tengah: string;
  label: string;
}) {
  const jumlah = total ?? data.reduce((n, d) => n + d.value, 0);
  const r = 54;
  const keliling = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div
      className="donat"
      role="img"
      aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}%`).join(', ')}`}
    >
      <svg viewBox="0 0 148 148" width="148" height="148" aria-hidden="true" focusable="false">
        <circle cx="74" cy="74" r={r} fill="none" stroke="var(--track)" strokeWidth="16" />
        {data.map((d) => {
          const panjang = (d.value / jumlah) * keliling;
          const el = (
            <circle
              key={d.label}
              cx="74"
              cy="74"
              r={r}
              fill="none"
              stroke={d.warna}
              strokeWidth="16"
              strokeDasharray={`${panjang} ${keliling - panjang}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 74 74)"
            />
          );
          offset += panjang;
          return el;
        })}
      </svg>
      <div className="donat-tengah" aria-hidden="true">
        <strong>{tengah}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export function GrafikBatang({
  data,
}: {
  data: Array<{ label: string; panjang: string; jumlah: number }>;
}) {
  const [aktif, setAktif] = useState<number | null>(null);
  const puncak = Math.ceil(Math.max(...data.map((d) => d.jumlah)) / 50) * 50;
  const ticks = [puncak, Math.round(puncak / 2), 0];
  const terakhir = data.length - 1;
  return (
    <div className="batang">
      <div
        className="batang-plot"
        role="group"
        aria-label={`Grafik pertumbuhan tim dari ${data[0].jumlah} karyawan pada ${data[0].panjang} menjadi ${data[terakhir].jumlah} karyawan pada ${data[terakhir].panjang}. Gunakan Tab untuk melihat tiap bulan.`}
      >
        <div className="batang-sumbu-y" aria-hidden="true">
          {ticks.map((t) => <span key={t}>{t}</span>)}
        </div>
        <div className="batang-latar" aria-hidden="true">
          {ticks.map((t) => <i key={t} />)}
        </div>
        <div className="batang-kolom-grup" onPointerLeave={() => setAktif(null)}>
          {data.map((d, i) => {
            const tinggiPersen = (d.jumlah / puncak) * 100;
            const disorot = aktif === i;
            return (
              <div
                key={d.label}
                className={`batang-kolom${i === terakhir ? ' terakhir' : ''}`}
                tabIndex={0}
                role="img"
                aria-label={`${d.panjang}: ${d.jumlah} karyawan`}
                onPointerEnter={() => setAktif(i)}
                onFocus={() => setAktif(i)}
                onBlur={() => setAktif(null)}
              >
                <div className="batang-rel">
                  <div className="batang-isi" data-sorot={disorot ? 'ya' : undefined} data-redup={aktif !== null && !disorot ? 'ya' : undefined} style={{ height: `${tinggiPersen}%` }}>
                    {disorot && <span className="batang-tip" aria-hidden="true">{d.jumlah} karyawan</span>}
                    {!disorot && aktif === null && i === terakhir && <span className="batang-tetap" aria-hidden="true">{d.jumlah}</span>}
                  </div>
                </div>
                <span className="batang-label">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>
      <table className="sr-only">
        <caption>Jumlah karyawan per bulan</caption>
        <thead>
          <tr><th scope="col">Bulan</th><th scope="col">Karyawan</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}><th scope="row">{d.panjang}</th><td>{d.jumlah}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
