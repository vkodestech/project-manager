# Panduan Desain UI/UX Gacha & VKBlue

Panduan ini menjelaskan cara memakai UI/UX Gacha sebagai acuan untuk proyek lain dan **shell resmi VKBlue** untuk proyek ini. Gacha adalah HRIS berbahasa Indonesia dengan tampilan yang mengacu pada **Fairlead dari Foldline**; Gacha adalah repo eksternal dan tidak ada di repo ini. VKBlue adalah karya orisinal pemilik repo (lisensi MIT) yang ditetapkan sebagai shell resmi lewat [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) v1.1 dan ADR-001 di §20.3. Identitas produk, isi, logo, dan alur kerja tetap milik proyek yang memakai acuan ini.

## 1. Batas penggunaan

Baca [LICENSE.md](../LICENSE.md), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md), dan [vkblue/LICENSE.md](./vkblue/LICENSE.md) sebelum menyalin desain. Untuk proyek ini, gerbang lisensi sudah **TERPENUHI**: VKBlue milik pemegang hak cipta proyek dan berlisensi MIT; tidak ada aset Foldline/Fairlead/Gacha yang dipakai. Rujukan kode ada di [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md); shell resmi mengikuti PRD bagian 8 dan ADR-001, bukan kode sebagai aturan tertinggi.

- **VKBlue (proyek ini):** lisensi MIT; boleh dipakai, diubah, dan didistribusikan dengan mempertahankan pemberitahuan hak cipta. Font Funnel Display/Funnel Sans/Archivo berlisensi SIL OFL 1.1 lewat Fontsource.
- **Foldline/Gacha (proyek lain yang mengadopsi materi Gacha):** akun Foldline Free hanya untuk proyek pribadi dan belajar; pekerjaan komersial, perusahaan, atau klien memerlukan Foldline Premium terverifikasi. Jangan menjual, membagikan, atau menerbitkan ulang paket Gacha/Fairlead sebagai template, source code, kursus, atau koleksi lain.
- Panduan ini menjelaskan pola. Untuk memakai aset atau gaya Fairlead, pastikan proyek tujuan memiliki akses Foldline yang sesuai. Proyek ini tidak memakai aset tersebut.

## 2. Karakter desain

Gacha dan VKBlue memakai gaya kerja yang tenang dan padat data.

- Permukaan utama berupa kartu putih atau abu-abu gelap dengan sudut membulat.
- Satu warna biru menjadi penanda hal penting dan aksi utama.
- Data operasional tampil ringkas dalam kartu, tabel, chip, dan panel bersegmen.
- Status tidak hanya dibedakan dengan warna. Selalu ada ikon atau teks.
- Bahasa antarmuka singkat, biasa, dan berorientasi pada pekerjaan pengguna.
- Tampilan laptop dibuat efisien. Beranda muat dalam satu layar 1280 × 675.
- Tampilan HP dibuat sederhana. Pada lebar 390 px tidak boleh ada gulir horizontal dan target sentuh minimal 44 px.

Hindari gaya dekoratif yang tidak membantu tugas, seperti gradien ramai, bayangan berat, animasi berlebihan, atau banyak warna status yang bersaing.

## 3. Stack acuan

| Bagian | Pilihan VKBlue (shell resmi) |
|---|---|
| Framework | Next.js 16 App Router, React 19, TypeScript ketat |
| Styling | CSS token kustom: `src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`; Tailwind 4 hanya tersedia sebagai lapisan opsional |
| Komponen | Buatan sendiri di `src/components`, tanpa kit komponen siap pakai |
| Kerangka | `src/components/app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx` |
| Font | Archivo, Funnel Display, Funnel Sans melalui Fontsource |
| Ikon | `src/components/icons.tsx` berbasis SVG |
| Grafik | Canvas dan SVG buatan sendiri di `src/components/charts.tsx` |
| Pencarian cepat | `src/components/command-palette.tsx` |
| Dialog dan toast | `src/components/dialog.tsx`, `providers.tsx` |
| Gerak dan fokus | CSS transition, `prefers-reduced-motion`, atribut ARIA |
| Peta dan PWA | Hanya di repo Gacha eksternal (tidak ada di repo ini) |

CSS custom adalah sumber utama gaya; jangan menambah UI kit hanya untuk meniru tampilan ini.

## 4. Fondasi visual

Token berada di `src/app/globals.css` dalam `:root` dan berganti melalui `[data-theme='dark']` pada `<html>`. Gacha memakai namespace `.fl` (repo eksternal); proyek tujuan wajib memakai namespace sendiri atau `:root` yang tidak dicampur dengan `.fl` pada elemen yang sama.

