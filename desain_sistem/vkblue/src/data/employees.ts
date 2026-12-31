/**
 * Data demo VKBlue Template. Semua nama, angka, dan transaksi bersifat fiktif.
 * Tanggal demo dipatok ke Senin, 21 Desember 2026 agar tampilan konsisten.
 */
export const TANGGAL_DEMO = new Date(2026, 11, 21);
export const HARI_INI_LABEL = 'Senin, 21 Desember 2026';
export const PERIODE_LABEL = 'Desember 2026';

export type StatusKaryawan = 'Aktif' | 'Cuti' | 'Nonaktif';
export type JenisKerja = 'Tetap' | 'Kontrak' | 'Magang';
export type Departemen = 'Operasional' | 'Penjualan' | 'Teknologi' | 'Pemasaran' | 'Keuangan' | 'SDM';
export type Cabang = 'Jakarta' | 'Bandung' | 'Surabaya' | 'Yogyakarta' | 'Medan';

export const DEPARTEMEN: Departemen[] = ['Operasional', 'Penjualan', 'Teknologi', 'Pemasaran', 'Keuangan', 'SDM'];
export const CABANG: Cabang[] = ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta', 'Medan'];
export const JENIS_KERJA: JenisKerja[] = ['Tetap', 'Kontrak', 'Magang'];
export const STATUS_KARYAWAN: StatusKaryawan[] = ['Aktif', 'Cuti', 'Nonaktif'];

export type Karyawan = {
  id: string;
  nama: string;
  email: string;
  posisi: string;
  departemen: Departemen;
  cabang: Cabang;
  jenis: JenisKerja;
  status: StatusKaryawan;
  bergabung: string;
  gaji: number;
  kehadiran: number;
};

