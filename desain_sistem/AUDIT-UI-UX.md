# Audit UI/UX Gacha

**Tanggal audit:** 31 Desember 2026  
**Objek:** aplikasi Gacha di folder `app_hrd` (Next.js 16 App Router, React 19, TypeScript ketat, Tailwind CSS 4) — **repo Gacha eksternal, tidak ada di repo ini**  
**Jenis:** audit UI/UX dan aksesibilitas berbasis bukti, bukan uji penetrasi atau audit produksi  
**Dokumen terkait:** [PANDUAN-DESAIN.md](./PANDUAN-DESAIN.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md), [PROMPT-UI-UX.md](./PROMPT-UI-UX.md), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md), [LICENSE.md](../LICENSE.md)

> **Catatan cakupan.** Audit ini adalah audit historis repo Gacha eksternal. Semua path kode Gacha yang disebut di sini (`app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md`) berada di repo Gacha eksternal dan **tidak ada di repo ini**; penyebutannya dipertahankan sebagai temuan historis. **VKBlue ditambahkan ke repo ini pada 31 Desember 2026 dan diaudit terpisah** (bukan bagian dari 86 pemuatan Gacha di bawah); temuan F1–F10 tentang Gacha tidak otomatis berlaku untuk VKBlue.

---

## 1. Ringkasan eksekutif

Gacha punya **fondasi UI/UX yang kuat dan konsisten**: karakter visual tenang, padat data, satu aksen biru, tema terang dan gelap yang setara, kerangka aplikasi yang rapi di laptop dan HP, serta komponen buatan sendiri yang sudah memenuhi banyak syarat aksesibilitas. Dari 86 pemuatan halaman, tidak ada error runtime, error konsol, overflow horizontal pada 390 px, isian tanpa label, gambar tanpa teks alternatif, ID ganda, atau `tabindex` positif.

Namun, sistem ini **belum bisa disebut siap ditiru tanpa perbaikan**. Ada dua masalah Tinggi yang langsung terasa oleh pengguna:

1. **Target sentuh 44 px di HP belum menyeluruh.** Tautan baris tabel dan tautan `.taut` masih setinggi 18–37 px di beberapa halaman.
2. **Alur keyboard papan persetujuan sangat mahal.** Memilih kartu pertama lalu mencapai panel keputusan membutuhkan sekitar 99 kali Tab.

Selain itu ada empat temuan Sedang (fokus laci/menu, `h1` yang hilang dan halaman 404 bawaan, hierarki visual serta teks terpotong di persetujuan, dan input tanggal yang bergantung locale browser) dan empat temuan Rendah. Tidak ada temuan Kritis.

**Kesimpulan:** UI/UX Gacha layak menjadi acuan untuk proyek baru maupun proyek yang sudah berjalan, **asalkan** (a) lisensi Foldline diverifikasi, (b) temuan Tinggi dan Sedang pada prioritas P0 diselesaikan lebih dulu atau dijadikan syarat penerimaan di proyek tujuan, dan (c) bagian inti sistem dipisahkan dari kelas dan konten khusus HRIS. Aturan adopsi yang terukur sudah dirumuskan di [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md); prompt siap pakai ada di [PROMPT-UI-UX.md](./PROMPT-UI-UX.md).

### Kematangan menurut dimensi

Penilaian ini adalah sintesis ahli dari bukti audit, bukan skor otomatis.

| Dimensi | Penilaian | Alasan singkat |
|---|---|---|
| Karakter visual dan konsistensi | Kuat | Token, tipografi, radius, dan pola kartu konsisten di tema terang/gelap; tidak ada kompetisi warna yang berarti selain di papan persetujuan. |
| Kerangka dan navigasi | Kuat | Header, pil navigasi laptop, baris navigasi tablet, dan dock HP bekerja sesuai breakpoint; menu mengikuti peran; penanda aktif jelas. |
| Aksesibilitas | Cukup | Fondasi semantik bagus (label, alt, fokus terlihat, dialog native, grafik berlabel), tetapi target sentuh, alur keyboard papan, fokus laci, dan `h1` belum tuntas. |
| Kualitas interaksi | Cukup | Banyak pola bagus (pencarian `Ctrl+K`, dialog native, keadaan kosong/gagal, alternatif drag), tetapi panel detail persetujuan dan laci belum mengelola fokus. |
| Responsif | Kuat pada 360–1366 px; Cukup pada 320 px | 390 px bersih tanpa overflow; 1280 × 675 muat tepat; 320 px memotong menu terakhir di dock. |
| Kesiapan pakai ulang | Cukup | Panduan dan PRD v1.1 sudah memisahkan inti dan domain serta memuat DoD terukur; kesalahan deskripsi navigasi laptop di panduan sudah dikoreksi. VKBlue ditambahkan 31 Des 2026 dan diaudit terpisah. |
| Kinerja | Belum disimpulkan | Hanya diukur di server pengembangan (p50 810 ms, p95 2.103 ms); bukan angka produksi. |
| Kepatuhan lisensi | Terpenuhi untuk proyek ini | VKBlue milik pemegang hak cipta dan berlisensi MIT; gerbang lisensi dinyatakan **TERPENUHI** di [CATATAN-LISENSI.md](./CATATAN-LISENSI.md) (31 Des 2026). Untuk proyek lain yang memakai aset Gacha/Fairlead, lisensi Foldline tetap berlaku dan tidak boleh disimpulkan dari audit ini. |