### Warna

| Token | Terang | Gelap | Fungsi |
|---|---|---|---|
| `--bg` | `#EBECEE` | `#08090B` | Latar halaman |
| `--card` | `#FFFFFF` | `#15171A` | Permukaan kartu |
| `--ink` | `#0C0D10` | `#F3F5F8` | Teks utama |
| `--mute` | `#5C6066` | `#989DA6` | Teks sekunder |
| `--line` | `#E3E5E8` | `#26292E` | Garis pemisah |
| `--grid` | `#F1F2F4` | `#1D2024` | Latar isian dan sel |
| `--track` | `#ECEDF0` | `#1F2226` | Jalur dan tombol sekunder |
| `--soft` | `#E5E7EA` | `#282C32` | Permukaan hover/lembut |
| `--blue` | `#0F76FC` | `#1558C8` | Aksen biru |
| `--act` | `#0A6CF0` | `#0B62E4` | Aksi utama |
| `--tint` | `#DCEBFF` | `#14294A` | Latar sorotan biru |
| `--tintink` | `#0A4DAE` | `#8CC2FF` | Teks di atas sorotan |
| `--inv` | `#0C0D10` | `#0B62E4` | Kartu invers |
| `--invink` / `--invmute` | `#F7F8FA` / `#A9AFB9` | `#F7FAFF` / `#D3E2FF` | Teks utama/sekunder di kartu invers |
| `--inva` | `#7AB7FF` | `#D6E8FF` | Aksen di kartu invers |
| `--okbg` / `--okink` | `#DDF3E9` / `#0C6B4B` | `#112E24` / `#84E5BD` | Status berhasil |
| `--warnbg` / `--warnink` | `#F8ECD2` / `#7A5200` | `#2F2614` / `#F4CB7D` | Status peringatan |
| `--badbg` / `--badink` | `#FCE5E2` / `#A8231A` | `#351A18` / `#FFA39A` | Status gagal |

Daftar lengkap token (termasuk `--sky`, `--brand-teks`, `--c1`–`--c4`, `--hm0`–`--hm4`) ada di `src/app/globals.css`. Gunakan token, bukan nilai hex langsung di komponen. Warna status harus tetap terbaca di kedua tema dan disertai ikon atau label.

### Tipografi

| Peran | Token | Ukuran |
|---|---|---|
| Judul | `--title` | 15 px |
| Isi | `--text` | 14 px |
| Kecil | `--small` | 13 px |
| Mungil | `--tiny` | 12 px |

Funnel Display dipakai untuk angka dan judul yang menonjol. Funnel Sans untuk isi dan kontrol. Archivo untuk label dan wordmark. Angka besar memakai fitur tabular agar kolom tidak melompat.

Format Indonesia wajib konsisten: `Rp11.289.857`, `24 Des 2026`, `08.05`.

### Bentuk

- Radius kartu `--r`: 20 px.
- Radius kontrol `--r-kecil`: 12 px; radius elemen dalam `--r-dalam`: 10 px.
- Pil memakai `--r-pil`: 999 px.
- Kontrol utama tinggi 44 px; kartu adalah wadah utama. Hindari terlalu banyak tingkat kartu di dalam kartu.

## 5. Kerangka halaman (shell resmi VKBlue v1.1)

Gunakan satu kerangka dari `AppShell` (`src/components/app-shell.tsx`) dan `IsiSamping` (`src/components/sidebar.tsx`). Shell ini resmi untuk proyek ini berdasarkan PRD v1.1 dan ADR-001; tidak ada header pil tengah atau baris kedua tablet.

