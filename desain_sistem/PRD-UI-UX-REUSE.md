# PRD: Adopsi Sistem UI/UX Gacha untuk Proyek Baru dan Proyek yang Sudah Berjalan

**Versi:** 1.1  
**Tanggal:** 31 Desember 2026  
**Status:** Berlaku sebagai acuan adopsi setelah gerbang lisensi lolos  
**Dokumen terkait:** [AUDIT-UI-UX.md](./AUDIT-UI-UX.md) (bukti audit), [PANDUAN-DESAIN.md](./PANDUAN-DESAIN.md) (ringkasan pola), [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) (prompt siap pakai), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md) (pemenuhan gerbang proyek ini), [LICENSE.md](../LICENSE.md)

---

## 0. Cara memakai dokumen ini

- **Manusia:** baca bagian 1–6, lalu bagian yang sesuai dengan mode adopsi (bagian 17 untuk proyek baru, 18 untuk proyek yang sudah berjalan, 19 untuk definisi selesai). Bagian 7–16 adalah kontrak desain dan mutu yang mengikat.
- **Agen AI atau developer:** baca seluruh dokumen sebelum mengubah kode. Jangan berhenti di rencana. Prompt siap pakai ada di `PROMPT-UI-UX.md`.
- **Kata kunci:** “wajib” berarti syarat penerimaan; “disarankan” boleh disesuaikan dengan konteks; “tidak boleh” adalah larangan keras.

Dokumen ini adalah **PRD untuk mengadopsi sistem UI/UX**, bukan PRD fitur HRIS Gacha. Isi bisnis, data, dan alur kerja tiap proyek tetap ditentukan oleh PRD produk masing-masing.

> **Hubungan dengan kode.** Gacha (repo eksternal) adalah implementasi historis acuan untuk pola umum, bukan batas atas mutu; VKBlue (repo ini) adalah acuan shell resmi yang diadopsi lewat PRD v1.1 dan ADR-001 (§20.3). Beberapa syarat di PRD ini lebih ketat daripada kode Gacha saat audit (lihat F1–F10 di `AUDIT-UI-UX.md`). Bila kode (Gacha maupun VKBlue) bertentangan dengan PRD ini, **PRD yang menang**; perbedaan VKBlue dicatat lewat ADR. Jangan menyalin cacat Gacha ke proyek tujuan.

---

## 1. Ringkasan dan tujuan

Gacha adalah aplikasi HRIS berbahasa Indonesia (repo eksternal) yang mengadopsi gaya Fairlead dari Foldline, lalu menambah pola kerja sendiri: tabel padat, formulir, papan persetujuan, laporan, beranda pribadi di HP, dock bawah, dan tema gelap. Audit menunjukkan fondasi visual dan kerangka yang kuat, dengan sejumlah cacat yang harus dihindari atau diperbaiki saat diadopsi. Untuk proyek ini, shell resmi memakai **VKBlue** (karya orisinal pemilik repo, lisensi MIT): sidebar 252 px + topbar 56 px yang dapat diciutkan menjadi rail ±72 px, drawer di ≤ 960 px, dan dock 64 px di ≤ 760 px (bagian 8, ADR-001).

PRD ini menetapkan:

1. **Apa yang boleh dan tidak boleh dibawa** dari Gacha ke proyek lain, termasuk batas lisensi.
2. **Kontrak desain terukur**: token, tipografi, kerangka, komponen, template halaman, bahasa, aksesibilitas, dan responsivitas.
3. **Cara adopsi** untuk proyek baru, proyek yang sudah berjalan, dan adopsi satu halaman.
4. **Definisi selesai dan bukti** yang harus ada sebelum UI/UX dianggap berhasil diadopsi.

### Tujuan yang dapat diukur

| ID | Tujuan | Ukuran keberhasilan |
|---|---|---|
| T1 | Tampilan terasa satu sistem | 100% halaman dalam cakupan memakai token, kerangka, dan primitif yang sama; tidak ada warna/radius/jarak lepas di komponen. |
| T2 | Dapat dipakai semua orang | 0 pelanggaran axe yang terkonfirmasi pada rute dalam cakupan; 0 target non-inline < 44 px di 390 px; semua alur utama selesai dengan keyboard saja. |
| T3 | Tahan di berbagai layar | 0 gulir horizontal halaman di 390 px dan 320 px; beranda inti muat di 1280 × 675; tidak ada konten tertutup dock. |
| T4 | Cepat dan tenang | Halaman utama tampil < 2 detik pada build produksi di perangkat target; tidak ada pergeseran tata letak saat data dimuat; gerak menghormati `prefers-reduced-motion`. |
| T5 | Aman secara lisensi dan identitas | Bukti lisensi sesuai jenis proyek tercatat (untuk proyek ini: lisensi MIT VKBlue + `CATATAN-LISENSI.md`); tidak ada logo, data, teks, atau halaman domain Gacha yang tersalin. |
| T6 | Bisa dirawat | CSS inti terpisah dari CSS domain; dokumen adopsi dan checklist terisi; perubahan token dicatat. |

### Non-tujuan

- Bukan instruksi menyalin atau menerbitkan ulang paket Gacha, CSS Fairlead, prompt Foldline, atau aset berlisensi.
- Bukan membangun ulang fitur HRIS Gacha (absensi, gaji, cuti, PPh 21) di proyek baru.
- Bukan pengganti PRD produk, riset pengguna, atau desain identitas merek proyek tujuan.
- Bukan penambahan UI kit atau library komponen pihak ketiga untuk “meniru” tampilan.
- Bukan migrasi backend, basis data, autentikasi, atau model bisnis, kecuali perubahan kecil yang diperlukan agar UI dapat diakses.

---

## 2. Latar belakang dan sumber acuan

| Sumber | Isi | Cara memakai |
|---|---|---|
| `AUDIT-UI-UX.md` | Hasil audit 86 pemuatan halaman Gacha, temuan F1–F10, kekuatan, dan peta jalan. | Baca untuk mengetahui kondisi nyata acuan Gacha dan risiko yang harus dihindari. |
| `PANDUAN-DESAIN.md` | Ringkasan karakter, token, kerangka, pola, dan checklist. | Bacaan cepat manusia; jika berbeda dengan PRD ini, PRD menang. |
| `vkblue/README.md`, `vkblue/CATATAN-RUJUKAN.md` | Dokumentasi dan peta berkas shell resmi VKBlue (repo ini). | Acuan implementasi shell resmi dan token. |
| `vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css` | Implementasi token, komponen, kerangka, dan pola VKBlue. | Referensi implementasi shell resmi; jangan salin data demo/identitas. |
| `vkblue/src/components/*` | Komponen buatan sendiri VKBlue (`app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx`, `ui.tsx`, `dialog.tsx`, `providers.tsx`, `charts.tsx`, `command-palette.tsx`, `icons.tsx`). | Referensi perilaku dan aksesibilitas; pisahkan inti dari domain. |
| `PRD Aplikasi Project Manager.md` | PRD produk proyek ini (tujuan, alur, data, izin, NFR). | Sumber aturan produk di bawah lisensi dan di atas PRD ini. |
| Repo Gacha (`app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md` bagian 11–12) | Implementasi dan aturan produk Gacha. **Repo Gacha eksternal — tidak ada di repo ini.** | Hanya contoh historis; jangan dianggap berkas lokal, jangan disalin utuh. |
| `LICENSE.md`, `CATATAN-LISENSI.md`, `vkblue/LICENSE.md` | Lisensi MIT proyek/VKBlue dan catatan pemenuhan gerbang. | Gerbang pertama sebelum pekerjaan teknis. |

**Catatan shell:** shell resmi adalah **shell VKBlue** (sidebar 252 px + topbar 56 px, rail ciut ±72 px; drawer ≤ 960 px; dock ≤ 760 px) sebagaimana ditetapkan di bagian 8 dan ADR-001 di bagian 20.3. Deskripsi Gacha dengan pil navigasi di tengah header dan baris kedua tablet adalah karakteristik repo Gacha eksternal, bukan shell proyek ini. Kode tidak berada di atas PRD; bila kode berbeda dengan PRD, PRD yang berlaku dan perbedaannya dicatat sebagai ADR.

---

## 3. Lisensi dan kepatuhan

Pekerjaan teknis **tidak boleh dimulai** sebelum gerbang lisensi lolos. Lisensi mengikat penggunaan aset, gaya, dan paket; kepatuhan tidak bisa dianggap selesai hanya karena kode ditulis ulang.

### 3.1 Matriks izin Foldline

| Jenis penggunaan | Akun Foldline | Boleh memakai acuan UI/UX Gacha? | Catatan |
|---|---|---|---|
| Proyek pribadi, belajar, eksperimen | Free | Ya, untuk lingkup itu | Jangan dipakai untuk klien atau produk komersial. |
| Produk komersial, pekerjaan perusahaan, proyek klien | Premium | Ya, setelah akses Premium terverifikasi | Simpan bukti jenis akun dan tanggal verifikasi di catatan proyek. |
| Menjual, membagikan, atau menerbitkan ulang paket sebagai template, source code, kursus, atau koleksi | Tidak ada | **Tidak** | Termasuk mengunggah ulang paket Gacha atau CSS Fairlead sebagai “kit siap pakai”. |
| Fork publik proyek komersial berbasis paket ini | Sesuai aturan di atas | Hanya jika Premium dan tidak menerbitkan ulang paket | Bila ragu, minta klarifikasi pemilik lisensi sebelum publikasi. |

### 3.2 Larangan yang selalu berlaku

- Tidak menyalin **logo Gacha** (termasuk lambang Λ), nama produk, atau maskot ke proyek lain.
- Tidak menyalin data contoh, foto karyawan, CSV, NIK, rekening, gaji, atau data pribadi apa pun.
- Tidak menyalin halaman domain HRIS Gacha utuh (gaji, absensi, jadwal shift, persetujuan, laporan PPh 21) sebagai bagian produk lain.
- Tidak menyalin prompt Foldline atau menerbitkannya kembali.
- Tidak menghapus atau menutupi atribusi lisensi yang diwajibkan.

### 3.3 Keluaran gerbang lisensi

Sebelum fase teknis, proyek harus mencatat:

- [ ] Pemilik proyek dan jenis penggunaan (pribadi/belajar, internal, komersial/klien).
- [ ] Jenis akun Foldline dan tanggal verifikasi.
- [ ] Nama file acuan yang akan dipelajari; pernyataan bahwa paket Gacha tidak akan disalin utuh.
- [ ] Rencana logo, nama, dan identitas visual milik proyek sendiri.
- [ ] Jika lisensi tidak jelas: **berhenti dan tanyakan**; jangan lanjut dengan asumsi.

### 3.4 Catatan proyek ini (project-man)

Untuk proyek ini, gerbang §3.3 sudah **TERPENUHI** per 31 Desember 2026 dan dicatat di [CATATAN-LISENSI.md](./CATATAN-LISENSI.md):

- Pemilik proyek adalah pemegang hak cipta VKBlue Template; VKBlue adalah karya orisinal yang berlisensi **MIT** (lihat [LICENSE.md](../LICENSE.md) dan [vkblue/LICENSE.md](./vkblue/LICENSE.md)).
- Proyek ini tidak memakai aset, CSS, halaman, data, logo, atau prompt Foldline/Fairlead/Gacha. Inspirasi hanya pada tataran bahasa visual.
- Font Funnel Display, Funnel Sans, dan Archivo memakai SIL OFL 1.1 melalui Fontsource.
- Syarat Foldline Premium **tidak berlaku** untuk proyek ini, tetapi kewajiban gerbang §3.1–§3.3 tetap berlaku penuh untuk proyek lain yang mengadopsi materi Gacha/Fairlead dari dokumen ini.
- Identitas, logo, dan data proyek mengikuti [PRD Aplikasi Project Manager.md](../PRD%20Aplikasi%20Project%20Manager.md); data demo VKBlue tidak boleh dibawa.

---

## 4. Definisi adopsi dan mode

### 4.1 Apa yang dimaksud “memakai UI/UX ini”

Adopsi dianggap sah bila memenuhi **tiga lapis minimum**:

1. **Fondasi** — token warna, tipografi, radius, spasi, tema terang/gelap, dan font.
2. **Kerangka** — shell VKBlue: sidebar desktop, topbar, rail ciut, drawer, dock, navigasi berbasis peran, pencarian, pemberitahuan, tema, akun, dan perilaku responsif.
3. **Satu irisan vertikal lengkap** — minimal satu alur nyata (daftar → detail → aksi, atau formulir → validasi → berhasil) yang memakai primitif, keadaan sistem, bahasa, dan aksesibilitas sesuai PRD ini.

Halaman lain boleh menyusul bertahap, tetapi tidak boleh ada halaman dalam cakupan rilis yang memakai sistem visual lain tanpa keputusan tertulis.

### 4.2 Mode adopsi

| Mode | Cocok untuk | Cakupan awal | Keluaran minimum |
|---|---|---|---|
| **A. Proyek baru** | Belum ada UI sama sekali | Fondasi + kerangka + seluruh primitif inti + irisan vertikal pertama | Aplikasi berjalan dengan shell lengkap dan satu alur utama lulus DoD. |
| **B. Retrofit penuh** | Aplikasi berjalan yang ingin tampil seragam | Seluruh rute yang menghadap pengguna | Semua rute dimigrasikan bertahap; CSS lama dihapus setelah nol referensi. |
| **C. Retrofit bertahap/pilot** | Aplikasi besar, risiko tinggi, atau ingin uji dulu | 1–2 rute percontohan | Rute percontohan lulus DoD; rencana dan gerbang untuk rute berikutnya disepakati. |
| **D. Satu halaman/komponen** | Perbaikan terarah pada aplikasi lama | Satu halaman atau satu komponen | Halaman/komponen lulus DoD tanpa merusak gaya halaman lain di sekitarnya. |

### 4.3 Prinsip retrofit

- **Audit dulu, ubah kemudian.** Jangan menata ulang halaman sebelum baseline dan inventaris diketahui.
- **Koeksistensi, bukan big bang.** Sistem baru hidup berdampingan di balik namespace dan, bila perlu, flag rute.
- **Satu rute selesai lebih baik daripada lima rute setengah jadi.**
- **Jangan mengubah logika bisnis di PR yang sama** dengan perubahan visual, kecuali perbaikan aksesibilitas yang menuntutnya.
- **Setiap rute harus bisa dikembalikan** ke tampilan lama sampai rute itu dinyatakan selesai.

---

## 5. Peran dan sumber kebenaran

### 5.1 Peran

