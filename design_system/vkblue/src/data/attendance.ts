export type StatusAbsen = 'hadir' | 'telat' | 'cuti' | 'izin' | 'belum';

export type LogAbsen = {
  id: string;
  karyawanId: string;
  status: StatusAbsen;
  masuk: string;
  pulang: string;
  durasiMenit: number | null;
  telatMenit?: number;
  catatan?: string;
};

export const LABEL_ABSEN: Record<StatusAbsen, string> = {
  hadir: 'Hadir',
  telat: 'Terlambat',
  cuti: 'Cuti',
  izin: 'Izin',
  belum: 'Belum absen',
};

export const FILTER_ABSEN = [
  { kunci: 'semua', label: 'Semua' },
  { kunci: 'hadir', label: 'Hadir' },
  { kunci: 'telat', label: 'Terlambat' },
  { kunci: 'cuti-izin', label: 'Cuti & izin' },
  { kunci: 'belum', label: 'Belum absen' },
] as const;

export type KunciFilterAbsen = (typeof FILTER_ABSEN)[number]['kunci'];

export function cocokFilter(status: StatusAbsen, kunci: KunciFilterAbsen) {
  if (kunci === 'semua') return true;
  if (kunci === 'cuti-izin') return status === 'cuti' || status === 'izin';
  return status === kunci;
}

export const LOG_ABSEN: LogAbsen[] = [
  { id: 'A-01', karyawanId: 'VK-002', status: 'hadir', masuk: '07.52', pulang: '17.05', durasiMenit: 493 },
  { id: 'A-02', karyawanId: 'VK-003', status: 'hadir', masuk: '07.48', pulang: '17.02', durasiMenit: 494 },
  { id: 'A-03', karyawanId: 'VK-005', status: 'telat', masuk: '08.21', pulang: '17.10', durasiMenit: 469, telatMenit: 21 },
  { id: 'A-04', karyawanId: 'VK-004', status: 'hadir', masuk: '07.45', pulang: '17.00', durasiMenit: 495 },
  { id: 'A-05', karyawanId: 'VK-007', status: 'cuti', masuk: '', pulang: '', durasiMenit: null, catatan: 'Cuti tahunan · 22–24 Des 2026' },
  { id: 'A-06', karyawanId: 'VK-008', status: 'hadir', masuk: '07.58', pulang: '17.03', durasiMenit: 485 },
  { id: 'A-07', karyawanId: 'VK-006', status: 'telat', masuk: '08.12', pulang: '16.58', durasiMenit: 466, telatMenit: 12 },
  { id: 'A-08', karyawanId: 'VK-009', status: 'hadir', masuk: '07.55', pulang: '17.08', durasiMenit: 493 },
  { id: 'A-09', karyawanId: 'VK-012', status: 'hadir', masuk: '08.03', pulang: '17.01', durasiMenit: 478 },
  { id: 'A-10', karyawanId: 'VK-013', status: 'cuti', masuk: '', pulang: '', durasiMenit: null, catatan: 'Cuti tahunan · 21–23 Des 2026' },
  { id: 'A-11', karyawanId: 'VK-019', status: 'izin', masuk: '', pulang: '', durasiMenit: null, catatan: 'Izin keperluan keluarga' },
  { id: 'A-12', karyawanId: 'VK-016', status: 'hadir', masuk: '07.50', pulang: '17.12', durasiMenit: 502 },
  { id: 'A-13', karyawanId: 'VK-018', status: 'belum', masuk: '', pulang: '', durasiMenit: null },
  { id: 'A-14', karyawanId: 'VK-022', status: 'belum', masuk: '', pulang: '', durasiMenit: null },
  { id: 'A-15', karyawanId: 'VK-024', status: 'hadir', masuk: '07.57', pulang: '17.04', durasiMenit: 487 },
  { id: 'A-16', karyawanId: 'VK-010', status: 'hadir', masuk: '08.00', pulang: '17.00', durasiMenit: 480 },
];

export const RINGKASAN_ABSEN = { hadir: 223, telat: 9, cutiIzin: 11, belum: 5, total: 248 };

export function menitDariJam(jam: string): number | null {
  const m = /^(\d{2})[.:](\d{2})$/.exec(jam.trim());
  if (!m) return null;
  const j = Number(m[1]);
  const mm = Number(m[2]);
  if (j > 23 || mm > 59) return null;
  return j * 60 + mm;
}

export function formatJam(menit: number | null) {
  if (menit === null) return '—';
  return `${String(Math.floor(menit / 60) % 24).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`;
}

/** Durasi kerja bersih: selisih jam masuk–pulang dikurangi istirahat 60 menit. */
export function hitungDurasi(masuk: string, pulang: string): number | null {
  const a = menitDariJam(masuk);
  const b = menitDariJam(pulang);
  if (a === null || b === null || b <= a) return null;
  const selisih = b - a;
  return selisih > 360 ? selisih - 60 : selisih;
}

export type BulanKalender = {
  kunci: string;
  label: string;
  jumlahHari: number;
  /** Indeks hari pertama dengan Senin = 0. */
  offset: number;
  libur: Record<number, string>;
};

export const BULAN_KALENDER: BulanKalender[] = [
  { kunci: '2026-11', label: 'November 2026', jumlahHari: 30, offset: 6, libur: { 10: 'Hari Pahlawan' } },
  { kunci: '2026-12', label: 'Desember 2026', jumlahHari: 31, offset: 1, libur: { 25: 'Cuti bersama Natal' } },
  { kunci: '2027-01', label: 'Januari 2027', jumlahHari: 31, offset: 4, libur: { 1: 'Tahun Baru 2027' } },
];

export const HARI_KALENDER = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
