import type { Karyawan } from './employees';

export type StatusSlip = 'siap' | 'cek' | 'dibayar';

export type RincianGaji = {
  pokok: number;
  tunjanganJabatan: number;
  tunjanganTransport: number;
  bruto: number;
  bpjs: number;
  pph: number;
  potonganLain: number;
  totalPotongan: number;
  bersih: number;
};

export const RINGKASAN_PAYROLL = {
  totalBersih: 1_562_000_000,
  gajiPokok: 1_336_000_000,
  tunjangan: 384_000_000,
  potongan: 158_000_000,
  jumlahKaryawan: 248,
  deadline: '25 Des 2026',
};

const bulat = (n: number, langkah = 50_000) => Math.round(n / langkah) * langkah;

export function rincianGaji(k: Karyawan): RincianGaji {
  const pokok = k.gaji;
  const tunjanganJabatan = bulat(pokok * 0.06);
  const tunjanganTransport = bulat(pokok * 0.03, 10_000);
  const bruto = pokok + tunjanganJabatan + tunjanganTransport;
  const bpjs = bulat(pokok * 0.02, 10_000);
  const pph = bulat((bruto - bpjs) * 0.045, 1_000);
  const potonganLain = k.id === 'VK-005' || k.id === 'VK-012' ? 250_000 : 0;
  const totalPotongan = bpjs + pph + potonganLain;
  return {
    pokok,
    tunjanganJabatan,
    tunjanganTransport,
    bruto,
    bpjs,
    pph,
    potonganLain,
    totalPotongan,
    bersih: bruto - totalPotongan,
  };
}

export const CATATAN_SLIP: Record<string, string> = {
  'VK-005': 'Ada potongan kasbon Rp250.000 yang perlu dikonfirmasi sebelum pembayaran.',
  'VK-012': 'Ada potongan kasbon Rp250.000 yang perlu dikonfirmasi sebelum pembayaran.',
};

export const STATUS_SLIP_AWAL: Record<string, StatusSlip> = {
  'VK-005': 'cek',
  'VK-012': 'cek',
};

export const LABEL_SLIP: Record<StatusSlip, string> = {
  siap: 'Siap dibayar',
  cek: 'Perlu dicek',
  dibayar: 'Dibayar',
};