| Peran | Tanggung jawab |
|---|---|
| Pemilik produk | Menentukan prioritas, cakupan rute, dan menerima risiko. |
| Penanggung jawab lisensi | Memverifikasi Foldline dan mencatat bukti sebelum pekerjaan teknis. |
| Desain/UI | Menyesuaikan token dan pola untuk identitas proyek tanpa keluar dari kontrak. |
| Frontend | Membangun shell, primitif, halaman; memisahkan inti dan domain. |
| QA/aksesibilitas | Menjalankan axe, uji keyboard, kontras manual, viewport, dan bukti. |
| Peninjau | Menolak perubahan yang melanggar larangan lisensi atau DoD. |

Satu orang boleh memegang beberapa peran, tetapi **gerbang lisensi, mutu, dan peninjauan tidak boleh dilewati**.

### 5.2 Urutan sumber kebenaran

Bila terjadi konflik, urutan berikut berlaku dari yang tertinggi:

1. Lisensi dan hukum yang berlaku.
2. PRD produk proyek tujuan (tujuan, alur, data, bahasa).
3. **PRD ini** (kontrak UI/UX dan mutu, termasuk shell VKBlue resmi v1.1 dan ADR-001).
4. `PANDUAN-DESAIN.md` (ringkasan).
5. Implementasi kode (VKBlue sebagai acuan shell resmi yang diadopsi lewat PRD ini; Gacha hanya contoh historis eksternal, bukan perintah). Kode bukan sumber aturan di atas PRD; perbedaan dicatat lewat ADR.

Keputusan yang menyimpang dari PRD harus ditulis sebagai keputusan terbuka di bagian 20 atau ADR proyek, lengkap dengan alasan dan dampaknya. Adopsi shell VKBlue beserta rail 72 px dicatat sebagai ADR-001 di §20.3.

---

## 6. Prinsip desain dan anti-pola

| Prinsip | Artinya dalam pekerjaan | Anti-pola |
|---|---|---|
| **Tenang dan padat data** | Kartu membulat, ritme rapi, informasi penting terlihat tanpa klik. | Dekorasi berlebihan, gradien ramai, bayangan berat, kartu di dalam kartu berkali-kali. |
| **Satu biru untuk hal penting** | Aksen biru menandai aksi utama, pilihan aktif, atau perhatian. | 80 kartu selesai berwarna biru solid; banyak tombol utama bersaing. |
| **Status tidak hanya warna** | Setiap status punya ikon dan/atau teks yang dapat dibaca. | Hijau/merah tanpa label; mengandalkan opacity atau coretan saja. |
| **Tugas lebih dulu** | Judul halaman menjawab pekerjaan pengguna; aksi utama jelas. | Judul teknis internal (“Manajemen entitas”), aksi tersembunyi di menu tiga titik. |
| **Keyboard dan fokus setara** | Semua fungsi selesai tanpa mouse; fokus selalu terlihat dan masuk akal. | Fokus terjebak di pemicu, harus Tab 99 kali, fokus hilang ke luar panel. |
| **HP itu sederhana** | Satu kolom, target ≥ 44 px, tidak ada gulir horizontal, konten tidak tertutup dock. | Tabel yang dipaksa mengecil; tautan 18 px; menu terpotong di 320 px. |
| **Konsisten, bukan menyalin** | Token dan pola sama; identitas, isi, dan domain milik proyek. | Menyalin halaman Gacha utuh; memakai logo atau data Gacha. |
| **Informasi penting tidak tersembunyi** | Teks kritis utuh, terbaca tanpa hover, atau dijelaskan lewat aksesibel. | Peringatan kontrak terpotong elipsis tanpa `title` atau teks alternatif. |
| **Kesalahan membantu** | Pesan menyebut apa yang terjadi dan cara memperbaiki, di dekat penyebab. | “Terjadi kesalahan”, toast hilang untuk kesalahan penting. |
| **Gerak menjelaskan** | Transisi singkat untuk perubahan keadaan; hormati pengurangan gerak. | Animasi dekoratif, skeleton yang melompatkan tata letak. |

---

## 7. Fondasi visual

### 7.1 Arsitektur token

- Semua token berada di bawah namespace sistem (VKBlue memakai `:root` dan `[data-theme='dark']`; Gacha eksternal memakai `.fl`) dan berubah tema melalui `data-theme="dark"`. Proyek tujuan **wajib memakai namespace sendiri** (misalnya `.ds`) atau `:root` yang tidak dicampur dengan `.fl`; jangan mencampur dua sistem token di elemen yang sama.
- Komponen **wajib memakai token semantik** (`var(--card)`, `var(--ink)`, `var(--act)`, dan seterusnya), bukan nilai hex, `rgb()`, atau nama warna langsung di TSX/CSS komponen.
- Pengecualian nilai warna langsung hanya boleh untuk: berkas token itu sendiri; kanvas/PDF yang mengambil warna dari peta token dan didokumentasikan; atau efek transparan yang diturunkan dari token. Setiap pengecualian dicatat.
- `body` dan `color-scheme` mengikuti tema aktif melalui token, bukan warna hardcoded.
- Token **inti** (warna dasar, aksen, status, tipografi, radius, jarak, fokus, dock) tidak boleh diubah per halaman. Token **domain** (misalnya warna khusus segmen bisnis) harus melalui persetujuan desain dan tetap memiliki pasangan terang/gelap.
- Tailwind 4 boleh dipakai untuk lapisan `theme`, `base`, `utilities`, dan pemetaan `@theme inline`, tetapi CSS custom tetap sumber utama. Jangan menambah UI kit.

### 7.2 Token warna

Nilai berikut diambil dari VKBlue `src/app/globals.css` (tabel mengikuti token VKBlue yang dipakai shell resmi). Nama token di proyek tujuan boleh berbeda, tetapi **peran dan pasangan terang/gelapnya wajib dipertahankan** kecuali identitas merek proyek menuntut palet lain; palet baru tetap wajib lolos kontras dan uji buta warna. Daftar otoritatif VKBlue ada di `vkblue/src/app/globals.css` (termasuk `--brand-teks`, `--invline`, `--invsoft`, `--c1`–`--c4`, `--hm0`–`--hm4`, `--okbg`/`--okink`, `--warnbg`/`--warnink`, `--badbg`/`--badink`).

**Permukaan dan teks**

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
| `--thumb` | `#FFFFFF` | `#2F343B` | Penanda pilihan pada segmen |
| `--off` | `#C6CAD1` | `#41464E` | Kontrol nonaktif/rel |
| `--soon` | `#DEE1E5` | `#282B30` | Penanda mendatang |
| `--face` | `#ECECEE` | `#3A3C40` | Latar avatar tanpa foto |

**Aksen biru**

| Token | Terang | Gelap | Fungsi |
|---|---|---|---|
| `--blue` | `#0F76FC` | `#1558C8` | Aksen dan garis fokus terang |
| `--sky` | `#6EB1FF` | `#62ABFF` | Aksen terang di tema gelap, garis fokus gelap |
| `--pale` | `#D3E6FD` | `#17335F` | Biru sangat muda |
| `--onsky` | `#0C0D10` | `#0C0D10` (warisan) | Teks di atas bidang `--sky` |
| `--act` | `#0A6CF0` | `#0B62E4` | Latar aksi utama |
| `--lit` | `#EAF3FF` | `#13233B` | Sorotan lembut |
| `--tint` | `#DCEBFF` | `#14294A` | Latar sorotan biru |
| `--tintink` | `#0A4DAE` | `#8CC2FF` | Teks di atas `--tint` |

**Gradien, skala intensitas, dan blok status**

| Token | Terang | Gelap | Fungsi |
|---|---|---|---|
| `--ga`, `--gz`, `--ga2` | `#8CC1FF`, `#0F76FC`, `#A9CEFF` | `#1B56B8`, `#7DBBFF`, `#1F4C90` | Gradien biru (dari, ke, dari lembut) |
| `--r1`, `--r2`, `--peak` | `#CFE3FC`, `#3A8EFB`, `#12357F` | `#14315C`, `#2A78E4`, `#9CCDFF` | Intensitas rendah–tinggi (peta, heatmap) |
| `--s1` | `#E5E7EB` | `#25282D` | Blok netral paling ringan |
| `--s2` | `#D2D6DD` | `#343840` | Blok netral sedang |
| `--h1` | `#B4D4FF` | `#17417F` | Blok biru muda |
| `--h2` | `#93C2FF` | `#184D9C` | Blok biru sedang |
| `--h3` | `#6EB1FF` | `#1A5DC4` | Blok biru kuat |
| `--s3t` | `#0C0D10` | `#FFFFFF` | Teks di atas blok biru |
| `--s4` | `#0A6CF0` | `#62ABFF` | Blok biru penuh (hati-hati: bukan untuk status selesai massal) |
| `--s4t` | `#FFFFFF` | `#0C0D10` | Teks di atas `--s4` |

**Kartu invers, dock HP, dan permukaan khusus**

| Token | Terang | Gelap | Fungsi |
|---|---|---|---|
| `--inv` | `#0C0D10` | `#0B62E4` | Latar kartu invers (satu kartu menonjol per halaman) |
| `--invink` | `#F7F8FA` | `#F7FAFF` | Teks utama di kartu invers |
| `--invmute` | `#A9AFB9` | `#D3E2FF` | Teks sekunder di kartu invers |
| `--inva` | `#7AB7FF` | `#D6E8FF` | Aksen di kartu invers |
| `--invb` | `#1478FB` | `#FFFFFF` | Aksen kedua di kartu invers |
| `--invoff` | `#32353B` | `#3C83EE` | Elemen redup di kartu invers |
| `--invmiss` | `#575C65` | `#5E9CF3` | Elemen hilang di kartu invers |
| `--invrun` | `#FFFFFF` | `#0C0D10` | Teks/ikon berjalan di kartu invers |
| `--dock` | `#0C0D10` | `#2C3036` | Latar dock bawah HP |
| `--dockmute` | `#B4B9C2` | `#B4B9C2` | Ikon/label tidak aktif di dock |
| `--dockon` | `#0A6CF0` | `#62ABFF` | Penanda item aktif di dock |
| `--dockink` | `#FFFFFF` | `#0C0D10` | Teks di atas penanda aktif dock |

**Token khusus Gacha (repo eksternal, tidak ada di VKBlue):** token `--pale`, `--onsky`, `--lit`, `--ga*`, `--r1`/`--r2`/`--peak`, `--s1`–`--s4t`, `--h1`–`--h3`, dan `--dock*` hanya ada di repo Gacha eksternal. VKBlue memakai `--c1`–`--c4` dan `--hm0`–`--hm4` untuk grafik/heatmap. Proyek ini tidak wajib membawa token khusus Gacha.

**Aturan warna:**

- Status **tidak boleh** dibedakan hanya dengan warna; wajib ada ikon dan/atau teks.
- Biru solid `--s4` tidak boleh dipakai untuk memenuhi papan dengan status selesai. Status selesai memakai permukaan netral dengan ikon/teks; warna aksen disimpan untuk pilihan aktif, aksi utama, atau perhatian.
- Token `--h1`–`--h3` untuk grafik/blok data mengikuti urutan intensitas dan tidak boleh dipakai sebagai status persetujuan tanpa label.
- Semua warna teks wajib memenuhi kontras 4,5:1 (teks normal) dan 3:1 (teks besar) di kedua tema. Bila teks berada di atas pseudo-element, warna latar efektif yang harus diuji adalah warna pseudo-element tersebut.

### 7.3 Tipografi

| Peran | Font | Token | Laptop | HP (≤ 760 px) | Catatan |
|---|---|---|---|---|---|
| Judul halaman/kartu | Funnel Display / Funnel Sans | `--title` | 15 px | 16 px | Heading `h1`/`h2`; bobot 600, tinggi baris ~1,3. |
| Isi | Funnel Sans | `--text` | 14 px | 15 px | Dasar `body`: 400, tinggi baris 1,35. |
| Kecil | Funnel Sans | `--small` | 13 px | 14 px | Metadata, tabel, bantuan. |
| Mungil | Funnel Sans | `--tiny` | 12 px | 13 px | **Batas bawah absolut 12 px.** |
| Angka besar | Funnel Display | `--display` | `clamp(30px, 5.2vh, 44px)` | 34 px | Judul besar/hero; `letter-spacing: -.03em`; angka tabular. |
| Label/logo | Archivo | — | sesuai kebutuhan | sesuai kebutuhan | Lebar/letter-spacing khusus untuk wordmark dan label merek. |

- Nama font mengacu pada Fontsource Variable: `Archivo Variable`, `Funnel Display Variable`, `Funnel Sans Variable`. Proyek boleh memakai sumber font lain yang sah dengan peran sama.
- Angka KPI, uang, dan kolom angka memakai `font-variant-numeric: tabular-nums`.
- Tidak boleh ada teks UI di bawah 12 px. Badge, kalender, dan chip shift wajib memakai `--tiny` minimum.
- Format Indonesia untuk proyek berbahasa Indonesia: uang `Rp11.289.857`, tanggal `24 Des 2026`, jam `08.05`. Proyek dengan locale lain wajib mendefinisikan format setara di PRD produk dan memakainya konsisten, termasuk pada PDF/ekspor.
- Input tanggal native mengikuti locale browser. Proyek wajib memilih kebijakan: (a) input native + teks bantu tanggal berformat proyek yang selalu terlihat, atau (b) kontrol tanggal sendiri. Uji di locale `en-US` dan locale target.

### 7.4 Bentuk, spasi, dan kepadatan

| Token/ukuran | Nilai | Pemakaian |
|---|---|---|
| `--r` | 20 px | Radius kartu, dialog, laci. |
| `--r-dalam` / `--ri` | 10 px | Radius elemen dalam, item daftar, sel. |
| `--r-kecil` | 12 px | Input, select, textarea, kotak pesan. |
| `--r-pil` | 999 px | Tombol pil, chip, lencana, segmen, dock. |
| Radius kepingan | 8–9 px | Kepingan jadwal, kartu papan. |
| `--top-h` | 56 px | Tinggi topbar VKBlue (shell resmi). |
| `--side-w` | 252 px | Lebar sidebar desktop VKBlue; rail ciut ±72 px. |
| Tombol bulat | 42 px (44 px di HP) | `.ikon-btn` VKBlue; target sentuh minimal 44 px di HP. |
| `--gap` | 14 px | Jarak antarkartu dan antarkolom utama. |
| `--pad` | 20 px | Padding kartu; padding horizontal kartu 22 px. |
| Padding halaman | `12px` shell + `.page` `6px 8px 32px` | Kerangka VKBlue `.shell`/`.page`; di HP `.page` memakai padding bawah 108 px untuk dock. |
| Tinggi kontrol | 44 px | Semua isian, tombol aksi, item menu/laci; di HP semua target non-inline. |
| Tinggi kecil | 34 px | Hanya untuk desktop; di HP wajib naik ke 44 px. |
| Tinggi saklar | 26 px + area sentuh | Area sentuh tambahan minimal 44 px di HP. |