- **Desktop ≥ 961 px:** sidebar kiri 252 px (`var(--side-w)`) + topbar 56 px (`var(--top-h)`). Sidebar memuat logo, pemilih ruang kerja, navigasi berbasis peran, dan kartu bantuan. Topbar memuat pencarian cepat, chip periode, tema, pemberitahuan, dan akun.
- **Sidebar dapat diciutkan menjadi rail ikon ±72 px.** State disimpan di cookie `vk-side` dan dibaca di server agar tidak ada kilatan. Tombol toggle memakai `aria-expanded` + `aria-controls`; saat rail aktif, tombol menu topbar tetap tersedia dan setiap item rail memakai `aria-label` + tooltip.
- **Tablet ≤ 960 px:** sidebar desktop hilang; navigasi lewat tombol menu topbar yang membuka drawer `<dialog>` native. 761–960 px **tanpa** dock bawah.
- **HP ≤ 760 px:** dock bawah tetap 64 px dengan 4 item: Ringkasan, Kehadiran, Karyawan, Menu. Untuk proyek ini item dipetakan ke menu proyek (mis. Proyek, Tugas, Anggota, Menu), bukan menu HRIS.
- **Breakpoint CSS:** 960 px (sidebar → drawer), 760 px (dock), 600 px (bottom sheet/palet), 380 px (pemadatan topbar). Uji lebar nyata 1280, 1024, 900, 761, 760, 390 px.
- Menu dipilih berdasarkan peran dan jalur halaman. Item aktif dihitung dari kecocokan prefiks jalur terpanjang, memakai `aria-current="page"` dan penanda visual/biru.
- `Cari` berupa dialog modal yang bisa dibuka dengan `Ctrl+K` atau `/` saat fokus tidak berada di isian.
- Pemberitahuan dan menu akun memakai disclosure/popover dengan `aria-expanded`/`aria-controls`; kontrak fokus penuh ada di PRD §8.3.
- Halaman 403, 404, dan galat berbahasa proyek, berstatus HTTP benar, dan memiliki tepat satu `h1`.

## 6. Pola komponen

Kelas acuan VKBlue ada di `src/app/globals.css`, `komponen.css`, dan `overlay.css`.

### Tombol dan tautan

- `.tombol.tombol-utama` untuk aksi utama, umumnya satu per area.
- `.tombol.tombol-ghost` untuk aksi sekunder; `.tombol-kecil` untuk aksi ringkas tanpa mengorbankan target sentuh.
- `.tautan` untuk tautan teks.
- Beri label kerja yang spesifik, misalnya `Simpan perubahan`, bukan `OK`.
- Saat diproses, cegah klik ganda dan tampilkan status yang sesuai.

### Kartu dan pengelompokan

- `.kartu` untuk satu topik atau satu kelompok data.
- `.page` mengatur irama vertikal halaman; `.page-kepala` untuk judul dan aksi.
- `.seg` untuk pilihan tampilan atau rentang waktu; `.badge` untuk ringkasan status atau filter.
- Kartu yang bisa dibuka memakai pola kartu tertaut, bukan ikon panah dekoratif tanpa aksi.

### Formulir

- Bungkus isian dengan `.form`/`.bidang` agar label dan kontrol rapat.
- Gunakan `.isian` untuk input, textarea, dan select.
- Label harus selalu terlihat. Placeholder hanya contoh, bukan pengganti label.
- Validasi ditampilkan dekat kontrol yang salah dengan `.galat` dan diumumkan ke pembaca layar.
- Gunakan tipe input dan atribut autocomplete yang tepat.
- Tombol simpan berada dekat akhir alur, dengan aksi batal yang jelas.
- Pada layar sempit, susun formulir satu kolom.

### Tabel dan data padat

- Tabel berada di dalam kartu dan memakai `.tabel-gulir` untuk gulir internal.
- Kolom angka rata kanan dan memakai angka tabular bila tersedia.
- Header tetap mudah dikenali dengan `th`/`scope`. Baris dapat menjadi tautan melalui `.baris-klik`.
- Di HP, jangan memaksa seluruh tabel mengecil. Pilih tampilan kartu, kolom prioritas, atau gulir internal yang jelas.
- Sediakan keadaan kosong `.kosong` yang menjelaskan mengapa data kosong dan langkah berikutnya.

### Keadaan sistem

Setiap daftar, formulir, dan panel dinamis perlu memikirkan:

1. Memuat, memakai `.sk`/`.kerangka-*` atau indikator yang tidak melompatkan tata letak.
2. Kosong, memakai `.kosong` dengan penjelasan dan aksi relevan.
3. Gagal, memakai `.form-alert`/`.galat` dengan alasan dan tombol coba lagi.
4. Berhasil, memakai toast `.toast` yang singkat dan tidak menghalangi pekerjaan.
5. Tidak berizin, memakai halaman terbatas yang menjelaskan batas akses.

### Dialog, laci, dan toast

- Gunakan elemen native `<dialog>` (`.dlg`) dengan `aria-labelledby`.
- Fokus masuk ke dialog saat dibuka dan kembali ke pemicu saat ditutup.
- Tombol tutup harus jelas (`aria-label="Tutup dialog"`). Klik latar dan Escape menutup bila aman.
- Aksi merusak meminta konfirmasi yang menyebut akibatnya.
- Toast singkat untuk konfirmasi; kesalahan penting tetap tampil di konteks, bukan hanya hilang sebagai toast.