---

## 2. Metode, cakupan, dan batasan

### Cara pengujian

- Aplikasi dijalankan pada **port 3210** dengan basis data contoh baru (`FOLDER_DATA=/tmp/opencode/audit/data-audit npm run dev -- --port 3210`). Port 3000 sengaja tidak dipakai karena dipakai aplikasi lain.
- Peramban otomatis: Chromium headless melalui Playwright.
- Tangkapan layar, DOM, dan hasil audit dikumpulkan ke `/tmp/opencode/audit/` (`results.json`, `interact.json`, `deep.json`, `ukur.log`, berkas `*.png`).
- Pemeriksaan otomatis memakai **axe-core 4.10.2** dengan tag `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, dan `best-practice`.
- Skrip proyek `skrip/ukur.mjs` juga dijalankan terhadap server audit.
- Pemeriksaan interaksi manual terarah: putaran fokus keyboard, alur laci dan menu akun, pencarian, validasi login, tombol tema, pengurangan gerak, muat font, dan sapuan lebar 320–1366 px.

### Cakupan

**86 pemuatan halaman** = 43 kombinasi rute × peran × viewport, masing-masing diuji di tema terang dan gelap.

| Peran | Viewport | Cakupan |
|---|---|---|
| HRD (`ratna.puspitasari@titiktiba.test`) | Laptop 1280 × 675 | 25 rute |
| HRD | HP 390 × 844 | 6 rute |
| Karyawan (`cecep.hidayat@titiktiba.test`) | HP | 8 rute |
| Karyawan | Laptop | 4 rute |

Rute mencakup beranda, kehadiran (termasuk rekap dan jadwal), persetujuan, karyawan, gaji dan slip, laporan (kehadiran dan PPh 21), pengajuan, pengaturan (pola, libur, cuti, tarif, akun), serta halaman karyawan seperti `/saya`, `/riwayat`, `/slip`, dan `/akun`. Data uji memakai basis data contoh yang di-seed dari nol, sehingga keadaan kosong, isi, dan status campuran dapat diamati.

Sapuan tambahan: 320, 360, 390, 768, 900, 1024, 1280, dan 1366 px; topik khusus di `/persetujuan`, `/kehadiran`, `/kehadiran/jadwal`, `/kehadiran/rekap`, `/karyawan`, `/gaji/17`, `/laporan/kehadiran`, `/laporan/pph21`, `/pengaturan/*`, `/saya`, `/ajukan/baru/cuti`, `/masuk`, serta rute tidak dikenal.

### Batasan

- Pengujian memakai data contoh dan jam uji tetap sekitar Senin, 21 Desember 2026 pukul 07.50 WIB. Tidak ada pengujian dengan data produksi.
- Tidak ada pengujian pembaca layar nyata (NVDA, VoiceOver, TalkBack), kamera HP nyata, Safari, Firefox, atau perangkat sentuh fisik.
- Waktu muat berasal dari server pengembangan, bukan build produksi.
- axe-core tidak dapat memutuskan **5.802** item kontras warna karena teks berada di atas pseudo-element atau latar yang bertumpuk. Tidak adanya pelanggaran kontras terkonfirmasi **bukan** bukti bahwa semuanya lolos 4,5:1.
- Ini bukan audit keamanan, privasi, kebenaran perhitungan gaji, atau kesiapan produksi. Catatan produk terkait tetap ada di `README.md` dan `STATUS.md`.
- Repositori ini bukan repo Git, jadi bukti tidak diikat ke commit tertentu.

---

## 3. Yang sudah bekerja dengan baik

| Kekuatan | Bukti audit |
|---|---|
| Kebersihan runtime | 0 error tugas, 0 error konsol, 0 error halaman pada 86 pemuatan. |
| Disiplin semantik | 0 pelanggaran label axe; 0 isian terdeteksi tanpa label; 0 gambar tanpa `alt`; 0 ID ganda; 0 `tabindex` positif; 0 lompatan tingkat heading. |
| Tema terang dan gelap | Tombol tema mengubah `data-theme`, cookie `tema=gelap`, `aria-checked="true"`, dan latar gelap; kedua tema diuji di semua kombinasi. |
| Fokus keyboard | 14 perhentian Tab pertama semuanya menampilkan garis fokus; dialog pencarian native mengembalikan fokus; Escape menutup laci dan mengembalikan fokus ke pemicu. |
| Gerak | Prefers-reduced-motion menghasilkan transisi 0 detik. |
| Tipografi | Ketiga font (Archivo, Funnel Display, Funnel Sans) termuat. |
| Beranda laptop | Muat tepat di 1280 × 675 pada kedua tema (`scrollWidth = clientWidth = 1280`, `scrollHeight = clientHeight = 675`); juga pas di 1366 × 768 dan 1024 × 675. |
| HP 390 px | Tidak ada gulir horizontal di seluruh halaman yang diuji; konten paling bawah (732 px) masih di atas dock (780 px), jadi tidak tertutup. Tidak ada target di bawah 44 px pada tombol, `.kepingan`, `.tambah`, dan `.baris-link`. |
| Tablet dan laptop | Pada 768 px navigasi turun ke baris sendiri (lebar 720 px); pada 900 dan 1024 px kembali menjadi pil di tengah. |
| Pola kerja yang matang | Papan persetujuan punya panel detail dengan `IsiAju` dan `Putusan`; jadwal shift punya dialog pemilih dan tombol `Pindahkan` sebagai alternatif drag; tabel padat memakai gulir internal dan header lengket; grafik canvas punya `role="img"` dan pegangan slider yang bisa dioperasikan keyboard. |
| Keadaan sistem | Pencarian, laci pemberitahuan, dan halaman terbatas sudah memikirkan memuat, kosong, gagal, dan coba lagi. Login menampilkan kesalahan bahasa Indonesia di dalam halaman, bukan hanya di konsol. |
| Karakter visual | Kartu membulat, satu aksen biru, badge berikon dan berteks, angka tabular, serta ritme halaman yang tenang konsisten di banyak jenis layar. |

---

## 4. Daftar temuan

Severity: **Tinggi** = menghambat tugas atau melanggar syarat rilis yang dinyatakan sendiri; **Sedang** = menurunkan kualitas atau menimbulkan risiko nyata tetapi ada jalan lain; **Rendah** = perbaikan kecil atau utang yang perlu dikelola.

| ID | Severity | Temuan | Area | Bukti utama |
|---|---|---|---|---|
| F1 | **Tinggi** | Target sentuh 44 px di HP belum menyeluruh | `gacha.css:348`, tabel, laporan | 48 tautan baris 34 px di `/kehadiran/rekap`, `/karyawan`, `/gaji/17`, `/pengaturan/akun`; `.taut` 18–37 px di laporan dan `/gaji`. |
| F2 | **Tinggi** | Jalur keyboard papan persetujuan sangat panjang | `persetujuan/papan.tsx`, `putusan.tsx` | 99 kartu berupa tombol nyata sebelum panel detail; dari kartu terpilih perlu 99 Tab untuk mencapai fokus pertama di `.side`. |
| F3 | **Sedang** | Fokus tidak dikelola di laci pemberitahuan dan menu akun | `kepala.tsx` | Fokus tetap di pemicu; 6 Tab keluar dari laci saat laci masih terbuka; pemicu tanpa `aria-controls`; laci akun tanpa peran. |
| F4 | **Sedang** | `h1` hilang di 5 rute dan halaman keadaan; 404 root masih bahasa Inggris | Halaman, `not-found`, `forbidden`, `error` | axe `page-has-heading-one` pada 14 run; `/tidak-ada-halaman` mengembalikan halaman 404 bawaan Next berbahasa Inggris. |
| F5 | **Sedang** | Papan persetujuan: 80 kartu biru solid mendominasi aksi; beberapa subtitle terpotong tanpa alternatif | `gacha.css:118–127`, kartu, daftar | 7 subtitle terpotong di `/persetujuan`; peringatan kontrak di `/karyawan` terpotong; 11 subtitle terpotong di `/gaji/17` HP. |
| F6 | **Sedang** | Input tanggal mengikuti locale browser, bukan format Indonesia | Formulir tanggal | Chrome headless menampilkan `mm/dd/yyyy` di `/ajukan/baru/cuti` dan `12/21/2026` di `/kehadiran`, sementara judul memakai `Senin, 21 Desember 2026`. |
| F7 | **Rendah** | Kolom aksi `<th />` kosong di tabel pengaturan | 4 rute pengaturan | axe `empty-table-header`; `pola/editor.tsx:38`, `cuti/daftar.tsx:18`, dan tabel serupa. |
| F8 | **Rendah** | Dock HP terpotong pada lebar 320 px | `gacha.css:190` | Label `Laporan` terpotong pada HRD karena 6 label tidak muat di nav 292 px dan `overflow: hidden`. |
| F9 | **Rendah** | Teks 10,5–11 px di beberapa tempat | Kalender, chip shift, badge | 17 label 10,5 px di kalender `/riwayat` HP; 35 sublabel 11 px di `/kehadiran/jadwal`; badge notifikasi 11 px. |
| F10 | **Rendah** | Utang token, campuran kelas legacy, dan dokumentasi | `gacha.css` (Gacha eksternal), VKBlue `globals.css`–`halaman.css` (repo ini), dokumen | Latar `body` hardcoded di `gacha.css:2–4` (Gacha eksternal); hex inline di `/saya`; kelas legacy Fairlead masih menumpuk; panduan §5 dulu menyebut navigasi laptop sebagai side rail (sudah dikoreksi). |

---

## 5. Rincian temuan

### F1 — Tinggi: target sentuh 44 px di HP belum menyeluruh

**Bukti.** Aturan target sentuh mobile di `src/app/gacha.css` baris 348 hanya mencakup `.fl .tabel td button`, `.fl .kepingan`, `.fl .tambah`, dan `.fl .baris-link`. Tautan di dalam sel tabel (`td a`) dan tautan teks `.taut` tidak termasuk. Pada sapuan 390 px:

- `/kehadiran/rekap`: 48 tautan baris berukuran sekitar 178 × 34 px.
- `/karyawan`: 48 tautan sekitar 190 × 34 px.
- `/gaji/17`: 48 tautan sekitar 191 × 34 px.
- `/pengaturan/akun`: 50 tautan sekitar 187 × 34 px.
- `/laporan/kehadiran` dan `/laporan/pph21`: banyak `.taut` setinggi 18 px dengan lebar 49–101 px; di `/gaji` juga ada 9 `.taut` setinggi 37 px.

Di desktop, tautan `.taut` setinggi 16 px pada `/gaji`, `/laporan/kehadiran`, dan `/laporan/pph21`; tautan atribusi OpenStreetMap berukuran 85 × 14 px. Komentar di dekat aturan tersebut mengklaim semua tombol mencapai 44 px, padahal cakupannya lebih sempit.

**Dampak.** Melanggar syarat proyek sendiri (“tombol minimal setinggi 44 px” di PRD §11 dan “target sentuh di HP minimal 44 px” di panduan §8). Tautan baris yang hanya 34 px sulit ditekan di HP, terutama untuk pengguna dengan tremor atau layar kecil. Sebagian tautan inline mungkin masuk pengecualian WCAG 2.5.8 (24 px), tetapi aturan 44 px internal tidak memberi pengecualian itu untuk target utama.

**Rekomendasi.**
- Perluas aturan mobile agar mencakup `td a`, `.taut` yang berdiri sendiri, dan tautan baris; jangan menaikkan tautan inline di dalam paragraf dengan cara yang merusak alur teks. Bedakan kelas tautan aksi (target 44 px) dari tautan inline (boleh pengecualian, tetap ≥ 24 px).
- Jadikan 44 px dapat diuji otomatis pada semua `a`, `button`, `[role="button"]`, dan kontrol formulir di 390 px, dengan daftar pengecualian eksplisit untuk tautan di dalam kalimat.
- Perbaiki komentar dan dokumentasi agar sesuai cakupan sebenarnya.

**Berkas acuan:** `src/app/gacha.css` (baris 346–352), halaman daftar dan laporan terkait, `skrip/ukur.mjs`.

---

### F2 — Tinggi: jalur keyboard papan persetujuan sangat panjang

**Bukti.** Di `/persetujuan`, 99 kartu pengajuan dirender sebagai tombol nyata di DOM sebelum panel detail `.side`. Memilih kartu pertama lalu menekan Tab untuk mencapai elemen fokus pertama di panel detail (tautan orang) membutuhkan **99 kali Tab**. Fokus tetap berada di kartu yang dipilih; tidak ada pemindahan fokus ke panel detail atau tombol keputusan. Panel `Putusan` berisi `Setujui` dan `Tolak` memang ada dan bisa dijangkau setelah panel, dan drag hanyalah peningkatan, tetapi jalur keyboard utamanya tidak praktis. Di HP, `scrollIntoView` hanya terjadi saat membuka, bukan saat berpindah pilihan.

**Dampak.** Pengguna keyboard dan pembaca layar harus melewati puluhan kartu yang sudah selesai sebelum mencapai aksi. Ini bertentangan dengan syarat “semua fungsi bisa dipakai dengan keyboard” dan semangat panduan §8 tentang pengelolaan fokus.

**Rekomendasi.**
- Pilihan yang sedang aktif harus bisa memindahkan fokus ke judul panel detail atau langsung ke aksi pertama yang relevan, dengan pengumuman status yang jelas. Sediakan tombol keyboard atau pola roving tabindex sehingga satu pilihan tidak memaksa pengguna melewati semua pilihan lain.
- Alternatif: sediakan aksi `Setujui`/`Tolak` di dalam kartu terpilih, atau panel detail ditempatkan sebelum papan dalam urutan DOM.
- Uji dengan keyboard saja: buka `/persetujuan`, pilih kartu, harus bisa mencapai `Setujui`/`Tolak` dalam ≤ 3 perpindahan fokus.
- Pastikan perubahan yang sama tidak merusak perilaku HP dan drag.

**Berkas acuan:** `src/app/(app)/persetujuan/papan.tsx` (tombol kartu sekitar baris 59–62), `page.tsx`, `putusan.tsx`.

---

### F3 — Sedang: fokus laci pemberitahuan dan menu akun belum dikelola

**Bukti.**
- Tombol `Lonceng` membuka `.laci` dengan `role="region"` dan `aria-label="Pemberitahuan"`. Fokus tetap di tombol pemicu; tidak ada pemeriksaan fokus di dalam laci. Setelah 6 kali Tab, fokus keluar dari laci ke `Akun Ratna Puspitasari` padahal laci masih terbuka. Pemicu tidak memiliki `aria-controls`. Escape menutup laci dan mengembalikan fokus ke pemicu.
- Menu akun memakai `.laci` tanpa peran yang sesuai; fokus tidak dipindahkan ke dalamnya. Isinya 5 item: `Absen dan slip saya`, `Akun`, `Pengaturan`, `Ganti mode terang atau gelap`, dan `Keluar`.
- Dialog pencarian native sudah mengelola fokus dengan benar; masalah ini terbatas pada laci dan menu.

**Dampak.** Pengguna keyboard bisa meninggalkan panel yang masih terbuka tanpa tahu di mana mereka berada; pembaca layar tidak mendapat batas panel yang jelas. Panduan §8 secara eksplisit meminta fokus dikelola pada dialog, laci, dan menu.

**Rekomendasi.**
- Tetapkan pola: jika laci bersifat modal, gunakan `role="dialog"`, `aria-modal="true"`, jebak fokus di dalam, Escape menutup, lalu kembalikan fokus ke pemicu. Jika bukan modal, perlakukan sebagai *disclosure*: pemicu punya `aria-expanded` dan `aria-controls`, fokus masuk ke item pertama saat dibuka lewat keyboard bila sesuai, dan Tab boleh keluar sambil menutup panel.
- Menu akun sebaiknya memakai daftar navigasi berlabel atau `role="menu"` dengan navigasi panah yang konsisten; jangan mencampur keduanya.
- Tambahkan uji otomatis untuk fokus awal, Tab, Escape, dan pengembalian fokus.

**Berkas acuan:** `src/komponen/kepala.tsx` (`pakaiLaci` sekitar baris 64–83, pemicu `Lonceng` sekitar 107–108, menu `Akun` sekitar 148–149).

---

### F4 — Sedang: `h1` hilang dan halaman keadaan belum layak

**Bukti.** axe melaporkan `page-has-heading-one` pada 14 run yang mewakili 5 rute unik:

- `/kehadiran` (kedua viewport dan tema)
- `/kehadiran/rekap` (desktop)
- `/kehadiran/jadwal` (desktop)
- `/saya` (kedua viewport)
- `/pengaturan/tarif` (hanya HP; di desktop `h1` `Pengaturan` berasal dari `MenuPengaturan` yang memakai `sembunyi-hp`, sehingga tersembunyi di HP)

Halaman `(app)/forbidden.tsx`, `(app)/not-found.tsx`, dan `(app)/error.tsx` memakai `.kosong` dengan `b`/`span` tanpa `h1`. Rute tidak dikenal `/tidak-ada-halaman` mengembalikan status 404 tetapi menampilkan halaman bawaan Next berbahasa Inggris (`404 — This page could not be found.`) dengan judul tab `Gacha`, karena `src/app/not-found.tsx` di akar belum ada; `(app)/not-found.tsx` hanya menangkap `notFound()` di dalam grup rute. Halaman “Tidak punya akses” untuk karyawan yang membuka `/kehadiran`, `/gaji`, atau `/pengaturan` tampil ramah, tetapi dikirim dengan HTTP 200 dan tanpa `h1`.

**Dampak.** Struktur heading adalah navigasi utama pembaca layar. Ketiadaan `h1` membuat setiap halaman tidak punya judul yang dapat dituju; halaman 404 berbahasa Inggris merusak konsistensi bahasa dan kepercayaan pengguna. Status 200 untuk halaman terbatas juga menyulitkan pemantauan dan penanganan yang benar.

**Rekomendasi.**
- Pastikan setiap halaman punya tepat satu `h1` yang terlihat, atau `sr-only` bila desain memang tidak menampilkan judul besar. Jangan menyembunyikan `h1` bersama menu di HP.
- Tambahkan `h1` pada halaman forbidden, not-found, dan error; buat `src/app/not-found.tsx` versi Indonesia dan tetapkan status yang benar. Evaluasi apakah halaman terbatas seharusnya 403.
- Tambahkan axe `page-has-heading-one` sebagai gerbang CI untuk semua rute, termasuk rute keadaan.

**Berkas acuan:** halaman terkait, `src/app/not-found.tsx` (belum ada), `src/app/(app)/not-found.tsx`, `forbidden.tsx`, `error.tsx`.

---

### F5 — Sedang: hierarki visual papan persetujuan dan subtitle terpotong

**Bukti.** Di `/persetujuan`, 80 kartu berstatus `Disetujui` diberi isian biru solid (`--s4` `#0A6CF0` dengan teks putih di tema terang; `#62ABFF` dengan teks gelap di tema gelap) melalui pseudo-element `.kartu-aju`. Akibatnya tembok biru besar mendominasi papan, sedangkan kolom `Menunggu` yang justru membutuhkan tindakan tampil abu-abu dan aksi utama `Setujui` di panel detail bersaing dengan 80 bidang biru. Panduan menetapkan satu warna biru untuk hal penting dan aksi utama, serta aksi sekunder tidak boleh bersaing secara visual.

Selain itu, kartu dan baris memotong teks dengan elipsis tanpa `title` atau cara lain untuk membaca isi penuh:

- 7 subtitle di `/persetujuan`, misalnya `28–30 Des 2026, 3 hari k…`.
- Peringatan kontrak di `/karyawan` (`Kontrak kerja habis 10 hari lagi, 3…`) terpotong di desktop; di HP jabatan `Pengembang Aplikasi Senior` juga terpotong.
- 11 subtitle di `/gaji/17` pada HP.

**Dampak.** Warna aksen kehilangan makna karena dipakai untuk 80 item selesai; mata pengguna tertarik ke pekerjaan yang sudah beres. Teks penting (sisa kontrak, ringkasan pengajuan) hilang dan tidak dapat dibaca tanpa membuka halaman lain.

**Rekomendasi.**
- Ganti isian biru untuk status `Disetujui` dengan permukaan netral dan penanda status berikon/berteks (misalnya centang dan label). Sisakan isian biru untuk item terpilih, aksi utama, atau hal yang benar-benar perlu perhatian.
- Untuk subtitle, izinkan membungkus hingga dua baris atau lebarkan kolom; bila tetap dipotong, sediakan `title` dan pastikan informasi kritis (kontrak habis) tidak pernah bergantung pada teks terpotong.
- Uji ulang rasio kontras setelah perubahan warna karena isian lama memakai pseudo-element yang tidak dapat dinilai axe.

**Berkas acuan:** `src/app/gacha.css` (baris 118–127), `persetujuan/papan.tsx`, halaman `/karyawan`, `/gaji/17`.

---

### F6 — Sedang: input tanggal bergantung locale browser

**Bukti.** Di Chrome headless, input tanggal native menampilkan `mm/dd/yyyy` pada `/ajukan/baru/cuti`; input di `/kehadiran` menampilkan `12/21/2026` padahal judul halaman memakai `Senin, 21 Desember 2026`. Semua tanggal yang dikendalikan aplikasi memakai format Indonesia (`24 Des 2026`), tetapi nilai yang terlihat di kontrol tanggal ditentukan locale browser, bukan locale aplikasi.

**Dampak.** Pengguna bisa salah membaca urutan bulan dan tanggal, khususnya pada pengajuan cuti yang sensitif terhadap tanggal. Ini juga membuat tampilan tidak konsisten dengan janji format Indonesia di PRD dan panduan. Dampaknya bervariasi menurut perangkat; pengguna dengan browser berbahasa Inggris paling terdampak.

**Rekomendasi.**
- Tetapkan kebijakan: gunakan input native dengan teks bantu berformat Indonesia yang selalu terlihat di dekatnya, atau bangun kontrol tanggal sendiri yang konsisten dengan token dan keyboard.
- Uji dengan locale browser `en-US` dan `id-ID`; masukkan ke checklist rilis.
- Dokumentasikan perilaku ini untuk proyek baru agar tidak dianggap bug yang hilang sendiri.

**Berkas acuan:** formulir pengajuan, filter tanggal `/kehadiran`, komponen `formulir.tsx`, `kalender.tsx`.

---

### F7 — Rendah: kolom aksi `<th />` kosong

**Bukti.** axe melaporkan `empty-table-header` pada 4 rute × 2 tema: `/pengaturan/pola`, `/pengaturan/libur`, `/pengaturan/cuti`, dan `/pengaturan/akun`. Kolom aksi memakai `<th />` kosong, misalnya `pola/editor.tsx:38` dan `cuti/daftar.tsx:18`, dan pola serupa ada di tabel lain.

**Dampak.** Pembaca layar mengumumkan header kolom tanpa nama, sehingga pengguna tidak tahu kolom itu berisi aksi.

**Rekomendasi.** Isi dengan label tersembunyi `Aksi` (`<span className="sr-only">Aksi</span>` atau `aria-label` yang sesuai). Sematkan aturan yang sama untuk semua tabel di sistem.

---

### F8 — Rendah: dock HP terpotong pada 320 px

**Bukti.** Pada 320 px, dock HRD dengan 6 label tidak muat di lebar nav 292 px; `dockOverflow` terdeteksi dan label `Laporan` terpotong karena `.fl #nav { overflow: hidden }` (`gacha.css:190`). Pada 360 dan 390 px tidak ada masalah. Garis fokus juga berpotensi terpotong oleh `overflow: hidden` yang sama, meskipun di 390 px masih aman.

**Dampak.** WCAG 1.4.10 menetapkan reflow pada 320 px; item menu yang hilang membuat navigasi tidak lengkap di perangkat sangat sempit atau saat zoom 400%. Pengguna juga bisa kehilangan indikator fokus.

**Rekomendasi.** Pada ≤ 360 px, ringkas label (ikon + label pendek), izinkan dock menggulir horizontal dengan penanda, atau pindahkan ke menu `Akun`/lebih banyak. Beri `padding` agar garis fokus tidak terpotong atau gunakan `overflow: visible` dengan pengelolaan tata letak yang aman. Uji juga zoom 400%.

---

### F9 — Rendah: teks 10,5–11 px

**Bukti.** Di bawah token `--tiny` 12 px: 17 label kalender 10,5 px di `/riwayat` HP, 35 sublabel shift 11 px di `/kehadiran/jadwal`, dan badge notifikasi 11 px di navigasi. Di desktop, ukuran kecil ini tidak muncul sebagai masalah utama, tetapi di HP teks 10,5 px sulit dibaca.

**Dampak.** Menurunkan keterbacaan dan tidak konsisten dengan skala tipe yang dinyatakan. WCAG tidak menetapkan ukuran minimum, tetapi teks sekecil ini rapuh terhadap zoom dan cahaya luar.

**Rekomendasi.** Naikkan ke `--tiny` 12 px atau `--small` 13 px; jika ruang sempit, kurangi jumlah informasi yang ditampilkan alih-alih mengecilkan huruf. Tambahkan batas bawah 12 px pada token dan uji otomatis.

---

### F10 — Rendah: utang token, kelas legacy, dan dokumentasi

**Bukti.**
- `gacha.css` baris 2–4 menuliskan warna latar `body` langsung, di luar token.
- Hex inline muncul di `saya/page.tsx:53` (`#0C0D10`), `saya/absen.tsx:159,179` (`#fff`), warna kanvas `peta.tsx`, dan `slip-pdf`.
- `vk-blue.css` (1.071 baris, sekitar 42 KB) masih memuat banyak kelas dashboard Fairlead legacy (hero, side, inv, deals, dan lain-lain) yang bercampur dengan inti sistem. `gacha.css` (366 baris, sekitar 32 KB) menambah pola tabel, formulir, papan, dan HP.
- `PANDUAN-DESAIN.md` §5 baris 93 menyebut navigasi laptop sebagai *side rail* dan area kerja di kanan; kenyataannya navigasi adalah pil di tengah header dengan logo di kiri dan alat di kanan. Koreksi sudah dilakukan pada berkas panduan.
- Dokumentasi yang ada belum membedakan komponen inti dari komponen domain HRIS, belum memberi jalur retrofit untuk proyek yang sudah berjalan, dan belum punya definisi selesai yang terukur.

**Dampak.** Proyek baru berisiko menyalin seluruh CSS domain yang tidak relevan atau justru menyalin sebagian tanpa token yang benar. Proyek lama tidak punya urutan migrasi yang aman. Dokumen yang salah deskripsi menyesatkan agen dan developer.

**Rekomendasi.** Terapkan struktur inti/domain dan aturan token di [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md); migrasikan hex inline ke token; bersihkan kelas legacy setelah tidak ada referensi; jadikan dokumen ini, panduan, dan PRD sumber acuan yang saling tertaut.

---

## 6. Hasil pemeriksaan otomatis

| Pemeriksaan | Hasil |
|---|---|
| Pemuatan halaman | 86 run; 0 error tugas, 0 error konsol, 0 error halaman |
| Overflow horizontal 390 px | 0 halaman |
| Isian tanpa label | 0 pelanggaran axe; 0 isian bermasalah |
| Gambar tanpa `alt` | 0 |
| ID ganda | 0 |
| `tabindex` positif | 0 |
| Lompatan tingkat heading | 0 |
| axe `page-has-heading-one` | 14 run, 5 rute unik (lihat F4) |
| axe `empty-table-header` | 8 run, 4 rute unik (lihat F7) |
| axe `color-contrast` terkonfirmasi | 0 |
| axe `color-contrast` tidak dapat diputuskan | **5.802** item; perlu verifikasi manual (lihat F5) |
| `skrip/ukur.mjs` | 47 temuan; sebagian besar positif palsu karena teks di atas pseudo-element (pil aktif nav, kartu `Disetujui`) dan sudah diperiksa di CSS |
| Muat font | Archivo, Funnel Display, Funnel Sans termuat |
| Prefers-reduced-motion | Transisi 0 detik |
| Putaran fokus 14 Tab pertama | Semua garis fokus terlihat; urutan logis di halaman yang diuji |
| Lebar 320/360/390/768/900/1024/1280/1366 | 320: dock HRD terpotong; 360/390: baik; 768: nav baris sendiri (lebar 720); 900/1024: pil normal |
| Waktu navigasi dev (hangat) | p50 810 ms, p95 2.103 ms, maks 2.568 ms — **server pengembangan**, bukan tolok ukur produksi |
| Validasi login | Validasi native saat kosong; kata sandi salah menampilkan pesan Indonesia tentang kunci setelah 5 percobaan dan tetap di `/masuk` |
| Tema | Cookie `tema=gelap`, `aria-checked="true"`, latar gelap; persistensi bekerja |

**Catatan penting:** hasil “0 pelanggaran kontras” tidak boleh ditulis sebagai “kontras sudah terbukti”. Sebagian besar teks berwarna berada di atas isian pseudo-element yang tidak dapat dihitung axe; verifikasi manual dengan alat kontras atau pengukuran piksel tetap diperlukan, terutama setelah F5 diperbaiki.

---

## 7. Kesiapan sistem untuk dipakai ulang

### Sudah layak dipakai sekarang

- **Proyek pribadi, belajar, atau internal** yang memenuhi lisensi Foldline: token, tema, kerangka, primitif, dan pola halaman di dokumen ini dapat dijadikan acuan.
- **Proyek yang ingin migrasi bertahap:** PRD menyediakan jalur retrofit yang tidak memaksa penulisan ulang serentak.
- **Halaman baru di dalam Gacha:** PRD dan checklist dapat dipakai untuk mencegah utang baru (44 px, `h1`, fokus laci, label aksi).

### Belum boleh dianggap “siap dibagikan sebagai kit”

- Sistem belum dipisahkan menjadi inti portabel dan domain Gacha. Menyalin `vk-blue.css` + `gacha.css` + halaman berarti membawa kelas legacy, gaya khusus HRIS, dan risiko menyalin data atau logo.
- Belum ada gerbang otomatis yang mengunci syarat 44 px, `h1`, fokus, dan kontras.
- Ada cacat yang diketahui pada F1–F4; proyek tujuan harus mewarisi perbaikan, bukan mewarisi cacat. Minimal, perbaikan P0 harus dilakukan di proyek sumber atau dijadikan tugas pertama proyek tujuan dengan kriteria di PRD.
- Kesalahan deskripsi navigasi di panduan sudah dikoreksi, tetapi dokumen lama lain masih tipis.

### Gerbang lisensi

Sebelum menyalin aset atau gaya Fairlead: pastikan akun Foldline Free hanya untuk proyek pribadi/belajar, sedangkan pekerjaan komersial, perusahaan, atau klien memerlukan Foldline Premium. Jangan menjual, membagikan, atau menerbitkan ulang paket ini sebagai template, source code, kursus, atau koleksi. Jangan menyalin paket Gacha utuh, logo Gacha, data contoh, atau data pribadi ke proyek lain. Detail ada di `LICENSE.md`, panduan §1, dan PRD bagian 3.

**Untuk proyek ini (`project-man`):** gerbang lisensi sudah **TERPENUHI** per 31 Desember 2026 dan dicatat di [CATATAN-LISENSI.md](./CATATAN-LISENSI.md) — VKBlue adalah karya orisinal pemilik repo berlisensi MIT, tidak memakai aset Foldline/Fairlead/Gacha. Kewajiban Foldline di atas tetap berlaku untuk proyek lain yang mengadopsi materi Gacha/Fairlead. Audit ini tidak mengaudit VKBlue; VKBlue ditambahkan 31 Desember 2026 dan diaudit terpisah.

---

## 8. Peta jalan perbaikan

Urutan ini juga menjadi urutan prasyarat adopsi. Perbaikan kode aplikasi tidak dilakukan dalam audit ini; daftar ini adalah backlog yang disarankan.

### P0 — sebelum dijadikan acuan rilis atau dipakai proyek klien

| ID | Tindakan | Perkiraan |
|---|---|---|
| F1 | Cakup semua target sentuh mobile dengan 44 px; pisahkan tautan inline; uji otomatis | Kecil–Sedang |
| F2 | Pindahkan fokus ke detail/aksi saat kartu persetujuan dipilih; sediakan jalur ≤ 3 perpindahan fokus | Sedang |
| F3 | Terapkan pola dialog/disclosure untuk laci pemberitahuan dan menu akun; `aria-controls`/`aria-expanded`; uji fokus | Sedang |
| F4 | Tambahkan `h1` di 5 rute dan halaman keadaan; buat 404 root berbahasa Indonesia; tinjau status 403 | Kecil |

### P1 — sebelum sistem dianggap matang untuk direplikasi luas

| ID | Tindakan | Perkiraan |
|---|---|---|
| F5 | Netralkan status `Disetujui`; sisakan biru untuk pilihan/aksi; cegah informasi penting terpotong | Kecil–Sedang |
| F6 | Tetapkan kebijakan input tanggal dan uji locale `en-US`/`id-ID` | Kecil–Sedang |
| F7 | Isi header kolom aksi dengan label tersembunyi | Kecil |
| F10 | Pisahkan inti/domain, hapus hex inline, bersihkan kelas legacy, perbarui peta dokumen | Sedang |

### P2 — perbaikan pengalaman

| ID | Tindakan | Perkiraan |
|---|---|---|
| F8 | Tangani dock 320 px dan garis fokus yang terpotong | Kecil |
| F9 | Naikkan teks di bawah 12 px ke `--tiny` atau lebih besar | Kecil |

### Gerbang setelah perbaikan

1. Jalankan ulang seluruh 86 kombinasi dan axe; target 0 pelanggaran `page-has-heading-one` dan `empty-table-header`.
2. Jalankan uji 44 px di 390 px; harus 0 target non-inline di bawah 44 px.
3. Verifikasi kontras manual pada pil aktif nav, kartu persetujuan, badge, dan tombol; simpan bukti.
4. Uji keyboard: papan persetujuan, laci pemberitahuan, menu akun, pencarian, dialog shift, dan toast.
5. Ukur ulang waktu muat pada build produksi, bukan server pengembangan.
6. Uji 320 px dan zoom 400%.

---

## 9. Kesimpulan

Gacha adalah contoh yang baik dari sistem UI yang **dirancang untuk pekerjaan nyata**, bukan sekadar galeri komponen: padat, tenang, dapat diakses sampai tingkat yang cukup dalam, dan konsisten di dua tema. Yang kurang bukan visi desainnya, melainkan penuntasan sistematis pada beberapa titik (target sentuh, fokus, heading), pemisahan antara inti dan domain, serta alat ukur yang mengunci janji desain.

Karena itu, rekomendasinya bukan “salin semua” atau “jangan pakai sama sekali”, melainkan: **pakai PRD adopsi, mulai dari lisensi dan perbaikan P0, ambil inti tanpa domain, lalu bangun halaman per halaman dengan kriteria selesai yang terukur.**