- Utamakan pemisah halus (`--line`, `--grid`) dan latar netral daripada bayangan.
- Hindari tiga tingkat kartu bersarang. Satu topik utama = satu kartu.
- Jarak vertikal antarbagian dalam kartu sekitar 18–22 px; jarak elemen dalam formulir 6 px label–kontrol.

### 7.5 Ikon, logo, dan gambar

- Ikon memakai komponen SVG sendiri, ukuran default 18 px, `aria-hidden="true"` bila dekoratif, dan tombol ikon wajib memiliki nama aksesibel (`aria-label` atau teks tersembunyi).
- **Logo proyek tujuan wajib dibuat sendiri.** Jangan memakai logo, nama, atau lambang Gacha. Proyek boleh memakai wordmark teks sederhana dengan font label.
- Gambar informatif wajib memiliki `alt` yang bermakna; avatar tanpa foto memakai inisial dengan latar `--face`.
- Ikon status harus konsisten dengan teks status, bukan hiasan yang bertentangan.
- Grafik dan peta wajib memiliki alternatif tekstual (ringkasan, tabel, atau daftar).

### 7.6 Gerak

- Transisi untuk menjelaskan perubahan keadaan: pil aktif, laci, dialog, kartu, toast. Durasi pendek (sekitar 0,2–0,45 detik), tidak menunda aksi.
- `prefers-reduced-motion: reduce` wajib mematikan animasi dan transisi non-esensial; transisi menjadi 0 detik atau setara.
- Tidak boleh ada animasi berulang tanpa henti yang mengalihkan perhatian dari pekerjaan, kecuali indikator memuat yang halus.
- Jangan memindahkan fokus sebagai efek animasi.

### 7.7 Tema terang dan gelap

- Tema dipilih pengguna dan disimpan (cookie dan/atau `localStorage`); preferensi awal dibaca di server atau sebelum paint untuk mencegah kilatan tema yang salah.
- Saklar tema adalah kontrol tunggal dengan peran `switch`, `aria-checked` yang sesuai, dan label yang menyebut tema saat ini/aksi berikutnya. Di Gacha ukurannya 90 × 48 px; target sentuh minimal 44 × 44 px.
- Kedua tema diuji untuk semua halaman, keadaan, dialog, toast, grafik, papan, dan PDF. Tema gelap bukan inversi otomatis; token gelap sudah ditetapkan.
- `color-scheme: dark` diaktifkan pada tema gelap agar kontrol native (termasuk input tanggal) sesuai.

---

## 8. Kerangka aplikasi (shell)

### 8.1 Anatomi

Shell resmi adalah **shell VKBlue** (`AppShell`, `IsiSamping`, `DialogNavPonsel`) yang ditetapkan lewat PRD v1.1 dan ADR-001 (§20.3):

- **Desktop ≥ 961 px:** `.shell` berupa grid `var(--side-w) minmax(0, 1fr)` (sidebar 252 px + area utama) dengan padding 12 px dan jarak 12 px. **Sidebar** kiri sticky setinggi viewport memuat logo, pemilih ruang kerja, navigasi berbasis peran, dan kartu bantuan. **Topbar** 56 px (`--top-h`) berada di atas area kerja dan memuat pencarian cepat, chip periode, saklar tema, pemberitahuan, dan akun.
- **Sidebar dapat diciutkan menjadi rail ikon ±72 px.** State disimpan di cookie `vk-side` dan dibaca di server sehingga tidak ada kilatan tata letak saat muat. Tombol toggle memiliki `aria-expanded` dan `aria-controls`; saat rail aktif, tombol menu topbar tetap ada, dan setiap item rail memakai `aria-label` + tooltip.
- **Tablet ≤ 960 px:** sidebar desktop disembunyikan; navigasi dibuka lewat tombol menu di topbar sebagai **drawer** `<dialog>` native (fokus masuk, Escape menutup, fokus kembali ke pemicu). Di 761–960 px **tidak ada dock bawah**.
- **HP ≤ 760 px:** navigasi utama memakai **dock bawah tetap** 64 px; topbar memuat logo, pencarian, tema, pemberitahuan, dan akun ringkas.
- **Halaman pengaturan** boleh memakai kolom menu kiri 220 px di desktop; di ≤ 960 px menu menjadi navigasi di atas konten/drawer, bukan pil di header.
- **Tidak ada baris kedua navigasi tablet** ala Gacha dan tidak ada header pil tengah.

### 8.2 Breakpoint

| Rentang | Nama | Perilaku wajib |
|---|---|---|
| ≥ 961 px | Desktop | Sidebar 252 px (atau rail ±72 px) + topbar 56 px; tata letak padat multi-kolom; beranda inti muat di 1280 × 675. |
| 761–960 px | Tablet | Sidebar disembunyikan; navigasi lewat tombol menu topbar + drawer; **tanpa dock**; konten satu kolom; tidak ada gulir horizontal halaman. |
| ≤ 760 px | HP | Dock bawah 64 px berisi 4 item; konten satu kolom; target non-inline ≥ 44 px; tidak ada gulir horizontal halaman di 320 dan 390 px. |

Breakpoint CSS utama VKBlue ada di **960 px** (sidebar → drawer) dan **760 px** (dock); 600 px (bottom sheet/dialog/palet) dan 380 px (pemadatan topbar) adalah breakpoint pendukung. Nilai ini adalah acuan implementasi CSS; pengujian tetap dilakukan pada lebar nyata 1280, 1024, 900, 761, 760, dan 390 px (bagian 14).

### 8.3 Alat header dan sidebar

| Alat | Kontrak wajib |
|---|---|
| **Logo** | Tautan ke beranda dengan nama aksesibel; logo milik proyek sendiri. Di desktop berada di sidebar; di ≤ 960 px tampil di topbar. |
| **Toggle sidebar** | Tombol berlabel aksibel (`aria-label`, `aria-expanded`, `aria-controls`) yang menciutkan sidebar menjadi rail ±72 px dan mengembalikannya; state cookie `vk-side` dibaca server (tanpa kilatan); saat rail, item memakai tooltip + `aria-label`. |
| **Menu topbar** | Tombol menu tampil di ≤ 960 px dan tetap tersedia saat rail aktif; membuka drawer navigasi `<dialog>` native dengan fokus masuk, Escape, dan pengembalian fokus. |
| **Saklar tema** | `role="switch"` dengan `aria-checked` atau tombol dengan label keadaan yang jelas; target ≥ 44 × 44 px; tema tersimpan via cookie `vk-tema` tanpa kilatan; ikon tidak menjadi satu-satunya penanda. |
| **Cari** | Tombol berlabel membuka `<dialog>` native (atau dialog modal setara). Pintasan `Ctrl+K`/`Cmd+K` dan `/` saat fokus tidak di isian. Kombinasi `combobox` + `listbox`; panah atas/bawah, Enter memilih, Escape menutup; fokus kembali ke pemicu. Keadaan hasil kosong dan gagal jelas. |
| **Pemberitahuan** | Tombol bernama aksesibel (termasuk jumlah belum dibaca bila ada) dengan `aria-expanded` + `aria-controls`. Panel memakai **disclosure non-modal** atau **dialog modal** yang dinyatakan; bila disclosure, Tab boleh keluar dan panel menutup. Wajib punya keadaan memuat (skeleton), kosong, gagal + coba lagi. |
| **Akun** | Tombol dengan nama pengguna dan `aria-expanded` + `aria-controls`; panel berupa daftar navigasi berlabel atau `role="menu"` dengan navigasi panah yang konsisten (jangan mencampur). Fokus dikelola sesuai pola panel. Destinasi memuat item akun, pengaturan, ganti tema (di HP), dan keluar. Konfirmasi keluar bila aksinya merusak sesi yang sedang berjalan. |

**Cacat yang tidak boleh diwarisi:** di Gacha (repo eksternal), fokus laci pemberitahuan tetap di pemicu dan Tab dapat keluar dari laci yang masih terbuka; menu akun tidak memiliki peran dan fokus tidak dipindahkan (F3). Proyek tujuan wajib menerapkan kontrak di atas sejak awal, termasuk untuk drawer dan panel VKBlue.

### 8.4 Navigasi utama dan peran

- Menu ditentukan oleh **peran pengguna dan area halaman**. Menu pengelola tidak boleh tampil untuk karyawan biasa.
- Pengguna dengan peran ganda boleh melihat menu sesuai area; jangan mencampur keduanya dalam satu dock tanpa aturan yang jelas.
- Item aktif dihitung dari **kecocokan prefiks jalur terpanjang** dan ditandai `aria-current="page"` serta penanda visual yang kuat (`.nav-item.aktif` / `.dock-item.aktif`).
- Label menu memakai kata kerja/benda sehari-hari sesuai domain proyek, bukan istilah teknis internal.
- Di rail ciut, setiap item tetap memiliki nama aksesibel dan tooltip; menu yang disembunyikan secara visual di HP tidak boleh ikut menyembunyikan `h1` halaman atau informasi penting.

**Contoh pemetaan Gacha (repo eksternal, bukan kewajiban proyek lain):**

| Peran/area | Navigasi desktop Gacha | Navigasi HP Gacha |
|---|---|---|
| Karyawan (halaman pribadi) | — (tidak memakai menu pengelola) | Beranda (`/saya`), Riwayat, Ajukan, Slip, Akun |
| Atasan/HRD/Pimpinan di halaman pengelola | Pil navigasi di header | Enam tujuan yang sama dalam dock; di 320 px wajib diringkas agar muat |

**Pemetaan proyek ini (Aplikasi Project Manager):** dock VKBlue 4 item dipetakan ke menu proyek, bukan HRIS — **Proyek** (daftar proyek), **Board** (papan tugas proyek aktif), **Anggota** (anggota tim), dan **Menu** (membuka drawer berisi navigasi lengkap + akun). Sidebar desktop memuat tujuan yang sama dengan label lengkap.

### 8.5 Dock bawah HP

- Mengikuti VKBlue: tetap di bawah, kiri/kanan 10 px, bawah `max(10px, env(safe-area-inset-bottom))`, tinggi 64 px, padding 5 px, radius 22 px, latar `--card` semi-transparan dengan border `--line` (bukan `--dock` Gacha). Hanya tampil di **≤ 760 px**; di 761–960 px tidak ada dock.
- Berisi **4 item**. Bawaan VKBlue adalah Ringkasan, Kehadiran, Karyawan, dan Menu; untuk proyek ini dipetakan ke menu proyek (Proyek, Board, Anggota, Menu), bukan menu HRIS. Setiap item berupa tautan/tombol dengan tinggi minimal 48 px, ikon, dan label yang terbaca; label wajib ≥ 12 px (perbaiki label 10 px bawaan VKBlue). Penanda aktif memakai `--tint`/`--tintink` atau token setara dengan ikon + teks/aria.
- **Jangan memakai `overflow: hidden` untuk memotong item.** Bila 4 item tidak muat di 320 px, ringkas label atau pindahkan tujuan sekunder ke Menu; tidak boleh ada tujuan yang tidak dapat dijangkau.
- Konten wajib memiliki ruang bawah minimal 108 px sehingga elemen terakhir dan garis fokusnya tidak tertutup. Toast diletakkan di atas dock (bawaan VKBlue `bottom: 84px`).
- Uji: 320, 360, dan 390 px, zoom 400%, fokus keyboard pada item pertama dan terakhir, serta label terpanjang.

**Cacat yang tidak boleh diwarisi:** di Gacha (repo eksternal) dock 320 px memotong label `Laporan` (F8). Proyek dengan tujuan lebih banyak wajib menyelesaikan ini sebelum rilis.

### 8.6 Fokus, navigasi, dan orientasi

- Sediakan tautan “Lewati ke konten utama” menuju `<main id="konten">` sebagai fokus pertama halaman (VKBlue: `.lewati`).
- Setiap halaman memiliki `<header>`, `<nav aria-label="Navigasi utama">`, `<main>`, dan bila relevan `<footer>`.
- Setelah navigasi sisi klien, pindahkan fokus ke `h1` halaman tujuan atau ke `<main>` dan umumkan judul halaman; jangan membiarkan fokus tertinggal di tautan lama. Drawer mobile ditutup saat rute berubah.
- Judul dokumen (`<title>`) unik per halaman dan memuat nama halaman + nama aplikasi.
- Rute yang tidak dikenal, akses ditolak, dan galat wajib memakai bahasa proyek dan berada di dalam kerangka atau halaman keadaan yang layak. **Jangan** membiarkan halaman 404 bawaan framework berbahasa asing muncul ke pengguna.
- Halaman tidak berizin mengembalikan status HTTP yang benar (403) dan tetap menampilkan penjelasan serta jalan kembali; halaman 404 mengembalikan 404.
- Setiap halaman, termasuk halaman keadaan, memiliki **tepat satu `h1`** yang terlihat atau tersedia bagi pembaca layar.

### 8.7 Checklist kerangka

- [ ] Shell VKBlue rapi di 1280 × 675, 1024, 900, 761, 760, dan 390 px: sidebar 252 px + topbar 56 px di ≥ 961 px; drawer lewat tombol menu di ≤ 960 px; dock 64 px hanya di ≤ 760 px.
- [ ] Sidebar dapat diciutkan menjadi rail ±72 px; state cookie `vk-side` tanpa kilatan; toggle `aria-expanded`/`aria-controls`; tombol menu topbar tetap ada saat rail; item rail punya `aria-label` + tooltip.
- [ ] Tidak ada header pil tengah atau baris kedua navigasi tablet.
- [ ] Dock 4 item bekerja di 320, 360, dan 390 px tanpa item terpotong; 761–960 px tanpa dock.
- [ ] Menu sesuai peran; item aktif benar untuk jalur bersarang dan `aria-current` terpasang.
- [ ] Pencarian, pemberitahuan, akun, dan tema memenuhi kontrak fokus di bagian 8.3.
- [ ] Tautan lewati konten ada; fokus setelah navigasi klien terkelola.
- [ ] 404, 403, galat, dan halaman kosong berbahasa proyek dan memiliki `h1`.
- [ ] Tidak ada `h1` yang hilang karena aturan `display: none` mobile.

---

## 9. Komponen

### 9.1 Primitif inti yang wajib tersedia

Komponen berikut adalah **inti portabel**. Nama kelas dan berkas boleh berbeda; kontrak perilaku dan tampilannya wajib setara.

