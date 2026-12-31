# VKBlue Template

Demo template dashboard admin berbahasa Indonesia dengan Next.js App Router, React, TypeScript, dan CSS token kustom. Semua data adalah data contoh di sisi klien — tidak ada backend, database, atau panggilan jaringan.

- **Workspace demo:** Nusantara Group
- **Admin demo:** Ratna Puspitasari — Admin HR
- **Tanggal demo:** Senin, 21 Desember 2026
- **Tema:** terang & gelap, aksen biru, kartu radius 20px
- **Tipografi:** Funnel Display, Funnel Sans, Archivo (dibundel lewat Fontsource)

## Menjalankan

```bash
npm install
npm run dev
```

Buka [http://localhost:3010](http://localhost:3010).

| Perintah | Keterangan |
| --- | --- |
| `npm run dev` | Server pengembangan di port `3010` |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build di port `3010` |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |
| `npm run lint` | ESLint flat config (`next/core-web-vitals` + TypeScript) |
| `npm run test` | Tes unit Vitest (CSV, token kontras, font-size) |
| `npm run test:e2e` | Tes Playwright (rail, responsif, keyboard, target sentuh) |
| `npm run axe` | Smoke audit axe-core 390 & 1280 pada kedua tema |

## Rute

| Rute | Halaman | Isi |
| --- | --- | --- |
| `/` | Ringkasan | KPI, tren kehadiran dengan rentang 7H/30H/6B, komposisi kehadiran, antrean persetujuan interaktif, kehadiran per cabang, ekspor CSV |
| `/analitik` | Analitik | KPI analitik, grafik pertumbuhan tim 6B/12B, komposisi departemen, heatmap kehadiran per jam, cabang perlu perhatian |
| `/karyawan` | Karyawan | Direktori 30 karyawan dengan pencarian, saringan, urutan, paginasi, pilih massal, tambah/ubah karyawan, panel detail, ekspor CSV |
| `/kehadiran` | Kehadiran | Ringkasan absensi harian, log 16 karyawan dengan filter status, koreksi absensi, kalender Desember 2026, jadwal shift, ekspor rekap |
| `/penggajian` | Penggajian | Ringkasan payroll Desember, siklus penggajian, 10 slip karyawan, cek slip, unduh rincian, simulasi pembayaran |
| `/pengaturan` | Pengaturan | Profil perusahaan, tema & pengurangan animasi, token warna, preferensi notifikasi, tim & akses |
| lainnya | 404 | Halaman tidak ditemukan dengan merek VKBlue Template |

## Fitur shell

- Sidebar desktop dengan pemilih ruang kerja dan kartu panduan; dapat diciutkan menjadi rail 72px di viewport ≥961px (cookie `vk-side`, ikon + `aria-label` + `title`, tombol ciut/lebar dengan `aria-expanded`). Tombol hamburger topbar tetap membuka drawer navigasi lebar penuh meski rail aktif.
- Di ≤960px sidebar disembunyikan dan drawer dibuka lewat tombol hamburger; di ≤760px tersedia dock bawah.
- Topbar dengan pencarian cepat, chip periode, tombol tema, panel pemberitahuan, dan menu profil.
- Palet perintah (`Ctrl/⌘ + K` atau `/`) untuk mencari halaman dan karyawan.
- Dock bawah di ponsel: Ringkasan, Kehadiran, Karyawan, Menu.
- Toast, dialog modal, bottom sheet, dan drawer dengan fokus native `<dialog>`.

## Struktur folder

```
vkblue-template/
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx, page.tsx, ringkasan.tsx, not-found.tsx, icon.svg
│  │  ├─ analitik/ karyawan/ kehadiran/ penggajian/ pengaturan/
│  │  └─ globals.css, komponen.css, overlay.css, dasbor.css, halaman.css
│  ├─ components/   # shell, sidebar, topbar, dialog, palet, grafik, UI, ikon
│  ├─ data/         # data contoh: karyawan, absensi, dashboard, analitik, payroll
│  └─ lib/          # format angka/rupiah/tanggal, util dismiss, unduh CSV
├─ e2e/             # Playwright: smoke axe + perilaku rail/keyboard/responsif
├─ scripts/         # hook TypeScript 6 untuk ESLint, skrip pengukuran viewport
├─ verifikasi/      # hasil pengukuran build production (hasil.json)
├─ eslint.config.mjs, playwright.config.ts, vitest.config.ts
├─ next.config.ts
├─ postcss.config.mjs
└─ package.json
```

Catatan tooling: proyek memakai TypeScript 7 (native) untuk `typecheck`, sedangkan `typescript-eslint` masih memerlukan API TS 6; alias devDependency `typescript6` dimuat khusus untuk ESLint melalui `scripts/ts6-hook.mjs`.

## Token desain

Token utama ada di `src/app/globals.css` dan otomatis berganti saat `data-theme="dark"` pada elemen `<html>`.

| Token | Terang | Gelap | Penggunaan |
| --- | --- | --- | --- |
| `--bg` | `#EBECEE` | `#08090B` | Latar halaman |
| `--card` | `#FFFFFF` | `#15171A` | Permukaan kartu & panel |
| `--ink` | `#0C0D10` | `#F3F5F8` | Teks utama |
| `--mute` | `#5C6066` | `#989DA6` | Teks sekunder |
| `--line` | `#E3E5E8` | `#26292E` | Garis & batas |
| `--grid` | `#F1F2F4` | `#1D2024` | Latar lembut, hover, input |
| `--act` | `#0A6CF0` | `#0B62E4` | Tombol & aksen aktif |
| `--blue` | `#0F76FC` | `#1558C8` | Merek biru |
| `--tint` | `#DCEBFF` | `#14294A` | Latar sorotan biru |
| `--tintink` | `#0A4DAE` | `#8CC2FF` | Teks di atas tint |
| `--inv` | `#0C0D10` | `#0B62E4` | Kartu invers (satu per halaman) |
| `--ok` / `--warn` / `--bad` | hijau / kuning / merah | versi terang | Status dengan ikon + label |

Bentuk: `--r: 20px` (kartu), `--r-kecil: 12px` (input), `--r-dalam: 10px`, pil `999px`. Lebar sidebar `252px`, tinggi topbar `56px`.

## Aksesibilitas & responsif

- Target sentuh minimal 44px untuk kontrol mobile (paginasi, segmen, chip, kalender, tab pengaturan, item drawer, toast, tombol ikon kecil, dll.).
- Tidak ada teks CSS di bawah 12px; token gelap `--invmute` dan `--inva` di atas `--inv` memiliki rasio kontras ≥4.5:1.
- Status selalu disertai ikon dan teks, bukan warna saja.
- `prefers-reduced-motion` dihormati; **Kurangi animasi** di Pengaturan berlaku global lewat `data-gerak="kurang"` di `<html>` dan cookie `vk-gerak` yang dibaca di server (tanpa kilatan), sinkron dengan toggle pengaturan.
- Fokus berpindah ke `<main id="konten">` setelah navigasi klien (kecuali render pertama), tanpa merampas fokus dialog/palet. Listbox ruang kerja dan palet perintah mendukung panah/Home/End/Escape dengan roving tabindex atau `aria-activedescendant`.
- Ekspor CSV menetralkan sel berawalan formula (`= + - @ tab CR LF`) dengan prefiks apostrof dan quoting yang benar.
- Dialog memakai `<dialog>` native dengan tombol tutup, `Esc`, dan penguncian gulir.
- Diuji pada 1440×900, 1280×675, dan 390×844 tanpa gulir horizontal halaman; Ringkasan dirancang muat satu layar pada desktop lebar.

## Data demo & penyimpanan

- Seluruh perubahan (tambah/ubah karyawan, persetujuan, koreksi absen, pembayaran gaji, undangan tim) hanya tersimpan di memori dan hilang saat halaman dimuat ulang.
- Tema disimpan di cookie `vk-tema`, lebar sidebar di cookie `vk-side`, dan preferensi **Kurangi animasi** di cookie `vk-gerak` (serta cermin `localStorage` `vkblue:kurangi-gerak`); semuanya dibaca di server agar tidak berkedip.
- Preferensi **Notifikasi email** disimpan di `localStorage` (`vkblue:notif`).
- Tanggal, angka, dan mata uang diformat dengan locale `id-ID`.

## Kustomisasi cepat

1. Ganti nama merek dan logo di `src/components/ui.tsx` (`Logo`) serta `src/app/icon.svg`.
2. Ubah identitas admin/workspace di `src/components/app-shell.tsx` dan `src/components/sidebar.tsx`.
3. Sesuaikan warna, radius, dan font di `src/app/globals.css`.
4. Ganti data contoh di folder `src/data/`.
5. Teks halaman dan aksi ada di `src/app/*/konten.tsx` dan `src/app/ringkasan.tsx`.

## Lisensi & kredit

- VKBlue Template adalah karya orisinal pemilik repo dan dilisensikan **MIT** (tahun 2026, hak cipta "Pemilik project-man"); teks lengkap ada di [`LICENSE.md`](./LICENSE.md) dan [`../LICENSE.md`](../LICENSE.md).
- Kode dan CSS di folder ini ditulis sendiri; tidak menyalin berkas CSS, komponen, atau aset paket desain berlisensi.
- Bahasa visual terinspirasi dari proyek Gacha HRIS (palet biru/netral, kartu radius besar, tipografi Funnel + Archivo) serta rujukan desain Fairlead/Foldline. Tidak ada aset, data, logo, nama, atau teks contoh Gacha di dalam VKBlue; inspirasi hanya pada tataran gaya visual.
- Data demo (`Nusantara Group`, `Ratna Puspitasari`) adalah fiktif milik VKBlue dan tidak boleh dibawa ke proyek tujuan.
- Font Funnel Display, Funnel Sans, dan Archivo dibundel melalui paket Fontsource dengan lisensi SIL Open Font License 1.1.
- Ikon adalah SVG inline buatan sendiri di `src/components/icons.tsx`.

Dibuat sebagai demo template — bukan produk HRIS siap produksi.
