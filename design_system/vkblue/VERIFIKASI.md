# Verifikasi VKBlue Template

Tanggal: 31 Desember 2026. Semua angka berasal dari build production (`npm run build` → `npm run start` port 3010) yang diukur dengan Playwright/Chromium. Data mentah: [`verifikasi/hasil.json`](./verifikasi/hasil.json).

## Perintah yang dijalankan

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck` | Lulus, tanpa galat |
| `npm run lint` | Lulus, tanpa galat/peringatan |
| `npm run test` | 2 berkas, 8 tes lulus (CSV sanitasi, kontras token gelap, font-size ≥12px, aturan CSS) |
| `npm run build` | Sukses, 9 halaman/route dihasilkan |
| `npm run test:e2e` | 15 tes Playwright lulus |
| `npm run axe` | 4 tes axe-core lulus (0 violation): 390 & 1280, tema terang & gelap |

## Pengukuran viewport (`/`, tema terang)

| Lebar | Sidebar desktop | Topbar menu | Logo topbar | Dock | Overflow horizontal | Font terkecil |
| --- | --- | --- | --- | --- | --- | --- |
| 1280 | flex 252px | none | none | none | 0px | 12px |
| 1024 | flex 232px | none | none | none | 0px | 12px |
| 900 | none | grid 42×42 | grid | none | 0px | 12px |
| 761 | none | grid 42×42 | grid | none | 0px | 12px |
| 760 | none | grid 44×44 | grid | flex 64px | 0px | 12px |
| 390 | none | grid 44×44 | grid | flex 64px | 0px | 12px |

Tidak ada overflow horizontal juga pada 320px dan 360px untuk `/`, `/kehadiran`, `/karyawan`, `/penggajian`, `/analitik`, dan `/pengaturan` (tes Playwright).

## Rail sidebar (1280px)

- Setelah menekan **Ciutkan sidebar**: `data-side="ciut"`, lebar sidebar **72px**.
- 6/6 item navigasi memiliki `aria-label` dan `title`; teks label tersembunyi visual, ikon tetap.
- `PemilihRuang` disembunyikan di rail, tetapi tetap muncul di drawer (lebar drawer 297px, `Ruang kerja demo` terlihat).
- Tombol `.topbar-menu` tetap `display: grid` saat rail aktif dan membuka `dialog` "Menu navigasi".
- Cookie `vk-side=ciut` bertahan setelah reload; tombol **Lebarkan sidebar** mengembalikan lebar >200px.

## Target sentuh ≤760px (390px)

| Elemen | Ukuran (lebar × tinggi) |
| --- | --- |
| `.topbar-menu` | 44 × 44 |
| `.ikon-btn.kecil` | 44 × 44 |
| `.paginasi-tombol` | 44 × 44 |
| `.seg button` | 68 × 44 |
| `.cip` | 95 × 44 |
| `.kalender-sel` | 44 × 44 |
| `.pengaturan-tab` | 173 × 44 |
| Item drawer (`.nav-item`) | 280 × 46 |
| `.menu-item` | 254 × 44 |
| `.tombol-kecil` (drawer) | tinggi 44 |
| `.toast-tutup` | 44 × 44 |

## Kontras token gelap

| Token | Nilai | Latar `--inv` | Rasio |
| --- | --- | --- | --- |
| `--invmute` | `#e3edff` | `#0b62e4` | 4.59:1 |
| `--inva` | `#e8f1ff` | `#0b62e4` | 4.76:1 |

Sebelumnya `#d3e2ff` (4.15:1) dan `#d6e8ff` (4.34:1). Tema terang tetap 8.81:1 dan 9.29:1.

## Perilaku yang diuji E2E

- Fokus pindah ke `main#konten` setelah navigasi klien (tidak pada render pertama).
- `PemilihRuang`: panah, Home, End, Escape mengembalikan fokus ke pemicu, hanya satu opsi `tabindex="0"`.
- Palet perintah: Home/End/ArrowDown memperbarui `aria-activedescendant`, Escape menutup dan mengembalikan fokus ke pemicu, semua opsi `tabindex="-1"`.
- Kurangi gerak: toggle Pengaturan → `data-gerak="kurang"`, cookie `vk-gerak=kurang`, `animation-name: none`, tetap aktif setelah reload (dibaca server tanpa kilatan).
- 404: judul `Halaman tidak ditemukan · VKBlue Template`.
- Label select eksplisit (`htmlFor` + `id`) untuk 4 saringan karyawan dan 1 saringan penggajian.