| Komponen | Acuan VKBlue (repo ini) | Kontrak wajib |
|---|---|---|
| Kerangka aplikasi | `app-shell.tsx`, `sidebar.tsx`, `topbar-panels.tsx` | Sidebar 252 px + topbar 56 px, rail ±72 px, drawer ≤ 960 px, dock ≤ 760 px, alat header sesuai bagian 8. |
| Ikon | `icons.tsx` | SVG internal, ukuran konsisten, dekoratif `aria-hidden`, tombol ikon bernama. |
| Tombol | `.tombol`, `.tombol-utama`, `.tombol-ghost`, `.tombol-kecil` | Satu aksi utama per area; label kerja spesifik; keadaan hover, fokus, aktif, nonaktif, memuat (`aria-busy`, cegah klik ganda); target ≥ 44 px di HP. |
| Kartu dan grid | `.kartu`, `.page`, `.bagian` | Wadah utama, radius `--r`, tidak bersarang berlebihan; runtuh satu kolom di HP. |
| Lencana/chip status | `.badge` | Ikon + teks; kontras memadai; tidak hanya warna. |
| Segmen/tab | `.seg` | Pilihan tunggal/banyak yang jelas; `aria-pressed` atau pola tab yang benar; target ≥ 44 px di HP; gulir internal bila panjang. |
| Tabel | `.tabel`, `.tabel-gulir`, `.baris-klik` | Berada di kartu; header bisa dikenali (`scope`), kolom aksi berlabel tersembunyi; gulir internal, bukan gulir halaman; kolom angka rata kanan dan tabular; baris tertaut atau tautan 44 px di HP; keadaan kosong. |
| Formulir | `.form`, `.bidang`, `.isian`, `.galat` | Label terlihat dan terhubung `htmlFor`; bantuan via `aria-describedby`; galat via `aria-invalid` + `role="alert"`; `autocomplete` dan tipe input tepat; tombol simpan dekat akhir, batal jelas; satu kolom di HP; saat memproses `aria-busy` dan nonaktif. |
| Dialog | `dialog.tsx` (`.dlg`, native `<dialog>`) | `aria-labelledby`, tombol tutup bernama, Escape menutup bila aman, klik latar menutup bila aman, fokus masuk dan kembali ke pemicu, fokus terjebak secara native. |
| Laci/panel | `sidebar.tsx` (`DialogNavPonsel`), `topbar-panels.tsx` | Mengikuti pola laci/panel di bagian 8.3; tidak boleh mengandalkan perilaku pemicu tanpa manajemen fokus. |
| Toast | `providers.tsx` (`.toast`) | `role="status"`/`aria-live="polite"`; maksimal 3 terlihat; hilang otomatis sekitar 4,5 detik; tidak menjadi satu-satunya tempat pesan galat penting; tidak menutupi dock; dapat dijeda/disalin bila memuat informasi penting. |
| Keadaan kosong | `.kosong` | Menjelaskan mengapa kosong dan langkah berikutnya; aksi relevan bila ada; memakai `h1` bila seluruh halaman kosong/keadaan. |
| Skeleton | `.sk`, `.kerangka-*` | Memesan ruang setara konten akhir untuk mencegah pergeseran tata letak; `aria-hidden` atau diumumkan “Memuat” sekali secara sopan. |
| Kalender/pemilih tanggal | Input tanggal native (kebijakan 7.3); `kalender.tsx` Gacha hanya repo eksternal | Navigasi keyboard penuh, label hari ini/terpilih, target ≥ 44 px di HP, teks ≥ 12 px; input native mengikuti kebijakan tanggal bagian 7.3. |
| Avatar/foto | `ui.tsx` (`Avatar`) | Inisial bila tidak ada foto; `alt` bermakna bila foto informatif; tidak pernah memuat data pribadi proyek lain. |
| Grafik | `charts.tsx` | Canvas/SVG berperan `role="img"` dengan label/ringkasan tekstual; pegangan slider dapat dioperasikan keyboard (panah, Home/End) dan memiliki nama; alternatif tabel/teks untuk nilai penting. |
| Peta | Hanya repo Gacha eksternal (`peta.tsx`); tidak ada di VKBlue | Daftar lokasi tekstual setara; atribusi terlihat dan dapat dijangkau; kontrol tidak memerangkap fokus; tidak bergantung hanya pada warna pin. |
| Pencarian cepat | `command-palette.tsx` | Kontrak dialog + combobox/listbox bagian 8.3. |

### 9.2 Matriks keadaan komponen

Setiap komponen interaktif wajib mendefinisikan keadaan yang relevan:

| Keadaan | Syarat |
|---|---|
| Default | Dapat dikenali fungsinya; kontras dan label jelas. |
| Hover | Perubahan halus dan tidak menggeser tata letak; bukan satu-satunya penanda. |
| Fokus | `:focus-visible` terlihat: garis 2,5 px solid `--blue` (tema gelap `--sky`), offset 3 px; tidak terpotong `overflow: hidden`; kontras indikator ≥ 3:1 terhadap latar. |
| Aktif/terpilih | `aria-pressed`, `aria-selected`, `aria-current`, atau `aria-checked` sesuai pola; penanda visual + nonvisual. |
| Nonaktif | Tidak dapat difokuskan atau diaktifkan; alasan tersedia bila perlu; opacity bukan satu-satunya pembeda. |
| Memuat | Menjaga tata letak; `aria-busy`; mencegah klik ganda; skeleton/indikator dapat diumumkan. |
| Galat | Dekat kontrol atau di konteks; teks menjelaskan masalah dan perbaikan; terhubung dengan `aria-describedby`/`role="alert"`. |
| Kosong | Penjelasan + langkah berikutnya; tidak ada tabel kosong tanpa pesan. |
| Berhasil | Umpan balik singkat (toast/status inline) yang tidak menghalangi pekerjaan berikutnya. |

### 9.3 Komponen inti vs domain

| Kategori | Boleh dibawa ke proyek lain | Contoh |
|---|---|---|
| **Inti portabel** | Ya, sebagai pola dan kode yang sudah dilepas dari domain setelah lisensi sesuai. | Token, kerangka, tombol, kartu, formulir, dialog, toast, tabel, pencarian, tema, kalender, grafik, peta. |
| **Pola yang diadaptasi** | Ya, setelah dipisahkan dari logika HRIS. | Papan status/kartu progres, laporan dengan filter, halaman pengaturan, slip/PDF, lencana status. |
| **Domain Gacha** | **Tidak boleh disalin utuh**; bangun sendiri sesuai domain proyek. | Halaman dan logika absensi, shift, cuti, lembur, klaim, kasbon, gaji, PPh 21, bagan struktur, data karyawan. |
| **Identitas dan data** | **Tidak boleh.** | Logo Gacha, nama, maskot, foto, CSV, data uji, teks domain, prompt Foldline. |
| **Kelas legacy** | Jangan disalin. | Kelas dashboard Fairlead lama di `vk-blue.css` (repo Gacha eksternal, tidak ada di repo ini) yang tidak dipakai inti. |

### 9.4 Komponen yang tidak ada di Gacha

Proyek baru mungkin membutuhkan paginasi, pengurutan tabel, dropdown aksi, tooltip, unggah berkas, formulir bertahap, pemilih tanggal khusus, atau editor teks. Itu wajar. Syaratnya:

- Bangun dari prinsip dan token yang sama, **tanpa UI kit baru**.
- Penuhi kontrak aksesibilitas yang setara: nama, peran, keyboard, fokus, target 44 px di HP, tema gelap, pengurangan gerak.
- Tambahkan komponen tersebut ke katalog proyek dan catat di dokumen adopsi.

---

## 10. Template halaman

Template adalah susunan pola, bukan file yang disalin. Setiap halaman dalam cakupan wajib dapat dipetakan ke salah satu template (atau kombinasi yang dinyatakan).

### 10.1 Dasbor / beranda

- **Tujuan:** menjawab “apa yang perlu saya ketahui dan lakukan sekarang” dalam sekali pandang.
- **Laptop:** ringkasan/hero berisi angka utama dan satu kartu menonjol, deretan KPI, grafik tren dengan pegangan rentang, daftar aktivitas atau tindakan. Beranda inti wajib muat pada 1280 × 675 tanpa gulir halaman.
- **HP:** susun ulang menjadi satu kolom; kartu terpenting di atas; jangan mengecilkan grafik hingga tak terbaca. Di HP, beranda pribadi boleh mengikuti template 10.6.
- **Wajib:** satu aksi utama yang jelas per area; grafik berlabel dan punya ringkasan teks; skeleton menjaga ukuran; data kosong punya penjelasan dan tautan tindakan.
- **Anti-pola:** lima tombol biru bersaing; grafik tanpa angka/legenda; kartu yang melompat saat data datang.

### 10.2 Daftar + detail

- **Tujuan:** menemukan satu item, memeriksa ringkasan, lalu membuka detail atau melakukan aksi.
- **Laptop:** tabel padat di dalam kartu dengan header lengket dan gulir internal; panel detail (`.side`) menampilkan ringkasan item terpilih, status, dan aksi; keadaan awal panel kosong harus menjelaskan cara memilih item.
- **HP:** pilih pola kartu/kolom prioritas atau gulir internal yang jelas; detail menjadi halaman/sheet terpisah; target sentuh baris dan tautan minimal 44 px.
- **Wajib:** kolom aksi berheader tersembunyi; baris terpilih ditandai visual dan `aria-selected`; setelah memilih item, fokus dapat mencapai detail/aksi dalam ≤ 3 perpindahan; pencarian/filter punya label dan dapat direset.
- **Anti-pola:** seluruh tabel mengecil sampai huruf 10 px; tautan baris 34 px; detail hanya berubah tanpa pengumuman dan fokus tetap di baris; header kolom kosong.

### 10.3 Papan persetujuan / papan status

- **Tujuan:** melihat antrean berdasarkan tahap, memilih item, dan memutuskan dengan cepat dan aman.
- **Laptop:** kolom tahap dengan judul dan jumlah; kartu ringkas; panel detail dengan isi pengajuan dan putusan (`Setujui`, `Tolak`, tindakan lain) yang jelas.
- **HP:** tampilkan papan dalam pola yang tetap dapat digunakan (kolom bergulir horizontal dengan penanda, atau tampilan daftar per tahap) beserta panel detail yang dapat dijangkau.
- **Wajib:** status selesai memakai permukaan netral + ikon/teks, bukan isian biru solid; pilihan aktif memakai aksen; jalur keyboard untuk memilih kartu lalu mencapai aksi ≤ 3 perpindahan fokus; drag (bila ada) selalu punya alternatif tombol/dialog; alasan penolakan terlihat dan terhubung ke validasi; jumlah dan status diumumkan.
- **Anti-pola:** 80 kartu biru mendominasi papan; kartu hanya bisa dioperasikan drag; ringkasan penting terpotong elipsis tanpa cara lain; warna progres menjadi satu-satunya pembeda tahap.

### 10.4 Laporan

- **Tujuan:** memeriksa data agregat, memfilter periode, dan mengekspor.
- **Laptop:** baris filter (tanggal, rentang, segmen) + tombol ekspor; tabel laporan padat dengan gulir internal, kolom pertama lengket, angka rata kanan tabular; total di kaki tabel.
- **HP:** kolom prioritas atau kartu ringkasan; tabel lebar bergulir di dalam kartu; ekspor tetap dapat dijangkau; tautan `.taut` di dalam laporan memakai target ≥ 44 px bila berdiri sendiri.
- **Wajib:** filter periode memakai label dan teks bantu tanggal berformat proyek; angka nol dan data kosong dibedakan; ekspor memakai nama/identitas proyek, bukan Gacha; tombol ekspor memiliki status memproses dan galat.
- **Anti-pola:** tautan teks 18 px di sel laporan; tanggal `mm/dd/yyyy` tanpa penjelasan; file ekspor memuat logo Gacha.

### 10.5 Pengaturan

- **Tujuan:** mengubah konfigurasi tanpa risiko dan tanpa kehilangan perubahan.
- **Laptop:** menu pengaturan kiri (220 px) + formulir/kartu di kanan; judul seksi jelas; simpan dekat akhir formulir; batal jelas.
- **HP:** menu menjadi navigasi di atas konten atau drawer (bukan pil di header); formulir satu kolom; tombol 44 px; `h1` tetap tersedia meskipun menu kiri disembunyikan.
- **Wajib:** setiap isian berlabel; validasi per kontrol; konfirmasi untuk aksi merusak yang menyebut akibat; status berhasil yang singkat; tombol nonaktif saat memproses; tabel pengaturan berheader kolom aksi berlabel.
- **Anti-pola:** `h1` hanya berasal dari menu yang hilang di HP; tombol tanpa label kerja; simpan langsung tanpa konfirmasi untuk tindakan merusak.

### 10.6 Beranda pribadi di HP

- **Tujuan:** pekerjaan harian individu selesai dalam satu tangan: melihat status, absen/aksi utama, melihat ringkasan, dan membuka riwayat.
- **HP:** jam/status besar dan jelas, satu tombol aksi utama yang menonjol, kartu ringkasan (misalnya status hari ini, jadwal, pengumuman), kartu menonjol invers bila perlu, strip 7 hari, dock bawah, padding bawah ≥ 92 px.
- **Laptop:** bila rute yang sama dibuka di laptop, tampilkan versi yang tetap layak (bukan hanya halaman kosong).
- **Wajib:** status tidak hanya warna; target 44 px; teks minimum 12 px; aksi utama memiliki status memproses, berhasil, dan gagal di konteks; izin lokasi/kamera diminta dengan penjelasan dan penanganan penolakan.
- **Anti-pola:** tombol aksi utama tanpa umpan balik; jam memakan ruang hingga konten penting terdorong jauh; dock menutupi kartu terakhir.

### 10.7 Formulir pengajuan (mobile-first)

- **Tujuan:** mengumpulkan data dengan usaha minimum dan galat yang mudah diperbaiki.
- **HP:** satu kolom; label terlihat di atas kontrol; kontrol ≥ 44 px; kelompokkan bagian dengan judul; ringkasan sebelum kirim bila alur panjang; tombol kirim lebar penuh dekat bawah alur; batal jelas.
- **Laptop:** boleh dua kolom untuk isian pendek yang berpasangan; kolom lebar untuk teks panjang.
- **Wajib:** validasi di dekat kontrol dan diumumkan; fokus ke galat pertama atau ringkasan galat yang dapat ditautkan; tanggal mengikuti kebijakan 7.3; unggahan menjelaskan jenis/ukuran dan menampilkan nama berkas; mencegah klik ganda; setelah berhasil arahkan ke halaman/keadaan sukses yang jelas.
- **Anti-pola:** placeholder sebagai label; galat hanya di toast; tombol nonaktif tanpa alasan; input tanggal tanpa teks bantu berformat proyek.