export const KARYAWAN: Karyawan[] = [
  { id: 'VK-001', nama: 'Ratna Puspitasari', email: 'ratna.puspitasari@nusantara.co.id', posisi: 'Kepala SDM', departemen: 'SDM', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2019-08-01', gaji: 28_000_000, kehadiran: 98 },
  { id: 'VK-002', nama: 'Dimas Prayoga', email: 'dimas.prayoga@nusantara.co.id', posisi: 'Senior Frontend Engineer', departemen: 'Teknologi', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2021-02-15', gaji: 21_500_000, kehadiran: 96 },
  { id: 'VK-003', nama: 'Siti Rahmawati', email: 'siti.rahmawati@nusantara.co.id', posisi: 'Payroll Specialist', departemen: 'Keuangan', cabang: 'Bandung', jenis: 'Tetap', status: 'Aktif', bergabung: '2020-06-03', gaji: 13_000_000, kehadiran: 97 },
  { id: 'VK-004', nama: 'Asep Kurniadi', email: 'asep.kurniadi@nusantara.co.id', posisi: 'Kepala Cabang', departemen: 'Operasional', cabang: 'Bandung', jenis: 'Tetap', status: 'Aktif', bergabung: '2018-01-22', gaji: 19_500_000, kehadiran: 95 },
  { id: 'VK-005', nama: 'Maya Anggraini', email: 'maya.anggraini@nusantara.co.id', posisi: 'Product Designer', departemen: 'Teknologi', cabang: 'Jakarta', jenis: 'Kontrak', status: 'Aktif', bergabung: '2023-04-10', gaji: 15_500_000, kehadiran: 94 },
  { id: 'VK-006', nama: 'Fajar Nugroho', email: 'fajar.nugroho@nusantara.co.id', posisi: 'Account Executive', departemen: 'Penjualan', cabang: 'Surabaya', jenis: 'Tetap', status: 'Aktif', bergabung: '2022-09-05', gaji: 11_500_000, kehadiran: 91 },
  { id: 'VK-007', nama: 'Nadia Putri', email: 'nadia.putri@nusantara.co.id', posisi: 'People Operations', departemen: 'SDM', cabang: 'Jakarta', jenis: 'Tetap', status: 'Cuti', bergabung: '2022-03-14', gaji: 12_000_000, kehadiran: 96 },
  { id: 'VK-008', nama: 'Rizky Maulana', email: 'rizky.maulana@nusantara.co.id', posisi: 'Backend Engineer', departemen: 'Teknologi', cabang: 'Yogyakarta', jenis: 'Kontrak', status: 'Aktif', bergabung: '2024-01-08', gaji: 17_000_000, kehadiran: 93 },
  { id: 'VK-009', nama: 'Dewi Lestari', email: 'dewi.lestari@nusantara.co.id', posisi: 'Marketing Lead', departemen: 'Pemasaran', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2020-11-02', gaji: 17_500_000, kehadiran: 92 },
  { id: 'VK-010', nama: 'Andi Saputra', email: 'andi.saputra@nusantara.co.id', posisi: 'Customer Success', departemen: 'Operasional', cabang: 'Surabaya', jenis: 'Tetap', status: 'Aktif', bergabung: '2021-07-19', gaji: 10_500_000, kehadiran: 90 },
  { id: 'VK-011', nama: 'Intan Permata', email: 'intan.permata@nusantara.co.id', posisi: 'Finance Analyst', departemen: 'Keuangan', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2023-02-01', gaji: 13_500_000, kehadiran: 97 },
  { id: 'VK-012', nama: 'Bayu Pratama', email: 'bayu.pratama@nusantara.co.id', posisi: 'Warehouse Supervisor', departemen: 'Operasional', cabang: 'Medan', jenis: 'Tetap', status: 'Aktif', bergabung: '2019-05-27', gaji: 9_500_000, kehadiran: 89 },
  { id: 'VK-013', nama: 'Larasati Wibowo', email: 'larasati.wibowo@nusantara.co.id', posisi: 'Content Strategist', departemen: 'Pemasaran', cabang: 'Bandung', jenis: 'Kontrak', status: 'Cuti', bergabung: '2023-08-21', gaji: 10_500_000, kehadiran: 94 },
  { id: 'VK-014', nama: 'Hendra Gunawan', email: 'hendra.gunawan@nusantara.co.id', posisi: 'Sales Manager', departemen: 'Penjualan', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2017-10-12', gaji: 22_500_000, kehadiran: 88 },
  { id: 'VK-015', nama: 'Putri Ayuningtyas', email: 'putri.ayuningtyas@nusantara.co.id', posisi: 'Recruiter', departemen: 'SDM', cabang: 'Yogyakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2022-01-17', gaji: 10_500_000, kehadiran: 95 },
  { id: 'VK-016', nama: 'Galih Ramadhan', email: 'galih.ramadhan@nusantara.co.id', posisi: 'DevOps Engineer', departemen: 'Teknologi', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2021-12-06', gaji: 23_000_000, kehadiran: 96 },
  { id: 'VK-017', nama: 'Nabila Zahra', email: 'nabila.zahra@nusantara.co.id', posisi: 'Social Media Specialist', departemen: 'Pemasaran', cabang: 'Jakarta', jenis: 'Kontrak', status: 'Aktif', bergabung: '2024-06-03', gaji: 8_500_000, kehadiran: 92 },
  { id: 'VK-018', nama: 'Reza Fahlevi', email: 'reza.fahlevi@nusantara.co.id', posisi: 'Branch Supervisor', departemen: 'Operasional', cabang: 'Medan', jenis: 'Tetap', status: 'Aktif', bergabung: '2020-08-11', gaji: 11_000_000, kehadiran: 87 },
  { id: 'VK-019', nama: 'Citra Kirana', email: 'citra.kirana@nusantara.co.id', posisi: 'Tax Accountant', departemen: 'Keuangan', cabang: 'Bandung', jenis: 'Tetap', status: 'Aktif', bergabung: '2022-04-25', gaji: 12_500_000, kehadiran: 98 },
  { id: 'VK-020', nama: 'Yoga Prasetyo', email: 'yoga.prasetyo@nusantara.co.id', posisi: 'QA Engineer', departemen: 'Teknologi', cabang: 'Yogyakarta', jenis: 'Kontrak', status: 'Aktif', bergabung: '2023-11-13', gaji: 14_000_000, kehadiran: 94 },
  { id: 'VK-021', nama: 'Wulan Sari', email: 'wulan.sari@nusantara.co.id', posisi: 'Talent Acquisition', departemen: 'SDM', cabang: 'Surabaya', jenis: 'Tetap', status: 'Aktif', bergabung: '2021-05-31', gaji: 11_000_000, kehadiran: 93 },
  { id: 'VK-022', nama: 'Dedi Kurniawan', email: 'dedi.kurniawan@nusantara.co.id', posisi: 'Sales Executive', departemen: 'Penjualan', cabang: 'Bandung', jenis: 'Kontrak', status: 'Aktif', bergabung: '2024-03-18', gaji: 9_000_000, kehadiran: 86 },
  { id: 'VK-023', nama: 'Rina Marlina', email: 'rina.marlina@nusantara.co.id', posisi: 'Office Manager', departemen: 'Operasional', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2018-09-10', gaji: 12_500_000, kehadiran: 97 },
  { id: 'VK-024', nama: 'Arif Setiawan', email: 'arif.setiawan@nusantara.co.id', posisi: 'UI Engineer', departemen: 'Teknologi', cabang: 'Bandung', jenis: 'Tetap', status: 'Aktif', bergabung: '2022-07-04', gaji: 16_500_000, kehadiran: 95 },
  { id: 'VK-025', nama: 'Fitri Handayani', email: 'fitri.handayani@nusantara.co.id', posisi: 'Payroll Admin', departemen: 'Keuangan', cabang: 'Surabaya', jenis: 'Kontrak', status: 'Cuti', bergabung: '2023-06-12', gaji: 9_500_000, kehadiran: 96 },
  { id: 'VK-026', nama: 'Joko Susilo', email: 'joko.susilo@nusantara.co.id', posisi: 'Fleet Coordinator', departemen: 'Operasional', cabang: 'Yogyakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2019-12-02', gaji: 8_500_000, kehadiran: 88 },
  { id: 'VK-027', nama: 'Melati Kusuma', email: 'melati.kusuma@nusantara.co.id', posisi: 'Brand Manager', departemen: 'Pemasaran', cabang: 'Jakarta', jenis: 'Tetap', status: 'Aktif', bergabung: '2021-03-08', gaji: 18_000_000, kehadiran: 93 },
  { id: 'VK-028', nama: 'Bagas Aditya', email: 'bagas.aditya@nusantara.co.id', posisi: 'Data Analyst', departemen: 'Teknologi', cabang: 'Jakarta', jenis: 'Magang', status: 'Aktif', bergabung: '2025-02-03', gaji: 6_500_000, kehadiran: 91 },
  { id: 'VK-029', nama: 'Taufik Hidayat', email: 'taufik.hidayat@nusantara.co.id', posisi: 'Sales Executive', departemen: 'Penjualan', cabang: 'Medan', jenis: 'Tetap', status: 'Nonaktif', bergabung: '2020-02-17', gaji: 9_500_000, kehadiran: 82 },
  { id: 'VK-030', nama: 'Sari Melinda', email: 'sari.melinda@nusantara.co.id', posisi: 'Admin Operasional', departemen: 'Operasional', cabang: 'Bandung', jenis: 'Kontrak', status: 'Nonaktif', bergabung: '2022-10-10', gaji: 7_500_000, kehadiran: 85 },
];

export const RINGKASAN_ORGANISASI = {
  totalKaryawan: 248,
  karyawanAktif: 248,
  karyawanBaruBulanIni: 12,
  kehadiranHariIni: 94.2,
  terjadwalHariIni: 237,
  hadirHariIni: 223,
  pengajuanMenunggu: 18,
  pengajuanButuhKamu: 6,
  biayaGajiBulanIni: 1_562_000_000,
};
