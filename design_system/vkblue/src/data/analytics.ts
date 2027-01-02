export type BulanPertumbuhan = { label: string; panjang: string; jumlah: number };

export const PERTUMBUHAN_TIM: BulanPertumbuhan[] = [
  { label: 'Jan', panjang: 'Januari', jumlah: 212 },
  { label: 'Feb', panjang: 'Februari', jumlah: 215 },
  { label: 'Mar', panjang: 'Maret', jumlah: 218 },
  { label: 'Apr', panjang: 'April', jumlah: 217 },
  { label: 'Mei', panjang: 'Mei', jumlah: 221 },
  { label: 'Jun', panjang: 'Juni', jumlah: 226 },
  { label: 'Jul', panjang: 'Juli', jumlah: 229 },
  { label: 'Agu', panjang: 'Agustus', jumlah: 231 },
  { label: 'Sep', panjang: 'September', jumlah: 235 },
  { label: 'Okt', panjang: 'Oktober', jumlah: 238 },
  { label: 'Nov', panjang: 'November', jumlah: 243 },
  { label: 'Des', panjang: 'Desember', jumlah: 248 },
];

export const KOMPOSISI_DEPARTEMEN = [
  { nama: 'Operasional', jumlah: 84, persen: 34 },
  { nama: 'Penjualan', jumlah: 52, persen: 21 },
  { nama: 'Teknologi', jumlah: 44, persen: 18 },
  { nama: 'Pemasaran', jumlah: 26, persen: 10 },
  { nama: 'Keuangan', jumlah: 22, persen: 9 },
  { nama: 'SDM', jumlah: 20, persen: 8 },
];

export const METRIK_ANALITIK = [
  { label: 'Tingkat retensi', nilai: '96,4%', perubahan: '+0,6 pp', arah: 'naik' as const, baik: true, catatan: 'vs. kuartal lalu', spark: [95.2, 95.4, 95.6, 95.9, 96.1, 96.4] },
  { label: 'Rata-rata masa kerja', nilai: '3,8 th', perubahan: '+0,2 th', arah: 'naik' as const, baik: true, catatan: 'vs. tahun lalu', spark: [3.2, 3.3, 3.4, 3.6, 3.7, 3.8] },
  { label: 'Biaya per karyawan', nilai: 'Rp6,3 jt', perubahan: '−1,2%', arah: 'turun' as const, baik: true, catatan: 'vs. bulan lalu', spark: [6.8, 6.7, 6.6, 6.5, 6.4, 6.3] },
];

export const JAM_HEATMAP = ['07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18'];
export const HARI_HEATMAP = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'];

/** Level kepadatan 0–4 untuk 5 hari kerja x 12 slot jam. */
export const DATA_HEATMAP: number[][] = [
  [1, 3, 4, 4, 3, 1, 2, 3, 4, 4, 3, 1],
  [1, 4, 4, 4, 3, 0, 2, 3, 4, 4, 3, 1],
  [1, 3, 4, 4, 3, 1, 2, 3, 4, 4, 3, 1],
  [2, 4, 4, 4, 3, 0, 2, 3, 4, 4, 3, 1],
  [1, 3, 4, 3, 3, 1, 2, 3, 4, 3, 2, 1],
];

export const PERSEN_HEATMAP = [8, 38, 67, 88];

export const CABANG_PERHATIAN = [
  { nama: 'Medan', kehadiran: 89.4, delta: -1.1, karyawan: 28, catatan: 'Shift pagi sering terlambat lebih dari 15 menit.' },
  { nama: 'Yogyakarta', kehadiran: 92.6, delta: 0.5, karyawan: 28, catatan: 'Membaik setelah penyesuaian jadwal tim teknologi.' },
  { nama: 'Surabaya', kehadiran: 93.2, delta: -0.4, karyawan: 42, catatan: 'Pantau absensi tim penjualan di akhir pekan.' },
];