### 10.8 Masuk / autentikasi

- **Tujuan:** masuk dengan cepat, aman, dan jelas bila gagal.
- **Semua ukuran:** kartu terpusat yang ringkas; logo dan nama proyek; judul dan instruksi singkat; kontrol berlabel; tombol utama; tautan bantuan/kebijakan privasi bila relevan.
- **Wajib:** validasi kosong dan galat kredensial tampil di dalam halaman dengan `role="alert"`; pesan tidak membocorkan apakah surel terdaftar; pesan penguncian menjelaskan langkah berikutnya; fokus terlihat; `autocomplete` yang tepat (`username`, `current-password`); tombol memuat dan nonaktif saat proses.
- **Anti-pola:** pesan galat bahasa Inggris dari framework; mengandalkan warna merah saja; kartu tanpa `h1`.

### 10.9 Halaman keadaan (403, 404, galat, kosong, offline)

- **Tujuan:** memberi tahu apa yang terjadi dan apa yang dapat dilakukan.
- **Struktur:** `h1` yang jelas, kalimat singkat, satu atau dua aksi relevan (kembali, coba lagi, hubungi admin). Boleh berada di dalam kerangka atau halaman mandiri yang tetap memakai token dan tema.
- **Wajib:** 404 untuk rute tidak dikenal di akar aplikasi dan berbahasa proyek; 403 untuk akses ditolak; `error` menyediakan coba lagi; mode offline menjelaskan batasan; semua dapat diakses keyboard dan memiliki judul dokumen.
- **Anti-pola:** halaman 404 bawaan framework; `b`/`span` tanpa heading; pesan “Tidak punya akses” tanpa jalan kembali.

### 10.10 Ekspor PDF / cetak (bila ada)

- **Tujuan:** menghasilkan dokumen resmi yang konsisten dengan aplikasi.
- **Wajib:** identitas, logo, dan data milik proyek; format angka/tanggal sesuai locale; teks dapat dibaca dan tidak terpotong; nama berkas jelas; pratinjau atau status proses; tidak menyalin template slip Gacha.
- **Anti-pola:** memakai logo/nama Gacha; data uji proyek lain di dokumen.

### 10.11 Aturan lintas template

- Setiap halaman: tepat satu `h1`, judul dokumen unik, satu aksi utama yang menonjol.
- Keadaan memuat, kosong, gagal, dan berhasil dipikirkan untuk setiap daftar, formulir, dan panel dinamis.
- Tidak ada informasi penting yang hanya muncul saat hover atau terpotong tanpa alternatif.
- Di 390 dan 320 px tidak ada gulir horizontal halaman; tabel lebar menggulir di dalam kartunya.
- Semua target non-inline di HP ≥ 44 px, termasuk tautan baris tabel dan tautan aksi.
- Grafik, peta, dan kanvas punya alternatif tekstual yang dapat dijangkau keyboard.

---

## 11. Keadaan sistem dan umpan balik

| Keadaan | Komponen | Aturan | Contoh pesan |
|---|---|---|---|
| Memuat | Skeleton `.rangka` / indikator | Memesan ruang; tidak menggantikan seluruh halaman bila hanya satu bagian yang dimuat; `aria-busy` pada wadah. | “Memuat data…” (diumumkan sopan, tidak berulang). |
| Kosong | `.kosong` | Menjelaskan sebab dan langkah berikutnya; aksi relevan; `h1` bila seluruh halaman. | “Belum ada pengajuan. Ajukan cuti dari tombol di bawah.” |
| Gagal | `.galat` / `.form-alert` | Tampil di dekat konteks; menyebut apa yang terjadi dan cara memperbaiki; tombol coba lagi; bukan hanya toast. | “Data gagal dimuat. Periksa koneksi lalu coba lagi.” |
| Berhasil | Toast / status inline | Singkat, tidak menghalangi; tidak menjadi satu-satunya catatan untuk perubahan penting. | “Perubahan disimpan.” |
| Tidak berizin | Halaman 403 | Menjelaskan batas akses dan jalan kembali; status HTTP benar. | “Halaman ini hanya untuk pengelola. Kembali ke beranda.” |
| Tidak ditemukan | Halaman 404 | Berbahasa proyek; tautan beranda; status 404. | “Halaman tidak ditemukan.” |
| Galat tak terduga | Halaman galat | Tetap di dalam desain; tombol coba lagi; tidak membocorkan detail teknis. | “Terjadi kendala saat membuka halaman ini. Coba lagi.” |
| Proses berjalan | Tombol | `aria-busy`, nonaktif, teks/indikator yang jelas; cegah klik ganda. | “Menyimpan…” |

**Toast:** maksimal 3 terlihat, `role="status"`/`aria-live="polite"`, hilang sekitar 4,5 detik, posisi di atas dock (bukan menutupinya), tidak memuat tindakan merusak yang tidak dapat dibatalkan. Kesalahan validasi dan kegagalan penting wajib tinggal di halaman sampai diperbaiki.

---

## 12. Bahasa, konten, dan format

### 12.1 Prinsip bahasa

- Gunakan bahasa proyek (default Indonesia) yang singkat, biasa, dan berorientasi pekerjaan. Hindari istilah teknis internal di layar.
- Sapaan konsisten (misalnya “Anda” atau bentuk netral); jangan mencampur bahasa Indonesia dan Inggris dalam satu alur.
- Tombol memakai kata kerja spesifik: `Simpan perubahan`, `Kirim pengajuan`, `Coba lagi`, bukan `OK` atau `Submit`.
- Judul halaman menjawab pekerjaan pengguna: `Ajukan cuti`, `Persetujuan pengajuan`, `Rekap kehadiran`.
- Status memakai kata sehari-hari: `Belum absen`, `Menunggu atasan`, `Disetujui`, `Ditolak`, `Gagal mengirim`.
- Panduan gaya untuk proyek berbahasa lain: terjemahkan prinsip ini, bukan kata per kata; pastikan panjang teks diuji pada tombol dan dock.

### 12.2 Pola pesan

- **Galat validasi:** apa yang salah + cara memperbaiki, dekat kontrol. Contoh: “Tanggal selesai tidak boleh sebelum tanggal mulai.”
- **Galat sistem:** apa yang terjadi + langkah berikutnya. Hindari kode dan jejak teknis. Contoh: “Data gagal dimuat. Periksa koneksi lalu coba lagi.”
- **Konfirmasi merusak:** sebut akibat dan cakupan. Contoh: “Hapus pola ini? Jadwal yang memakai pola ini akan kembali ke pola bawaan.”
- **Kosong:** sebab + tindakan. Contoh: “Belum ada data untuk bulan ini.”
- **Keberhasilan:** ringkas dan spesifik. Contoh: “Pengajuan terkirim dan menunggu atasan.”

### 12.3 Format angka, tanggal, dan teks

- Format Indonesia: `Rp11.289.857`, `24 Des 2026`, `08.05`; bulan singkat konsisten (`Jan`, `Feb`, `Mar`, `Apr`, `Mei`, `Jun`, `Jul`, `Agu`, `Sep`, `Okt`, `Nov`, `Des`).
- Angka di kolom dan KPI memakai `tabular-nums`; satuan dan simbol tidak terpisah baris.
- Input tanggal: kebijakan wajib bagian 7.3. Jangan pernah mengandalkan locale browser untuk menyampaikan format kepada pengguna.
- Teks kritis (peringatan kontrak, ringkasan pengajuan, batas waktu, status) tidak boleh dipotong tanpa alternatif yang dapat dibaca, termasuk di perangkat sentuh. `title` hanya pelengkap, bukan satu-satunya cara.
- Nama berkas, unduhan, dan PDF memakai nama proyek dan format tanggal yang dipahami pengguna.
- Jangan menampilkan data pribadi, NIK lengkap, nomor rekening, atau gaji di URL, log, atau pesan galat. Gunakan mask/tidak tampil sesuai kebijakan produk.

---

## 13. Aksesibilitas — WCAG 2.2 Level AA

Aksesibilitas adalah **syarat rilis**, bukan tambahan opsional. Semua kriteria berikut wajib dipenuhi untuk setiap rute dalam cakupan, di kedua tema.

### 13.1 Kriteria terukur

| ID | Kriteria | Cara membuktikan |
|---|---|---|
| **A11Y-01** | Setiap halaman dan halaman keadaan memiliki **tepat satu `h1`** yang terlihat atau tersedia bagi pembaca layar; `h1` tidak hilang karena aturan mobile. | axe `page-has-heading-one` = 0; inspeksi DOM di 390 dan 1280. |
| **A11Y-02** | Struktur landmark lengkap: `header`, `nav` berlabel, `main`, `footer` bila perlu; ada tautan “Lewati ke konten utama”; `<title>` unik dan deskriptif. | Inspeksi + uji keyboard + pembaca layar. |
| **A11Y-03** | Urutan heading logis tanpa lompatan tingkat; urutan DOM sama dengan urutan visual. | axe `heading-order`; inspeksi. |
| **A11Y-04** | Semua fungsi dapat diselesaikan dengan keyboard saja; urutan fokus logis; tidak ada perangkap fokus di luar modal yang sah. | Uji keyboard manual setiap alur utama. |
| **A11Y-05** | Fokus selalu terlihat: `outline` 2,5 px solid (`--blue`; `--sky` di tema gelap), offset 3 px; kontras indikator ≥ 3:1; tidak terpotong `overflow: hidden`. | Tangkapan layar fokus di kedua tema; ukur kontras. |
| **A11Y-06** | Dialog/laci modal: fokus masuk ke panel saat dibuka, terjebak di dalam, Escape menutup bila aman, fokus kembali ke pemicu; pemicu memiliki `aria-controls`/`aria-expanded` sesuai pola. | Uji keyboard + axe `aria-*`; skrip fokus. |
| **A11Y-07** | Panel/menu non-modal: memiliki peran dan nama yang sesuai, dapat ditutup Escape, tidak membuat fokus “hilang”; pemicu dan panel terhubung secara ARIA. | Uji keyboard + pembaca layar. |
| **A11Y-08** | Daftar/papan: setelah memilih item, aksi di panel detail dapat dicapai dalam **≤ 3 perpindahan fokus**, atau aksi tersedia langsung di item; drag selalu punya alternatif keyboard/tombol. | Uji keyboard: pilih item pertama, hitung Tab hingga tombol aksi. |
| **A11Y-09** | Setelah navigasi sisi klien, fokus berpindah ke `h1`/`main` halaman tujuan dan perubahan halaman diumumkan dengan wajar. | Uji keyboard + pembaca layar. |
| **A11Y-10** | Elemen semantik: `button` untuk aksi, `a` untuk navigasi; setiap isian punya label terlihat yang terhubung; `autocomplete` dan tipe input tepat; galat memakai `aria-invalid` + `aria-describedby` + `role="alert"`; fokus diarahkan ke galat. | axe `label`, `form-field-multiple-labels`; uji formulir. |
| **A11Y-11** | Tombol ikon punya nama aksesibel; ikon dekoratif `aria-hidden`; gambar informatif ber-`alt`; avatar tanpa foto memakai inisial yang terbaca. | axe + inspeksi. |
| **A11Y-12** | Tabel memakai `th`/`scope` (atau `aria-label`/`caption`); kolom aksi memiliki label tersembunyi; status pengurutan (bila ada) diumumkan; tabel lebar menggulir di dalam kartu. | axe `empty-table-header`, `th-has-data-cells`; inspeksi. |
| **A11Y-13** | Pesan status/toast diumumkan (`role="status"`/`aria-live="polite"`); galat validasi dan kegagalan penting tidak hanya muncul sebagai toast. | Uji pembaca layar + inspeksi. |
| **A11Y-14** | Pada lebar ≤ 760 px, **semua target non-inline minimal 44 × 44 px**: tombol, tautan navigasi, item menu/laci, kontrol formulir, tautan baris tabel (`td a`), tautan aksi `.taut`, tautan ekspor, target di laporan. Tautan di dalam kalimat boleh memakai pengecualian WCAG 2.5.8 (≥ 24 px atau jarak memadai) dan didaftarkan sebagai pengecualian. | Laporan otomatis 44 px di 390 px = 0 pelanggaran non-inline; uji manual di 320 dan 360 px. |
| **A11Y-15** | Tidak ada fungsi yang bergantung pada gerakan kompleks/drag; setiap drag/geser punya alternatif tombol/dialog; target berdekatan tidak saling menimpa. | Uji papan, jadwal, grafik. |
| **A11Y-16** | Reflow 320 px (setara zoom 400% di 1280 px): tidak ada gulir horizontal halaman, tidak ada item navigasi/dock yang terpotong, tidak ada konten/fokus yang hilang. | Sapuan 320 px + zoom 400%; tangkapan layar. |
| **A11Y-17** | Kontras teks ≥ 4,5:1 (normal) dan ≥ 3:1 (≥ 18,66 px tebal atau ≥ 24 px); komponen antarmuka/indikator fokus ≥ 3:1; diukur terhadap **latar efektif**, termasuk pseudo-element, di kedua tema. | Lembar bukti kontras manual per pasangan warna; tinjau semua item `color-contrast` “incomplete” dari axe. |
| **A11Y-18** | Status tidak hanya warna: ikon dan/atau teks; tautan tidak hanya dibedakan warna (garis bawah saat inline); grafik memakai pola/label selain warna. | Inspeksi + uji buta warna. |
| **A11Y-19** | Tidak ada teks UI di bawah 12 px; zoom teks 200% dan pengaturan spasi teks tidak menghilangkan konten/fungsi; informasi kritis tidak terpotong elipsis tanpa alternatif. | Inspeksi ukuran font; uji zoom 200%; cek teks panjang. |
| **A11Y-20** | Grafik, peta, dan kanvas berperan `role="img"`/setara dengan ringkasan tekstual; kontrol keyboard (slider, pegangan) punya nama, nilai, dan dapat dioperasikan panah/Home/End; peta punya daftar lokasi setara. | axe + uji keyboard + pembaca layar. |
| **A11Y-21** | `prefers-reduced-motion: reduce` mematikan animasi/transisi non-esensial; tidak ada konten berkedip > 3 kali per detik. | Uji CSS media emulation; inspeksi. |
| **A11Y-22** | Tidak ada perubahan konteks otomatis saat fokus/input tanpa peringatan; aksi merusak meminta konfirmasi yang menjelaskan akibat. | Uji manual alur. |