### Gerak

- Transisi dipakai untuk menjelaskan perubahan keadaan, misalnya item aktif, laci, dan kartu yang membuka halaman.
- Durasi pendek dan tidak menunda aksi.
- Hormati `prefers-reduced-motion: reduce` dan kelas `vk-kurangi-gerak`.
- Jangan membuat animasi dekoratif yang mengalihkan perhatian dari angka dan status kerja.

## 7. UX penulisan dan keputusan

- Mulai dari tugas pengguna. Judul halaman menjawab pekerjaan apa yang sedang dilakukan.
- Gunakan kata sehari-hari: `Belum ada tugas`, `Menunggu tinjauan`, `Coba lagi`.
- Hindari istilah teknis internal di layar.
- Tampilkan ringkasan lebih dulu, lalu detail yang bisa ditelusuri.
- Aksi utama harus jelas. Aksi sekunder tidak boleh bersaing secara visual.
- Status memakai ikon dan teks. Jangan mengandalkan warna saja.
- Informasi penting tidak boleh hanya muncul saat hover.
- Pesan kesalahan menyebut apa yang terjadi dan cara memperbaikinya.

## 8. Aksesibilitas

Ini syarat rilis, bukan tambahan opsional.

- Semua fungsi dapat dipakai dengan keyboard.
- Fokus terlihat jelas di tema terang dan gelap.
- Kontras teks minimal 4,5:1.
- Target sentuh di HP minimal 44 px. Saklar dapat memakai area sentuh tambahan.
- Gunakan elemen semantik: `button` untuk aksi, `a` untuk navigasi, `label` untuk isian.
- Beri nama aksesibel pada tombol ikon, termasuk item rail sidebar dan tombol toggle ciut.
- Gunakan `aria-expanded`, `aria-controls`, `aria-current`, dan atribut ARIA lain hanya sesuai kebutuhan.
- Jangan memindahkan fokus tanpa alasan. Kelola fokus pada dialog, laci, dan menu.
- Teks harus tetap dapat diperbesar tanpa memotong informasi penting.

## 9. Menerapkan ke proyek baru

### Langkah 1. Siapkan izin

Untuk proyek ini, gerbang lisensi sudah terpenuhi lewat [CATATAN-LISENSI.md](./CATATAN-LISENSI.md). Untuk proyek lain yang memakai materi Gacha, pastikan lisensi Foldline dan akses akun sesuai jenis proyek. Jangan menyalin paket Gacha utuh ke repositori publik atau produk jualan.

### Langkah 2. Bawa fondasi

Ambil bagian yang membentuk sistem visual:

1. Import font di root layout (`@fontsource-variable/...`).
2. Token warna, tipografi, dan radius dari `desain_sistem/vkblue/src/app/globals.css`.
3. Kerangka dan komponen dari `src/app/komponen.css` serta `overlay.css`.
4. Komponen dasar: tombol, kartu, isian, medan, tabel, badge, dialog, keadaan kosong, dan toast.
5. Tailwind hanya bila proyek memakainya, sebagai lapisan utilitas di atas token.

Jangan langsung membawa seluruh kelas domain seperti jadwal shift, penggajian, atau bagan struktur. Ambil polanya, lalu buat komponen yang sesuai domain proyek baru.

### Langkah 3. Bangun kerangka

Buat shell VKBlue: sidebar desktop 252 px + topbar 56 px dengan rail ciut ±72 px (cookie `vk-side`, toggle `aria-expanded`/`aria-controls`), drawer di ≤ 960 px lewat tombol menu topbar, dan dock 64 px di ≤ 760 px. Tentukan menu berdasarkan peran pengguna. Pastikan halaman aktif terlihat tanpa JavaScript tambahan yang rapuh.

### Langkah 4. Susun primitif

Bangun primitif sebelum halaman. Setiap primitif memiliki keadaan default, hover, fokus, aktif, nonaktif, memuat, dan galat bila relevan. Gunakan token, bukan warna lepas.

### Langkah 5. Rancang halaman dari tugas utama

Untuk setiap halaman tentukan satu tujuan, satu aksi utama, informasi yang harus terlihat tanpa klik, dan tindak lanjut setelah berhasil. Mulai dari versi laptop dan HP untuk alur yang sama.

### Langkah 6. Uji

