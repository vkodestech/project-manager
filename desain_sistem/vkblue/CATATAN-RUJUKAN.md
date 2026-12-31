# Rujukan Kode VKBlue

Folder ini berisi salinan **kode acuan VKBlue Template** (`src/`, konfigurasi, dan README asli) tanpa `node_modules`, `.next`, dan lockfile. VKBlue adalah shell resmi proyek ini sejak PRD-UI-UX-REUSE.md v1.1 dan ADR-001 (bagian 20.3). Gunakan sebagai sumber kebenaran tampilan ketika ingin menghasilkan UI yang sama dengan VKBlue.

## Isi

| Berkas/folder | Peran |
|---|---|
| `src/app/globals.css` | Token terang/gelap, reset, utilitas, kerangka (`.shell`, `.side`, `.topbar`), panel. |
| `src/app/komponen.css` | Tombol (`.tombol*`), form, kartu, avatar, badge, tabel. |
| `src/app/overlay.css` | Dialog, bottom sheet, drawer, toast, palet perintah, breakpoint 960/760/600/380. |
| `src/app/dasbor.css` | Gaya khusus halaman Ringkasan (KPI, grafik, antrean). |
| `src/app/halaman.css` | Gaya khusus halaman Analitik, Karyawan, Kehadiran, Penggajian, Pengaturan. |
| `src/app/layout.tsx` | Root layout: tema via cookie `vk-tema`, impor CSS, font Fontsource, `AppShell`. |
| `src/components/app-shell.tsx` | Kerangka aplikasi: sidebar desktop, topbar, rail ciut, dock HP, palet, dialog, toast. |
| `src/components/sidebar.tsx` | Sidebar, pemilih ruang kerja, drawer navigasi HP. |
| `src/components/topbar-panels.tsx` | Panel pemberitahuan, menu profil, konten bantuan. |
| `src/components/ui.tsx` | Logo, Avatar, Kbd, dan primitif UI lain. |
| `src/components/dialog.tsx`, `providers.tsx` | Dialog native, provider tema + toast. |
| `src/components/charts.tsx`, `command-palette.tsx`, `icons.tsx` | Grafik, palet perintah, ikon SVG. |
| `src/app/*/page.tsx`, `konten.tsx`, `ringkasan.tsx`, `not-found.tsx` | Contoh halaman dan pola konten. |
| `src/data/*`, `src/lib/*` | Data demo dan util format (`id-ID`), dismiss, unduh CSV. |
| `README.md` | Dokumentasi asli VKBlue (token, fitur, struktur, lisensi). |
| `LICENSE.md` | Teks MIT untuk VKBlue (salinan dari akar repo). |

## Aturan memakai

1. **Baca `PRD-UI-UX-REUSE.md` v1.1 dan `AUDIT-UI-UX.md` lebih dulu.** Shell resmi adalah shell VKBlue (sidebar 252 px + topbar 56 px, dapat diciutkan menjadi rail ±72 px; drawer + tombol menu ≤ 960 px; dock ≤ 760 px) sebagaimana ditetapkan di PRD bagian 8 dan ADR-001 di bagian 20.3. Kode tidak berada di atas PRD; bila kode dan PRD berbeda, PRD adalah sumber tertinggi setelah lisensi dan PRD produk.
2. **Jangan menyalin data demo, nama, logo, atau teks contoh** (`src/data/*`, `VKBlue Template`, "Nusantara Group", "Ratna Puspitasari") ke proyek tujuan. Salin struktur, token, kelas, dan pola interaksi; ganti identitas dan data.
3. **Jangan menyalin `node_modules`/`.next`.** Folder ini sengaja tanpa keduanya.
4. **Untuk proyek baru:** salin `src/app/globals.css`, `komponen.css`, `overlay.css` (dan `dasbor.css`/`halaman.css` bila perlu) ke proyek tujuan, ganti nama merek/logo, lalu bangun halaman dengan komponen di `src/components/`.
5. **Untuk proyek yang sudah berjalan:** ikuti tahapan retrofit PRD bagian 18; masukkan CSS VKBlue di bawah prefix/namespace atau scoped import agar tidak bocor ke halaman lama.
6. **Lisensi:** VKBlue ditulis sendiri oleh pemilik repo dan dilisensikan MIT — lihat `LICENSE.md` di folder ini dan `../LICENSE.md` di akar repo, serta `../CATATAN-LISENSI.md`. Tidak ada CSS atau aset paket berlisensi yang disalin; bahasa visualnya terinspirasi Gacha/Fairlead/Foldline. Font Funnel Display, Funnel Sans, dan Archivo memakai SIL OFL 1.1 melalui Fontsource. Untuk penggunaan komersial, ganti token dan aset sesuai identitas merek proyek.

## Catatan

- Folder ini adalah salinan rujukan, bukan bagian build aplikasi Gacha (repo Gacha eksternal, tidak ada di repo ini). `next build` di akar repo tidak mengompilasi `desain_sistem/vkblue/` selama `tsconfig.json` proyek mengecualikannya; bila perlu, tambahkan `desain_sistem` ke `exclude` di `tsconfig.json` proyek tujuan.
- Salinan diambil dari `vkblue-template/` di akar repo pada 31 Desember 2026.