### 13.2 Metode verifikasi

1. **axe-core** pada semua rute × peran × viewport (minimal 390 dan 1280) × kedua tema, dengan tag `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`. Target: **0 pelanggaran terkonfirmasi**. Pelanggaran `color-contrast` yang berstatus *incomplete* wajib ditinjau manual, bukan diabaikan.
2. **Uji target 44 px** otomatis pada 390 px: kumpulkan semua `a`, `button`, `[role="button"]`, `input`, `select`, `textarea`, `[role="switch"]`, `[tabindex="0"]`, kecualikan tautan inline di dalam paragraf dengan daftar eksplisit. Target: 0 pelanggaran.
3. **Lembar kontras manual**: daftar pasangan token dan komponen khusus (item aktif sidebar/rail/dock, kartu status, lencana, tombol utama, fokus di kedua tema, kartu invers, dock, teks di atas `--tint`, `--act`, `--c1`–`--c4`). Simpan nilai rasio.
4. **Skrip keyboard manual** untuk setiap alur utama: Tab dari awal (tautan lewati konten → header), buka/tutup pencarian, buka/tutup lonceng dan akun, pilih item daftar/papan lalu capai aksi, isi formulir dengan galat lalu perbaiki, dialog konfirmasi, Escape di semua lapisan.
5. **Uji pembaca layar dasar** (NVDA di Windows atau VoiceOver di macOS/iOS, satu kombinasi minimal): daftar heading, landmark, label formulir, pengumuman galat/toast, nama dialog, tabel.
6. **Zoom 200% teks dan 400% halaman** pada 1280 px; **prefers-reduced-motion**; kedua tema.

### 13.3 Cacat audit yang wajib dicegah

| Dari audit | Pencegahan wajib |
|---|---|
| F1 tautan baris/`.taut` di bawah 44 px | Uji 44 px mencakup `td a` dan `.taut` aksi; bukan hanya `td button`. |
| F2 papan butuh 99 Tab | Uji A11Y-08 untuk setiap papan/daftar dengan panel detail. |
| F3 fokus laci/menu | Terapkan A11Y-06/07 sejak kerangka pertama. |
| F4 `h1` hilang, 404 Inggris | Uji `page-has-heading-one` untuk semua rute termasuk halaman keadaan; 404 root berbahasa proyek. |
| F7 header aksi kosong | Semua kolom aksi memakai label tersembunyi. |
| F8 dock 320 terpotong | Uji 320 px dan zoom 400%. |
| F9 teks 10,5–11 px | Batas bawah 12 px diuji otomatis. |
| F5 kontras di atas pseudo-element | Uji manual latar efektif. |

---

## 14. Responsif dan matriks QA viewport

### 14.1 Matriks viewport wajib

| Lebar × tinggi | Perangkat acuan | Syarat lulus |
|---|---|---|
| 320 × 568 | HP sangat kecil / zoom 400% di 1280 | Tidak ada gulir horizontal halaman; semua tujuan navigasi terjangkau; tidak ada label terpotong tanpa alternatif; teks ≥ 12 px; target 44 px. |
| 360 × 800 | HP Android umum | Sama seperti 320; dock muat; tidak ada konten tertutup. |
| 390 × 844 | HP acuan (audit Gacha) | Tidak ada gulir horizontal; semua target non-inline ≥ 44 px; konten terakhir dan fokusnya di atas dock; formulir satu kolom. |
| 760 × 900 | Batas atas HP | Dock 64 px 4 item tampil; 0 gulir horizontal; semua target non-inline ≥ 44 px; konten terakhir di atas dock. |
| 761 × 1024 | Batas bawah tablet | Sidebar hilang; tombol menu topbar membuka drawer; **tanpa dock**; tidak ada gulir horizontal halaman. |
| 900 × 900 | Tablet | Drawer lewat tombol menu; tanpa dock; konten satu kolom; header tidak bertabrakan. |
| 960 × 1024 | Batas atas tablet | Drawer lewat tombol menu; tanpa dock; peralihan ke sidebar terjadi tepat setelah 960. |
| 1024 × 675 | Laptop kecil | Sidebar 252 px + topbar 56 px; uji juga rail ±72 px (cookie `vk-side`) tanpa kilatan; konten padat terbaca; tidak ada gulir horizontal. |
| 1280 × 675 | Laptop acuan | Sidebar/rail + topbar 56 px; beranda inti muat tanpa gulir halaman (tinggi konten ≤ tinggi viewport); tabel bergulir di dalam kartu; satu aksi utama terlihat. |
| 1366 × 768, 1440 × 900 | Laptop umum | Tata letak melebar wajar; tidak ada garis teks terlalu panjang; komponen tidak melar berlebihan. |

### 14.2 Skenario data dan keadaan

Uji setiap template dengan: data kosong; data banyak (minimal 50 baris atau 80 kartu); teks panjang (nama orang, jabatan, ringkasan pengajuan); tidak ada foto; angka besar; status campuran; memuat lambat; galat jaringan; dan hak akses rendah. Keadaan ini sering menemukan masalah yang tidak terlihat pada data contoh yang rapi.

### 14.3 Bukti yang disimpan

- Tangkapan layar 390, 760, 900, 1024, dan 1280 px untuk setiap rute dalam cakupan, kedua tema (dapat digabung dalam satu berkas per rute); sertakan tangkapan sidebar rail 72 px di 1280 px.
- Hasil axe (JSON) dan ringkasan 0 pelanggaran.
- Laporan uji target 44 px di 390 dan 320 px.
- Lembar kontras manual.
- Checklist keyboard yang dicentang dengan catatan penguji.
- Laporan performa build produksi.
- Catatan penyimpangan yang disetujui (bila ada).

---

## 15. Performa dan mutu teknis

### 15.1 Target terukur

| Aspek | Target | Cara mengukur |
|---|---|---|
| Muat halaman utama | Konten utama terlihat **< 2 detik** di laptop pada build produksi dan kondisi jaringan target. | Lighthouse/WebPageTest/measure lokal build produksi; catat perangkat, jaringan, rute. |
| Stabilitas tata letak | CLS < 0,1. | Lighthouse/Performance panel; skeleton memesan ruang; font tidak menggeser teks. |
| Respons interaksi | INP < 200 ms untuk interaksi utama (pilih kartu, buka dialog, simpan). | Lighthouse/Performance panel pada build produksi. |
| Grafik | Gerak mulus; tidak memblokir input; `prefers-reduced-motion` dihormati. | Uji manual + Performance panel. |
| Tema | Tidak ada kilatan tema terang/gelap yang salah saat muat; preferensi tersimpan. | Uji muat ulang dengan tema gelap dan jaringan lambat. |
| CSS | Inti dan domain terpisah; domain tidak dimuat di rute yang tidak membutuhkannya. | Ukur ukuran berkas/bundle; inspeksi `<link>`/impor. |
| Font | Jumlah keluarga sesuai kebutuhan; `font-display: swap` atau setara; preload bila perlu. | Lighthouse/Network panel. |
| Dependensi | Tidak ada UI kit; dependensi baru harus dijustifikasi dan ditinjau lisensi/ukurannya. | Daftar dependensi di PR. |

**Penting:** waktu server pengembangan (seperti p50 810 ms/p95 2.103 ms pada audit Gacha) **bukan bukti** memenuhi target produksi. Audit performa dilakukan pada build produksi.

### 15.2 Prinsip implementasi

- Jangan menukar aksesibilitas dengan kecepatan: menyembunyikan fokus, menghapus label, atau menunda render konten penting tidak boleh menjadi optimasi.
- Gunakan `loading="lazy"` untuk gambar di bawah lipatan dan hindari memuat peta/grafik berat sebelum diperlukan.
- Data yang lambat boleh dimuat bertahap dengan skeleton yang menjaga tata letak; jangan menahan seluruh halaman demi satu widget.
- Animasi hanya memakai properti yang tidak memicu tata letak ulang berlebihan; hormati pengurangan gerak.
- Hindari `!important` sebagai alat utama; bila terpaksa untuk menimpa gaya lama, beri komentar alasan dan catat utangnya.
- Jangan menambah pustaka tanggal/format besar hanya untuk format `Rp`/tanggal Indonesia; util kecil yang teruji lebih baik.

---

## 16. Arsitektur berkas dan tata kelola

### 16.1 Struktur yang disarankan

Struktur berikut adalah rujukan; nama folder boleh mengikuti konvensi proyek. Yang mengikat adalah **pemisahan inti–domain** dan **satu sumber token**.

```text
src/
├─ app/
│  ├─ globals.css              # token terang/gelap, reset, utilitas, kerangka (satu-satunya berkas hex inti)
│  ├─ komponen.css             # tombol, form, kartu, badge, tabel
│  ├─ overlay.css              # dialog, drawer, toast, palet, breakpoint 960/760/600/380
│  └─ <domain>/                # halaman/domain; CSS domain hanya dimuat bila perlu
├─ components/                 # setara VKBlue; komponen inti tidak mengimpor domain/aksi bisnis
│  ├─ app-shell.tsx            # kerangka: sidebar, topbar, rail, dock
│  ├─ sidebar.tsx              # sidebar, pemilih ruang kerja, drawer HP
│  ├─ topbar-panels.tsx        # pemberitahuan, menu akun, bantuan
│  ├─ dialog.tsx, providers.tsx
│  ├─ command-palette.tsx, icons.tsx, ui.tsx, charts.tsx
│  └─ <domain>/                # komponen khusus domain proyek
├─ lib/
│  └─ format.ts                # uang, tanggal, angka sesuai locale
├─ aksi/                       # logika bisnis proyek (tidak dikenal oleh komponen inti)
└─ uji/ atau tes/              # tes unit, E2E, a11y
```

### 16.2 Aturan ketergantungan

- `komponen/ds` **tidak boleh** mengimpor `aksi`, basis data, model domain, atau komponen domain.
- Komponen domain **boleh** mengimpor primitif inti.
- Token inti hanya didefinisikan di `tokens.css`; berkas domain tidak boleh mendefinisikan ulang warna dasar atau menulis hex untuk komponen.
- Satu prefix kelas per sistem (Gacha: `.fl`). Proyek tujuan memilih prefix sendiri, misalnya `.ds`, dan tidak mencampurnya dengan `.fl` pada elemen yang sama.
- Proyek yang memakai Tailwind 4: pertahankan urutan layer `theme`, `base`, `components`, `utilities`; impor CSS inti di dalam `components`; petakan token ke utilitas via `@theme inline` bila diperlukan.
- Proyek dengan stack lain (Vue, Svelte, Laravel, Django, dan sebagainya) tetap terikat pada kontrak visual dan perilaku PRD ini; port token dan komponen secara manual, jangan menganggap Next/React wajib.

### 16.3 Retrofit pada Gacha atau proyek lama

- Pisahkan CSS lama menjadi: **token**, **inti** (kerangka + primitif), **pola domain**, dan **legacy**. Jangan menghapus kelas yang masih direferensikan sebelum inventaris nol referensi.
- Ganti hex inline (Gacha eksternal: `gacha.css` baris 2–4, `/saya`, peta, PDF) dengan token atau peta token terdokumentasi.
- Jangan memindahkan seluruh aturan lama ke berkas baru dengan nama baru; itu memindahkan utang, bukan menyelesaikannya.
- Hapus aturan legacy hanya setelah rute terakhir yang memakainya lulus DoD dan tidak ada referensi di kode.

### 16.4 Tata kelola perubahan

- Perubahan token inti wajib menyertakan: alasan, nilai terang dan gelap, bukti kontras, tangkapan layar halaman terdampak, dan catatan perubahan di dokumen adopsi.
- Penambahan komponen inti wajib punya: kontrak perilaku, keadaan lengkap, uji keyboard, dan contoh pemakaian.
- Perubahan pada dokumen: perbarui versi dan catat di bagian 21 (riwayat perubahan).
- Review lisensi dilakukan ulang bila jenis penggunaan proyek berubah (misalnya dari belajar menjadi komersial).
- Dokumen adopsi proyek tujuan sebaiknya berisi: versi PRD yang diikuti, daftar rute dalam cakupan, komponen yang ditambah, penyimpangan yang disetujui, dan hasil QA terakhir.

---

## 17. Rencana adopsi untuk proyek baru

Fase boleh digabung untuk proyek kecil, tetapi **gerbang keluarnya tidak boleh dilewati**. Setiap fase menghasilkan artefak yang dapat diperiksa.

| Fase | Pekerjaan | Keluaran | Gerbang keluar |
|---|---|---|---|
| **0. Lisensi dan keputusan** | Verifikasi Foldline; tentukan mode A; tetapkan cakupan rute pertama, peran, bahasa/locale, identitas/logo proyek; tunjuk penanggung jawab. | Catatan lisensi; daftar rute dan peran; keputusan stack; rencana logo. | Semua butir bagian 3.3 terisi; tidak ada pertanyaan lisensi yang belum terjawab. |
| **1. Fondasi** | Siapkan proyek; token terang/gelap; font; layer Tailwind (bila dipakai); util format; saklar tema; `tokens.css` sebagai satu-satunya sumber warna inti. | `tokens.css`, `globals.css`, util format, tema tersimpan. | Token lengkap dan setara; tidak ada hex di luar berkas token; tema tidak berkedip; kontras pasangan utama terukur. |
| **2. Kerangka** | Bangun shell VKBlue: sidebar 252 px + topbar 56 px dengan rail ±72 px (cookie `vk-side`, toggle `aria-expanded`/`aria-controls`), drawer ≤ 960 px lewat tombol menu topbar, dock 64 px ≤ 760 px, navigasi peran, pencarian, pemberitahuan, akun, tautan lewati konten, halaman 403/404/galat; fokus setelah navigasi. | Kerangka aplikasi + rute keadaan. | Checklist 8.7 lulus; 1280/1024/900/761/760/390 diuji; rail tanpa kilatan; kontrak fokus 8.3 lulus. |
| **3. Primitif** | Bangun komponen inti bagian 9.1 dan matriks keadaan 9.2; buat rute laboratorium komponen internal (tidak perlu untuk pengguna) atau halaman contoh. | Katalog komponen inti. | Setiap komponen lolos keyboard, axe, 44 px di HP, kedua tema; tidak ada komponen inti yang mengimpor domain. |
| **4. Irisan vertikal pertama** | Pilih satu alur utama dari PRD produk (misalnya daftar → detail → aksi, atau formulir → validasi → berhasil); implementasi dengan data nyata dan semua keadaan. | Satu alur lengkap yang dapat dipakai pengguna. | DoD halaman 19.3 lulus; alur selesai dengan keyboard; 44 px; 320/390/1280; state kosong/galat/memuat/berhasil; bukti performa build produksi. |
| **5. Perluasan halaman** | Terapkan template bagian 10 untuk rute berikutnya; urutan disarankan: daftar+detail → formulir → pengaturan → dasbor → laporan → papan → PDF. | Semua rute dalam cakupan. | Setiap rute lulus 19.3 sebelum rute berikutnya dimulai; dokumen adopsi diperbarui. |
| **6. QA dan serah terima** | Jalankan matriks 14 dan 13.2; lengkapi bukti; bersihkan kode mati; tulis catatan adopsi dan risiko. | Paket bukti QA; dokumen serah terima. | Checklist 19.2 lulus; tidak ada temuan Tinggi terbuka; risiko sisa dicatat. |

