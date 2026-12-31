export type KunciTren = '7H' | '30H' | '6B';
export type TitikTren = { label: string; value: number };

export const TARGET_KEHADIRAN = 94;

export const TREN_KEHADIRAN: Record<KunciTren, TitikTren[]> = {
  '7H': [
    { label: 'Sel', value: 92.8 },
    { label: 'Rab', value: 93.6 },
    { label: 'Kam', value: 94.9 },
    { label: 'Jum', value: 94.1 },
    { label: 'Sab', value: 91.7 },
    { label: 'Min', value: 89.8 },
    { label: 'Sen', value: 94.2 },
  ],
  '30H': [
    { label: '22 Nov', value: 93.1 },
    { label: '25 Nov', value: 94.0 },
    { label: '28 Nov', value: 92.6 },
    { label: '1 Des', value: 93.8 },
    { label: '4 Des', value: 95.1 },
    { label: '7 Des', value: 91.9 },
    { label: '10 Des', value: 94.4 },
    { label: '13 Des', value: 95.0 },
    { label: '16 Des', value: 93.2 },
    { label: '19 Des', value: 94.6 },
    { label: '21 Des', value: 94.2 },
  ],
  '6B': [
    { label: 'Jul', value: 91.4 },
    { label: 'Agu', value: 92.6 },
    { label: 'Sep', value: 93.1 },
    { label: 'Okt', value: 95.2 },
    { label: 'Nov', value: 94.6 },
    { label: 'Des', value: 94.2 },
  ],
};

export const KOMPOSISI_KEHADIRAN = [
  { label: 'Hadir', value: 86, warna: 'var(--c1)' },
  { label: 'Cuti & izin', value: 7, warna: 'var(--c2)' },
  { label: 'Terlambat', value: 4, warna: 'var(--c3)' },
  { label: 'Tidak hadir', value: 3, warna: 'var(--c4)' },
];

export type BarisCabang = { nama: string; karyawan: number; kehadiran: number; delta: number };

export const KEHADIRAN_CABANG: BarisCabang[] = [
  { nama: 'Jakarta', karyawan: 96, kehadiran: 96.1, delta: 1.2 },
  { nama: 'Bandung', karyawan: 54, kehadiran: 94.8, delta: 0.8 },
  { nama: 'Surabaya', karyawan: 42, kehadiran: 93.2, delta: -0.4 },
  { nama: 'Yogyakarta', karyawan: 28, kehadiran: 92.6, delta: 0.5 },
  { nama: 'Medan', karyawan: 28, kehadiran: 89.4, delta: -1.1 },
];

export type JenisPengajuan = 'Cuti' | 'Izin' | 'Koreksi' | 'Lembur';
export type Pengajuan = {
  id: string;
  karyawanId: string;
  jenis: JenisPengajuan;
  judul: string;
  rincian: string;
  diajukan: string;
};

export const PENGAJUAN: Pengajuan[] = [
  { id: 'P-101', karyawanId: 'VK-007', jenis: 'Cuti', judul: 'Cuti tahunan · 3 hari', rincian: '22–24 Des 2026', diajukan: '18 Des' },
  { id: 'P-102', karyawanId: 'VK-006', jenis: 'Izin', judul: 'Izin keperluan keluarga', rincian: '22 Des 2026 · 1 hari', diajukan: '19 Des' },
  { id: 'P-103', karyawanId: 'VK-008', jenis: 'Koreksi', judul: 'Koreksi absensi pulang', rincian: '19 Des 2026 · lupa tap keluar', diajukan: '20 Des' },
  { id: 'P-104', karyawanId: 'VK-013', jenis: 'Cuti', judul: 'Cuti tahunan · 4 hari', rincian: '28–31 Des 2026', diajukan: '20 Des' },
  { id: 'P-105', karyawanId: 'VK-012', jenis: 'Lembur', judul: 'Lembur akhir pekan', rincian: '20 Des 2026 · 4 jam', diajukan: '20 Des' },
];

export type Notifikasi = {
  id: string;
  judul: string;
  isi: string;
  waktu: string;
  jenis: 'cuti' | 'absen' | 'gaji' | 'orang' | 'laporan' | 'pengingat';
  belumDibaca: boolean;
  href: string;
};

export const NOTIFIKASI: Notifikasi[] = [
  { id: 'N-01', judul: 'Pengajuan cuti baru', isi: 'Nadia Putri mengajukan cuti tahunan untuk 22–24 Des.', waktu: '5 menit lalu', jenis: 'cuti', belumDibaca: true, href: '/kehadiran' },
  { id: 'N-02', judul: '3 absensi perlu koreksi', isi: 'Karyawan cabang Medan belum melengkapi absen pulang.', waktu: '32 menit lalu', jenis: 'absen', belumDibaca: true, href: '/kehadiran' },
  { id: 'N-03', judul: 'Payroll menunggu persetujuan', isi: 'Siklus Desember 2026 siap untuk diverifikasi dan dibayarkan.', waktu: '1 jam lalu', jenis: 'gaji', belumDibaca: true, href: '/penggajian' },
  { id: 'N-04', judul: 'Karyawan baru bergabung', isi: 'Bagas Aditya memulai masa magang di tim Teknologi.', waktu: 'Kemarin, 16.40', jenis: 'orang', belumDibaca: false, href: '/karyawan' },
  { id: 'N-05', judul: 'Laporan bulanan tersedia', isi: 'Rekap kehadiran dan produktivitas November sudah bisa diunduh.', waktu: 'Kemarin, 09.15', jenis: 'laporan', belumDibaca: false, href: '/analitik' },
  { id: 'N-06', judul: 'Pengingat tutup buku absensi', isi: 'Tutup buku absensi Desember dijadwalkan Jumat, 25 Des pukul 17.00.', waktu: 'Sab, 08.00', jenis: 'pengingat', belumDibaca: false, href: '/kehadiran' },
];