Gunakan checklist di bagian berikut. Uji tema terang dan gelap, keyboard, zoom, lebar 390 px, laptop 1280 × 675, keadaan kosong, galat, dan proses yang gagal di tengah jalan.

## 10. Checklist rilis

- [ ] Warna dan radius memakai token, tanpa hex acak di komponen.
- [ ] Tema terang dan gelap sama-sama terbaca.
- [ ] Hanya aksi utama yang paling menonjol dalam satu area.
- [ ] Status memakai ikon atau teks selain warna.
- [ ] Semua isian memiliki label dan pesan galat yang terhubung.
- [ ] Tombol ikon memiliki nama aksesibel.
- [ ] Fokus keyboard terlihat dan urutannya logis.
- [ ] Kontras teks minimal 4,5:1.
- [ ] Target sentuh HP minimal 44 px.
- [ ] Lebar 390 px tidak bergulir horizontal.
- [ ] Beranda inti muat pada 1280 × 675 tanpa gulir halaman.
- [ ] Tabel lebar menggulir di dalam kartu atau berubah menjadi pola HP.
- [ ] Keadaan memuat, kosong, gagal, dan berhasil tersedia.
- [ ] Bahasa singkat, biasa, dan konsisten.
- [ ] Format uang, tanggal, dan jam mengikuti locale proyek.
- [ ] `prefers-reduced-motion` dihormati.
- [ ] Dialog dan laci mengelola fokus dengan benar.
- [ ] Shell VKBlue lulus di 1280, 1024, 900, 761, 760, dan 390 px: rail 72 px, drawer ≤ 960, dock hanya ≤ 760.
- [ ] Lisensi desain dan aset sudah sesuai.

## 11. Prompt singkat untuk AI atau developer lain

Gunakan prompt ini bersama file panduan dan CSS acuan VKBlue:

> Pelajari `PANDUAN-DESAIN.md`, `desain_sistem/vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, dan komponen di `desain_sistem/vkblue/src/components/`. Buat halaman [nama halaman] untuk [jenis pengguna] dengan tugas utama [tugas] di dalam shell VKBlue (sidebar 252 px + topbar 56 px yang dapat diciutkan menjadi rail 72 px di ≥ 961 px; drawer lewat tombol menu di ≤ 960 px; dock 64 px hanya di ≤ 760 px). Ikuti token, tipografi, radius, pola kartu, satu warna aksen biru, bahasa Indonesia yang singkat, tema terang dan gelap, serta target responsif 1280 × 675 dan 390 px. Gunakan komponen yang sudah ada bila cocok. Jangan menambah UI kit. Sertakan keadaan memuat, kosong, gagal, dan berhasil. Pastikan keyboard, fokus, kontras, dan target sentuh 44 px terpenuhi.

## 12. Peta rujukan kode

Semua berkas di bawah relatif terhadap `desain_sistem/vkblue/`. Gacha/Foldline adalah repo eksternal dan tidak ada di repo ini.

| Kebutuhan | Berkas acuan VKBlue |
|---|---|
| Token, reset, utilitas, kerangka | `src/app/globals.css` |
| Tombol, form, kartu, avatar, badge, tabel | `src/app/komponen.css` |
| Dialog, bottom sheet, drawer, toast, palet, breakpoint | `src/app/overlay.css` |
| Gaya halaman Ringkasan | `src/app/dasbor.css` |
| Gaya halaman domain contoh | `src/app/halaman.css` |
| Font, metadata, tema root | `src/app/layout.tsx` |
| Kerangka aplikasi, topbar, dock, palet | `src/components/app-shell.tsx` |
| Sidebar, pemilih ruang kerja, drawer HP | `src/components/sidebar.tsx` |
| Pemberitahuan, menu profil, bantuan | `src/components/topbar-panels.tsx` |
| Logo, Avatar, Kbd, primitif UI | `src/components/ui.tsx` |
| Dialog native | `src/components/dialog.tsx` |
| Tema dan toast | `src/components/providers.tsx` |
| Grafik | `src/components/charts.tsx` |
| Pencarian cepat | `src/components/command-palette.tsx` |
| Ikon SVG | `src/components/icons.tsx` |
| Aturan shell, komponen, dan QA | [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) v1.1 |
| Aturan produk proyek ini | [PRD Aplikasi Project Manager.md](../PRD%20Aplikasi%20Project%20Manager.md) |
| Lisensi | [LICENSE.md](../LICENSE.md), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md) |
| Dokumentasi VKBlue | [vkblue/README.md](./vkblue/README.md), [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md) |