**Aturan fase 4:** jangan memulai dasbor besar atau grafik dekoratif sebelum satu alur kerja lengkap lulus. Dasbor yang indah tetapi formulirnya tidak dapat dipakai keyboard bukan adopsi yang berhasil.

---

## 18. Rencana retrofit untuk proyek yang sudah berjalan

Retrofit berarti **mengganti tampilan dan interaksi tanpa mengubah kontrak bisnis**. Data, URL, autentikasi, otorisasi, dan alur kerja harus tetap berfungsi selama dan sesudah migrasi.

### 18.1 Prinsip

- **Audit-first.** Baseline diambil sebelum menyentuh kode.
- **Koeksistensi.** Gaya baru berada di bawah prefix/namespace sendiri; gaya lama tidak diubah global.
- **Irisan vertikal.** Satu rute selesai dan dirilis, lalu berikutnya.
- **Reversible.** Setiap rute dapat dikembalikan sampai dinyatakan stabil.
- **Tidak ada pencampuran gaya permanen.** Halaman lama boleh sementara, tetapi harus ada daftar dan jadwal migrasinya.

### 18.2 Tahapan retrofit

| Tahap | Pekerjaan | Keluaran | Gerbang keluar dan rollback |
|---|---|---|---|
| **R0. Baseline dan izin** | Verifikasi lisensi dan jenis penggunaan. Inventaris rute menghadap pengguna, peran, komponen, berkas CSS, token lama. Ambil tangkapan 390 dan 1280 (kedua tema), hasil axe dasar, waktu muat build produksi, dan daftar alur utama. Kelompokkan rute ke template bagian 10 dan prioritas. | Dokumen baseline; peta rute; catatan lisensi. | Baseline dapat dibandingkan; lisensi lolos. Rollback: tidak ada perubahan kode. |
| **R1. Isolasi token dan CSS** | Buat namespace/prefix baru; pindahkan token inti ke berkas terpisah; batasi `body`/reset agar tidak bocor; impor layer dengan urutan benar; siapkan util format. | `tokens.css`, `core.css`, aturan impor. | Halaman lama tidak berubah secara visual (bandingkan tangkapan baseline); token baru lolos kontras. Rollback: hapus impor CSS baru. |
| **R2. Pulau kerangka** | Bangun shell VKBlue baru di grup rute/layout atau fitur yang dapat diaktifkan per rute; pasang sidebar 252 px + topbar 56 px (rail ±72 px), drawer ≤ 960 px, dock ≤ 760 px, pencarian, pemberitahuan, akun, tema, halaman keadaan. Jangan memindahkan semua rute sekaligus. | Shell baru di balik flag; minimal satu rute kosong/uji dapat dibuka. | Menu sesuai peran; tidak ada kebocoran CSS ke halaman lama; kontrak fokus 8.3 lulus; 404/403 tersedia. Rollback: matikan flag rute. |
| **R3. Primitif dan adapter** | Bangun komponen inti; untuk kontrol lama, buat pembungkus/adapter atau petakan kelas lama ke primitif baru (tombol, isian, kartu, tabel, dialog, toast, keadaan). Jangan mengubah logika bisnis. | Primitif inti + adapter; halaman laboratorium internal. | Setiap primitif lolos keyboard, axe, 44 px, kedua tema, pengurangan gerak. Rollback: komponen lama tetap ada sampai adapter stabil. |
| **R4. Pilot irisan vertikal** | Pilih 1–2 rute percontohan (lihat 18.3). Migrasikan seluruh alur: tampilan, keadaan memuat/kosong/galat/berhasil, validasi, fokus, teks. Ukur sebelum–sesudah. | Rute pilot yang lulus DoD + laporan perbandingan. | DoD 19.3 lulus; axe 0 pelanggaran terkonfirmasi; target 44 px; 320/390/1280; performa build produksi; tidak ada regresi fungsi. Rollback: flag rute kembali ke tampilan lama. |
| **R5. Migrasi halaman bertahap** | Lanjutkan per rute atau kelompok kecil; urutan: daftar+detail → formulir → pengaturan → dasbor → laporan → papan → PDF; perbarui navigasi hanya setelah rute siap; catat kemajuan. | Daftar rute termigrasi + bukti QA per rute. | Setiap rute lulus 19.3 sebelum rute berikutnya; tidak ada rute setengah bergaya lama–baru dalam satu halaman. Rollback: per rute. |
| **R6. QA menyeluruh dan pembersihan** | Jalankan seluruh matriks 13 dan 14 pada rute termigrasi; hapus kelas/komponen lama yang nol referensi; perbarui dokumen adopsi; serahkan catatan risiko. | Bukti QA lengkap; CSS lama bersih; dokumen serah terima. | Checklist 19.2 lulus; tidak ada referensi ke CSS legacy di rute baru; rollback darurat terdokumentasi. |

### 18.3 Memilih rute pilot

Pilih rute dengan skor terbaik pada kriteria:

| Kriteria | Bobot | Keterangan |
|---|---|---|
| Nilai bagi pengguna | Tinggi | Alur yang sering dipakai dan keluhan UI-nya diketahui. |
| Keterwakilan template | Tinggi | Mencakup daftar+detail atau formulir dengan keadaan lengkap. |
| Risiko perubahan | Rendah–sedang | Tidak menyentuh perhitungan kritis tanpa tes memadai; tidak memblokir alur uang/payroll. |
| Ketergantungan | Rendah | Sedikit komponen khusus; data siap. |
| Kemampuan rollback | Tinggi | Dapat diisolasi dengan flag/rute. |

Hindari memilih beranda dekoratif sebagai pilot pertama bila belum ada alur kerja lengkap. Hindari memilih halaman perhitungan paling sensitif sebagai percobaan pertama.

### 18.4 Yang tidak boleh dilakukan saat retrofit

- Menyalin halaman Gacha utuh atau menghapus logika domain lama “karena tampilannya sudah ada”.
- Mengubah rute, kontrak API, atau aturan otorisasi hanya agar cocok dengan template.
- Menyisipkan CSS global baru yang mengubah halaman yang belum dimigrasi.
- Mempertahankan dua kerangka/navigasi untuk rute yang sudah dinyatakan selesai tanpa keputusan tertulis.
- Menghapus CSS lama sebelum terbukti nol referensi.
- Menunda tes aksesibilitas sampai akhir; setiap rute wajib lulus saat digabungkan.

### 18.5 Strategi rollback

- Simpan flag per rute atau per grup rute (konfigurasi/route group) yang dapat memilih kerangka lama atau baru.
- Pisahkan berkas CSS inti dan domain sehingga menghapus impor mengembalikan tampilan lama tanpa mengubah logika.
- Jangan menghapus komponen lama sampai rute terakhir yang memakainya dimigrasikan dan periode stabil terlewati.
- Catat langkah rollback di setiap PR migrasi.

### 18.6 Adopsi satu halaman atau komponen (mode D)

Untuk proyek yang hanya ingin memperbaiki satu halaman:

1. Jalankan R0 ringkas khusus halaman tersebut.
2. Buat namespace/gaya yang **tercakup** pada halaman/komponen (jangan menyentuh `body` global atau reset halaman lain).
3. Ambil hanya token dan primitif yang dibutuhkan; bangun ulang halaman dengan template yang sesuai.
4. Pastikan lulus DoD 19.3 untuk halaman itu; uji bahwa halaman lain tidak berubah.
5. Catat bahwa halaman ini memakai sistem baru sementara halaman lain belum; tetapkan apakah akan ada migrasi lanjutan.

---

## 19. Definisi selesai, penerimaan, dan bukti

### 19.1 Tiga tingkat selesai

1. **Selesai per halaman/rute:** lolos checklist 19.3, digabungkan, bukti tersimpan.
2. **Selesai per gelombang:** semua rute dalam gelombang lolos 19.3, tidak ada regresi pada rute yang sudah selesai, dokumen diperbarui.
3. **Selesai adopsi:** seluruh rute dalam cakupan lolos, checklist rilis 19.2 lulus, CSS legacy bersih, dokumentasi dan risiko sisa diserahkan.

### 19.2 Checklist rilis

**Lisensi dan identitas**

- [ ] Jenis penggunaan dan lisensi sesuai (proyek ini: MIT VKBlue + `CATATAN-LISENSI.md`; proyek yang memakai materi Gacha/Fairlead: akun Foldline sesuai §3.1).
- [ ] Logo, nama, dan identitas adalah milik proyek; tidak ada logo/nama Gacha.
- [ ] Tidak ada data contoh Gacha, foto, CSV, NIK, rekening, gaji, atau PII di kode, basis data, tangkapan layar, atau PDF.
- [ ] Tidak ada halaman domain HRIS Gacha yang disalin utuh.

**Fondasi**

- [ ] Token terang dan gelap lengkap; tidak ada hex/rgb warna inti di luar `tokens.css` (pengecualian terdokumentasi).
- [ ] `body` dan `color-scheme` mengikuti tema melalui token.
- [ ] Tipografi, radius, jarak, dan format angka/tanggal sesuai bagian 7.
- [ ] Tidak ada teks UI di bawah 12 px.
- [ ] `prefers-reduced-motion` dihormati.
- [ ] Tailwind (bila ada) hanya untuk layer yang ditetapkan; tidak ada UI kit baru.

**Kerangka dan komponen**

- [ ] Shell VKBlue: sidebar 252 px + topbar 56 px di ≥ 961 px; rail ±72 px dengan cookie `vk-side` tanpa kilatan, toggle `aria-expanded`/`aria-controls`, tombol menu topbar tetap ada, item rail ber-`aria-label` + tooltip; drawer ≤ 960 px; tanpa dock di 761–960 px; dock 64 px 4 item di ≤ 760 px.
- [ ] Menu berbasis peran; item aktif sesuai prefiks terpanjang dan `aria-current`.
- [ ] Pencarian, lonceng, akun, dan tema memenuhi kontrak fokus bagian 8.3.
- [ ] Tautan lewati konten ada; fokus dikelola setelah navigasi klien.
- [ ] Primitif inti dan komponen baru memenuhi matriks keadaan 9.2.
- [ ] Komponen inti tidak mengimpor domain, aksi bisnis, atau basis data.

**Aksesibilitas**

- [ ] axe: 0 pelanggaran terkonfirmasi pada seluruh rute dalam cakupan, kedua tema, 390 dan 1280 px.
- [ ] Semua item `color-contrast` *incomplete* ditinjau manual; lembar kontras terisi.
- [ ] Tepat satu `h1` di setiap halaman, termasuk 403, 404, galat, dan keadaan kosong.
- [ ] 0 target non-inline < 44 px di 390 dan 320 px; pengecualian tautan inline terdaftar.
- [ ] Semua alur utama selesai dengan keyboard; dialog/laci/menu mengelola fokus; papan/daftar mencapai aksi ≤ 3 perpindahan fokus.
- [ ] Semua isian berlabel dan galat terhubung; tombol ikon bernama; gambar ber-`alt`.
- [ ] Header kolom aksi berlabel; tabel memakai `scope`.
- [ ] Status tidak hanya warna; tautan inline tidak hanya warna.
- [ ] Uji zoom 200%/400%, pengurangan gerak, dan pembaca layar dasar selesai.

**Responsif dan performa**

- [ ] Tidak ada gulir horizontal halaman di 320 dan 390 px; dock tidak terpotong dan tidak menutupi konten/fokus.
- [ ] Beranda inti muat di 1280 × 675; tabel bergulir di dalam kartu.
- [ ] 761, 760, 900, 960, 1024, 1366 px lulus matriks 14.1; tidak ada header pil tengah atau baris kedua tablet.
- [ ] Build produksi: halaman utama < 2 detik, CLS < 0,1, INP < 200 ms pada perangkat target; bukti tercatat.
- [ ] Tema gelap tidak berkedip saat muat ulang.

**Konten dan dokumentasi**

- [ ] Bahasa konsisten; tombol memakai kata kerja; galat menjelaskan masalah dan perbaikan.
- [ ] Teks kritis tidak terpotong tanpa alternatif; tanggal mengikuti kebijakan 7.3.
- [ ] Halaman 404/403/galat berbahasa proyek dan berstatus HTTP benar.
- [ ] Dokumen adopsi berisi versi PRD, rute tercakup, komponen tambahan, penyimpangan, hasil QA, dan risiko sisa.
- [ ] Catatan rollback tersedia untuk retrofit.

### 19.3 DoD per halaman/rute

Sebuah rute baru boleh dianggap selesai bila **semua** butir berikut benar:

- [ ] Tujuan halaman dan satu aksi utama jelas; dapat dipetakan ke template bagian 10.
- [ ] Tepat satu `h1`; judul dokumen unik; landmark dan tautan lewati konten bekerja.
- [ ] Semua keadaan relevan tersedia dan teruji: memuat, kosong, gagal + coba lagi, berhasil, tidak berizin, data banyak, teks panjang.
- [ ] Keyboard: seluruh alur selesai tanpa mouse; fokus terlihat dan urut; fokus awal/akhir dialog, laci, menu, pilihan item benar.
- [ ] 390 px: 0 gulir horizontal; 0 target non-inline < 44 px; teks ≥ 12 px; dock tidak menutupi konten.
- [ ] 320 px: 0 gulir horizontal; semua navigasi/tujuan terjangkau.
- [ ] 1280 × 675: tata letak laptop rapi; untuk dasbor, muat tanpa gulir halaman.
- [ ] 761/760/900/960/1024 px: sidebar/rail, drawer, dock, dan konten tidak bertabrakan.
- [ ] Tema terang dan gelap sama-sama lolos kontras dan keterbacaan; axe 0 pelanggaran terkonfirmasi.
- [ ] Teks kritis utuh; tanggal/angka mengikuti format proyek; tidak ada istilah teknis internal.
- [ ] Grafik/peta/kanvas (bila ada) berlabel dan punya alternatif keyboard/teks.
- [ ] Performa tidak menurunkan pengalaman: skeleton menjaga tata letak; tidak ada permintaan data berlebihan; build produksi terukur untuk rute berat.
- [ ] Tidak ada impor dari domain Gacha atau data contoh; tidak ada hex di luar berkas token.
- [ ] Bukti tersimpan: tangkapan 390/1280 kedua tema, hasil axe, catatan keyboard.

### 19.4 Perintah dan bukti QA

Proyek tujuan memakai perintahnya sendiri; agen atau developer **wajib menjalankan perintah yang benar-benar tersedia** dan melaporkan hasilnya, bukan mengklaim tanpa menjalankan. Pola minimum:

| Pemeriksaan | Perintah/alat | Syarat lulus |
|---|---|---|
| Lint dan tipe | `npm run lint`, `npm run typecheck` (atau setara) | 0 error; peringatan baru dijelaskan. |
| Tes unit/integrasi | `npm run test` (atau setara) | Semua lulus; tes aksesibilitas/format ditambah bila relevan. |
| Build produksi | `npm run build` | Sukses; ukuran bundle dicatat. |
| E2E | `npm run test:e2e` / Playwright | Alur utama lulus di 390 dan 1280. |
| axe | Skrip audit (axe-core) untuk semua rute × tema × viewport | 0 pelanggaran terkonfirmasi; *incomplete* ditinjau. |
| Target 44 px | Skrip pengukuran di 390 dan 320 px | 0 pelanggaran non-inline. |
| Reflow | Pemeriksaan `scrollWidth <= clientWidth` di 320/390/760/761/900/960/1024/1280 | 0 overflow halaman. |
| Kontras | Lembar manual / alat kontras | Semua pasangan ≥ ambang. |
| Keyboard dan pembaca layar | Checklist manual | Semua alur lulus; catatan penguji. |
| Performa | Lighthouse/measure build produksi | Target 15.1 terpenuhi atau penyimpangan disetujui. |

Bila perintah tidak tersedia di proyek (misalnya belum ada tes E2E), tulis ketidaktersediaan itu dan buat pengganti paling dekat; jangan diam-diam melewatinya.

### 19.5 Kondisi penghentian rilis (stop-ship)

Jangan merilis atau menggabungkan rute ke produksi bila salah satu terjadi:

- Status lisensi belum jelas atau ada aset Gacha/Foldline yang belum berhak dipakai.
- Ada pelanggaran axe terkonfirmasi yang belum diperbaiki.
- Ada alur utama yang tidak dapat diselesaikan dengan keyboard.
- Ada target non-inline < 44 px di HP, gulir horizontal di 390/320 px, atau item navigasi yang tidak terjangkau.
- Ada kegagalan kontras teks/indikator yang terukur.
- Ada data pribadi/contoh proyek lain, logo Gacha, atau halaman domain Gacha yang tersalin.
- Halaman 404/403/galat menampilkan halaman bawaan framework berbahasa asing atau tanpa `h1`.

### 19.6 Laporan akhir yang wajib diserahkan

Setiap pekerjaan adopsi (dilakukan manusia atau agen) diakhiri dengan laporan yang memuat:

1. Apa yang diubah dan mengapa, per rute/komponen.
2. Berkas utama yang disentuh.
3. Perintah verifikasi yang dijalankan beserta hasil nyatanya.
4. Bukti (tangkapan, axe, 44 px, kontras, keyboard, performa) dan lokasinya.
5. Penyimpangan dari PRD yang disetujui, beserta alasan.
6. Keterbatasan, risiko sisa, dan pekerjaan lanjutan.

---

## 20. Risiko dan keputusan terbuka

### 20.1 Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Lisensi salah atau aset terlarang tersalin | Masalah hukum dan reputasi | Gerbang 3.3 sebelum kode; larangan identitas/data; tinjauan sebelum publikasi. |
| Domain HRIS Gacha ikut terbawa | Produk baru bergantung pada logika yang tidak relevan; risiko data | Pemisahan inti–domain bagian 16; daftar larangan 3.2 dan 9.3. |
| Cacat F1–F10 diwarisi | Pengalaman pengguna dan aksesibilitas buruk | PRD menang atas kode Gacha; uji 44 px, fokus papan, laci, `h1`, 320 px, kontras efektif. |
| axe “0 pelanggaran” disalahartikan | Kontras/ARIA yang tidak terdeteksi lolos | Wajib tinjau *incomplete*, uji keyboard manual, pembaca layar, lembar kontras. |
| Gaya global bocor saat retrofit | Halaman lama rusak | Namespace/prefix; impor terkontrol; bandingkan tangkapan baseline; flag per rute. |
| Cakupan melebar (big bang) | Pekerjaan tidak selesai, regresi | Pilot 1–2 rute; satu rute tuntas sebelum berikutnya; daftar rute tertulis. |
| Agen berhenti di rencana atau mengklaim tanpa bukti | Tidak ada hasil terverifikasi | Prompt menuntut implementasi dan bukti; laporan 19.6; stop-ship 19.5. |
| Waktu dev dianggap performa produksi | Target < 2 detik tidak terbukti | Ukur hanya build produksi; catat kondisi. |
| Input tanggal bergantung locale | Salah baca tanggal | Kebijakan 7.3; uji `en-US` dan locale target. |
| Teks kritis terpotong | Keputusan salah | Aturan 12.3; uji teks panjang; dua baris/lebar/title sebagai pelengkap. |
| Dokumen dan kode melenceng | Acuan tidak dapat dipercaya | Review checklist; catat versi PRD; perbarui bagian 21. |
| Font gagal dimuat | Teks tidak konsisten/bergeser | Fallback sistem; `font-display`; ukur CLS. |

### 20.2 Keputusan terbuka dan rekomendasi default

| Keputusan | Rekomendasi default | Pemilik keputusan |
|---|---|---|
| Stack proyek | Next.js App Router + React + TypeScript ketat + PostgreSQL + Prisma + npm (stack final proyek ini, lihat PRD produk); proyek lama mempertahankan stack-nya | Tech lead |
| Shell aplikasi | **Shell VKBlue resmi**: sidebar 252 px + topbar 56 px, rail ±72 px; drawer ≤ 960 px; dock ≤ 760 px (ADR-001, §20.3). Bukan pil tengah Gacha | Product owner + desain |
| Namespace token/kelas | VKBlue memakai `:root`/`[data-theme='dark']`; proyek tujuan memilih prefix sendiri (misalnya `.ds`) dan tidak mencampur dengan `.fl` | Frontend |
| Bahasa | Bahasa proyek (default Indonesia); format angka/tanggal mengikuti locale proyek | Product owner |
| Logo/identitas | Wordmark/logo baru proyek; tidak memakai unsur VKBlue demo, Gacha, atau Foldline | Product owner/desain |
| Tema gelap | Wajib untuk semua proyek; dapat ditunda hanya dengan keputusan tertulis | Product owner |
| Rute pilot retrofit | Daftar+detail atau formulir utama dengan risiko rendah–sedang | Product owner + tech lead |
| Kontrol tanggal | Input native + teks bantu tanggal berformat proyek; kontrol khusus hanya bila terbukti perlu | Desain + frontend |
| Komponen baru di luar VKBlue/Gacha | Bangun sendiri dengan token dan kontrak a11y; catat di katalog | Frontend |
| Perubahan token inti | Lewat tinjauan desain + bukti kontras; dicatat di changelog | Desain |
| Lisensi proyek ini | MIT untuk VKBlue (pemilik = pemegang hak cipta); `CATATAN-LISENSI.md` mencatat gerbang terpenuhi | Pemilik proyek |
| Lisensi proyek lain yang memakai materi Gacha/Fairlead | Foldline Premium untuk komersial/klien; berhenti bila belum terverifikasi | Pemilik lisensi |

### 20.3 ADR-001: Shell VKBlue dengan sidebar yang dapat diciutkan

**Status:** Diterima — 31 Desember 2026 (pemilik produk)
**Menggantikan:** uraian shell Gacha (pil navigasi tengah + baris kedua tablet) sebagai shell proyek ini
**Terkait:** §8, §14, §19.2, [PRD Aplikasi Project Manager.md](../PRD%20Aplikasi%20Project%20Manager.md)

**Konteks**

- Proyek ini memakai VKBlue sebagai acuan visual. VKBlue sudah memakai sidebar 252 px + topbar 56 px di desktop, drawer di ≤ 960 px, dan dock 64 px di ≤ 760 px.
- Uraian shell Gacha di PRD v1.0 (pil navigasi di tengah header, baris kedua di 761–899 px, breakpoint 760/900/1000 px) berbeda dari VKBlue dan memicu anggapan bahwa kode berlaku di atas PRD. Anggapan itu bertentangan dengan hierarki dokumen: lisensi → PRD produk → PRD UI/UX → panduan → kode.
- Pengguna dengan banyak menu butuh area navigasi yang dapat diciutkan agar konten Board/daftar proyek tetap lebar, tanpa menghilangkan aksesibilitas.

**Keputusan**

1. **Shell resmi proyek ini adalah shell VKBlue** sebagaimana diuraikan di §8: desktop ≥ 961 px memakai sidebar 252 px (`var(--side-w)`) + topbar 56 px; sidebar dapat diciutkan menjadi rail ikon ±72 px dengan state cookie `vk-side` yang dibaca server (tanpa kilatan); toggle memakai `aria-expanded`/`aria-controls`; saat rail aktif tombol menu topbar tetap ada; item rail memakai tooltip + `aria-label`.
2. **≤ 960 px:** sidebar hilang; navigasi lewat tombol menu topbar + drawer `<dialog>`; **761–960 px tanpa dock**.
3. **≤ 760 px:** dock bawah 64 px berisi 4 item yang dipetakan ke menu proyek (Proyek, Board, Anggota, Menu), bukan menu HRIS.
4. **Breakpoint CSS:** 960 (sidebar → drawer), 760 (dock), 600 (bottom sheet/palet), 380 (pemadatan topbar). Tidak ada baris kedua tablet ala Gacha.
5. Adopsi ini dicatat di PRD v1.1 dan dokumen turunan (PANDUAN, PROMPT, CARA-PAKAI, AUDIT, CATATAN-LISENSI). Kode tidak berada di atas PRD; bila kode VKBlue berbeda dari PRD, perbedaannya dicatat sebagai ADR atau diperbaiki.

**Alternatif yang ditolak**

- **Pil navigasi tengah + baris kedua tablet ala Gacha:** ditolak karena bukan shell VKBlue, menambah kerumitan breakpoint 760/900/1000, dan menyulitkan penciutan navigasi saat konten padat.
- **Sidebar tetap tanpa rail:** ditolak karena menyita 252 px saat pengguna mengerjakan Board; rail memberi lebih banyak ruang tanpa kehilangan tujuan utama.
- **Mengandalkan kode sebagai sumber aturan di atas PRD:** ditolak karena melanggar hierarki sumber kebenaran (§5.2); perubahan shell harus lewat PRD + ADR.

**Konsekuensi**

- Proyek wajib memverifikasi ulang 1280, 1024, 900, 761, 760, dan 390 px untuk fokus, overflow, drawer, dan dock, termasuk state rail (cookie `vk-side`) tanpa kilatan.
- Implementasi VKBlue yang sudah ada perlu menambah rail, cookie `vk-side`, toggle, tooltip/`aria-label`, dan memperbaiki label dock < 12 px; perubahan kode dicatat di repo terpisah dari dokumen ini.
- Shell Gacha tetap berlaku sebagai referensi historis untuk proyek lain yang memang mengadopsi Gacha; PRD ini tidak menghapus kewajiban lisensi proyek lain.
- Jika di kemudian hari shell berubah, wajib ADR baru dan kenaikan versi PRD.

---

## 21. Rujukan dan riwayat perubahan

### Rujukan

- [AUDIT-UI-UX.md](./AUDIT-UI-UX.md) — bukti audit Gacha, temuan F1–F10, peta jalan; catatan audit VKBlue terpisah.
- [vkblue/CATATAN-RUJUKAN.md](./vkblue/CATATAN-RUJUKAN.md) — peta berkas dan aturan memakai salinan kode VKBlue (shell resmi, CSS, komponen, halaman).
- [vkblue/README.md](./vkblue/README.md) — dokumentasi VKBlue (token, fitur, struktur, lisensi).
- [PANDUAN-DESAIN.md](./PANDUAN-DESAIN.md) — ringkasan pola; shell resmi VKBlue di §5.
- [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) — prompt siap tempel untuk proyek baru, retrofit, satu halaman, audit, ekstraksi inti, dan PRD fitur tampilan.
- [CARA-PAKAI-SINGKAT.md](./CARA-PAKAI-SINGKAT.md) — langkah singkat memakai dokumen ini di OpenCode atau agen coding lain.
- [CATATAN-LISENSI.md](./CATATAN-LISENSI.md) — pemenuhan gerbang lisensi proyek ini.
- [PRD Aplikasi Project Manager.md](../PRD%20Aplikasi%20Project%20Manager.md) — PRD produk proyek ini.
- [LICENSE.md](../LICENSE.md) dan [vkblue/LICENSE.md](./vkblue/LICENSE.md) — lisensi MIT proyek/VKBlue.
- `vkblue/src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`, `vkblue/src/components/*` — implementasi acuan shell resmi.
- Repo Gacha eksternal (tidak ada di repo ini): `app_hrd`, `src/app/vk-blue.css`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md` bagian 11–12 — hanya referensi historis.

### Riwayat perubahan

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 31 Desember 2026 | Versi awal: standar adopsi untuk proyek baru dan retrofit, berdasarkan audit UI/UX Gacha; koreksi deskripsi navigasi laptop di panduan. |
| 1.1 | 31 Desember 2026 | Adopsi shell resmi VKBlue (sidebar 252 px + topbar 56 px, rail ±72 px dengan cookie `vk-side`, drawer ≤ 960 px, dock 64 px ≤ 760 px, breakpoint 960/760/600/380) lewat §8 dan ADR-001 §20.3; lisensi MIT + provenance + [CATATAN-LISENSI.md](./CATATAN-LISENSI.md) di §3.4; penegasan bahwa PRD berada di atas kode; perbaikan semua rujukan berkas putus (Gacha ditandai repo eksternal, berkas VKBlue nyata); sinkronisasi §9, §10, §14, §17, §19, §20.2, §21. |

---

**Akhir PRD.** Dokumen ini dipakai bersama `AUDIT-UI-UX.md` dan `PROMPT-UI-UX.md`. Untuk mulai bekerja, pilih prompt yang sesuai di `PROMPT-UI-UX.md`, isi placeholder, dan tempelkan ke agen atau developer.

