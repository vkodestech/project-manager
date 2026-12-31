# Prompt Siap Pakai: Adopsi UI/UX Gacha

**Tanggal:** 31 Desember 2026  
**Pasangan dokumen:** [AUDIT-UI-UX.md](./AUDIT-UI-UX.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md) (v1.1), [PANDUAN-DESAIN.md](./PANDUAN-DESAIN.md), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md), [LICENSE.md](../LICENSE.md)  
**Panduan singkat pemakaian:** [CARA-PAKAI-SINGKAT.md](./CARA-PAKAI-SINGKAT.md)

Kumpulan prompt ini untuk manusia atau agen coding yang ingin **memakai shell resmi VKBlue dan pola UI/UX Gacha** pada proyek baru, proyek yang sudah berjalan, atau satu halaman saja. VKBlue (folder `desain_sistem/vkblue/`, lisensi MIT) adalah acuan shell resmi yang diadopsi lewat PRD v1.1 dan ADR-001; Gacha adalah repo eksternal yang tidak ada di repo ini dan hanya rujukan historis. Semua prompt mengacu pada `PRD-UI-UX-REUSE.md` sebagai kontrak, `CATATAN-LISENSI.md` untuk status lisensi proyek ini, dan `AUDIT-UI-UX.md` sebagai daftar cacat Gacha yang tidak boleh diwarisi.

---

## 1. Cara memakai

1. **Letakkan berkas acuan di akar repo proyek tujuan** (atau di folder yang dapat dibaca agen): folder `desain_sistem/` berisi `PRD-UI-UX-REUSE.md`, `AUDIT-UI-UX.md`, `PANDUAN-DESAIN.md`, `CATATAN-LISENSI.md`, `PROMPT-UI-UX.md`, `CARA-PAKAI-SINGKAT.md`, `LICENSE.md`, dan `vkblue/` (kode serta `LICENSE.md` VKBlue), ditambah `LICENSE.md` di akar repo. Jangan menyalin seluruh aplikasi Gacha (repo eksternal) ke proyek baru; lihat prompt E untuk mengambil inti yang portabel.
2. **Selesaikan gerbang lisensi lebih dulu.** Prompt akan menghentikan pekerjaan bila lisensi belum jelas. Untuk proyek ini, VKBlue berlisensi MIT dan gerbang lisensi sudah **TERPENUHI** (lihat `CATATAN-LISENSI.md`; bukti `LICENSE.md` + `desain_sistem/vkblue/LICENSE.md`). Untuk proyek lain yang memakai materi Gacha/Fairlead dan untuk penggunaan komersial/klien, pastikan akun Foldline Premium sudah terverifikasi.
3. **Pilih satu prompt** di bagian 3 sesuai kebutuhan:

| Kode | Prompt | Kapan dipakai | Output utama | Mengubah kode? |
|---|---|---|---|---|
| **A** | Proyek baru dari nol | Belum ada UI/aplikasi | Fondasi + kerangka + primitif + irisan vertikal pertama | Ya |
| **B** | Retrofit proyek berjalan | Aplikasi sudah ada, ingin memakai UI/UX ini bertahap | Baseline, isolasi, shell, pilot, migrasi | Ya |
| **C** | Migrasi satu halaman/komponen | Ingin satu layar atau komponen mengikuti sistem | Halaman/komponen yang lulus DoD | Ya |
| **D** | Audit UI/UX terhadap PRD | Ingin menilai kesiapan tanpa mengubah kode | Laporan audit berbukti | Tidak (read-only) |
| **E** | Ekstrak kit inti portabel | Ingin inti sistem yang bersih dari domain Gacha | Kit inti tanpa logo/data/domain Gacha | Ya |
| **F** | Turunkan bagian “Tampilan” untuk PRD produk | Ingin aturan UI masuk ke PRD produk baru | Bagian PRD siap pakai | Tidak (dokumen) |
| **G** | Verifikasi rilis | Menjelang rilis/merge, ingin gerbang mutu | Laporan lulus/gagal + perbaikan penghalang rilis | Ya (terbatas) |
| **H** | Lanjutkan pekerjaan adopsi | Ada pekerjaan setengah jalan atau sesi baru | Irisan berikutnya sampai DoD + status diperbarui | Ya |

4. **Tempelkan Blok Aturan Wajib (bagian 2) sebelum atau sesudah prompt pilihan Anda.** Prompt A–H ditulis untuk bekerja bersama blok itu; jangan menghilangkan bagian yang relevan.
5. **Isi semua placeholder** `[NAMA PROYEK]`, `[STACK]`, `[RUTE PILOT]`, dan seterusnya. Hapus placeholder yang tidak relevan dengan memberi keputusan default dari PRD.
6. **Minta agen bekerja sampai terverifikasi, bukan berhenti di rencana.** Setiap prompt sudah menyatakan “jangan berhenti di rencana”. Bila agen tidak dapat melanjutkan karena lisensi, akses, atau lingkungan, ia wajib melaporkan penghalang itu secara eksplisit.
7. **Periksa laporan akhir** memakai format bagian 19.6 PRD: perubahan, berkas, perintah + hasil, bukti, risiko sisa. Jangan menerima klaim “sudah dites” tanpa perintah dan hasil.

### Tips agar hasilnya bagus

- Untuk proyek baru, **jangan memulai dari dasbor dekoratif**. Mulai dari satu alur kerja nyata (prompt A sudah memerintahkan ini).
- Untuk retrofit, jangan minta “migrasikan semua halaman sekaligus”. Pakai prompt B dengan batas pekerjaan rute pilot lebih dulu, lalu lanjutkan dengan prompt H.
- Bila agen tidak memiliki akses menjalankan server atau peramban, minta ia menuliskan perintah verifikasi yang belum dijalankan dan jangan mengklaim hasil visual.
- Jangan pernah meminta agen menyalin halaman Gacha utuh, logo Gacha, atau data contoh ke proyek lain.

---

## 2. Blok Aturan Wajib (tempelkan bersama prompt pilihan)

Salin blok berikut apa adanya. Blok ini berlaku untuk semua prompt A–H, kecuali bagian yang dinyatakan tidak relevan (misalnya prompt D yang read-only tetap wajib melapor, tetapi tidak mengubah kode).

```text
ATURAN WAJIB — ADOPSI UI/UX VKBLUE & GACHA

Peran dan sumber acuan:
- Baca LICENSE.md, CATATAN-LISENSI.md, PRD-UI-UX-REUSE.md, dan AUDIT-UI-UX.md sebelum mengubah apa pun. PANDUAN-DESAIN.md adalah ringkasan; bila berbeda, PRD-UI-UX-REUSE.md yang menang. Shell resmi adalah shell VKBlue (PRD bagian 8, ADR-001 §20.3); Gacha adalah repo eksternal, tidak ada di repo ini.
- Kode Gacha (repo eksternal) adalah contoh implementasi historis, bukan batas atas mutu. Jangan menyalin cacat F1–F10 dari AUDIT-UI-UX.md. Bila kode Gacha bertentangan dengan PRD, PRD yang menang; kode VKBlue pun tidak berada di atas PRD. Perbedaan kode VKBlue dicatat lewat ADR.
- Jangan menyalin logo, nama, maskot, data contoh, foto, CSV, NIK, rekening, gaji, halaman domain HRIS, kelas legacy, atau prompt Foldline ke proyek tujuan. Identitas dan domain milik proyek tujuan; data demo VKBlue (`Nusantara Group`, `Ratna Puspitasari`) juga tidak boleh dibawa.
- Jangan menambah UI kit atau library komponen pihak ketiga untuk meniru tampilan. Tailwind hanya boleh untuk layer dan utilitas sesuai PRD.
- Jangan menyalin atau menerbitkan ulang paket Gacha/CSS Fairlead sebagai template, source code, kursus, atau koleksi. Bila status lisensi belum jelas untuk jenis penggunaan proyek, BERHENTI sebelum menyalin aset dan tanyakan; lanjutkan hanya bagian yang tidak bergantung lisensi bila diminta. Untuk proyek ini, VKBlue berlisensi MIT dan gerbang lisensi sudah TERPENUHI (CATATAN-LISENSI.md).

Kontrak visual dan teknis:
- Token adalah sumber warna, radius, tipografi, dan jarak. Jangan menulis hex/rgb warna inti di komponen. Satu-satunya tempat hex inti adalah berkas token; pengecualian (kanvas/PDF) harus terdokumentasi.
- Pisahkan inti dan domain: komponen inti tidak boleh mengimpor aksi bisnis, basis data, atau model domain. Jangan memindahkan bisnis logic saat migrasi UI.
- Token terang dan gelap wajib lengkap. Tema mengikuti preferensi tersimpan; tidak ada kilatan tema yang salah.
- Tipografi mengikuti PRD (Funnel Display/Sans, Archivo untuk label; batas bawah teks UI 12 px; angka tabular; format uang/tanggal/jam proyek).
- Satu aksen biru untuk aksi utama/pilihan/perhatian. Status selesai massal tidak memakai bidang biru solid; status selalu punya ikon dan/atau teks, bukan warna saja.
- Kerangka (shell VKBlue resmi): desktop ≥ 961 px memakai sidebar 252 px (`--side-w`) + topbar 56 px (`--top-h`); sidebar dapat diciutkan menjadi rail ikon ±72 px dengan state cookie `vk-side` yang dibaca server tanpa kilatan, toggle `aria-expanded`/`aria-controls`, tombol menu topbar tetap ada saat rail, item rail memakai tooltip + `aria-label`. ≤ 960 px: sidebar hilang, navigasi lewat tombol menu topbar + drawer `<dialog>`; 761–960 px TANPA dock. ≤ 760 px: dock bawah 64 px berisi 4 item yang dipetakan ke menu proyek (bukan HRIS). Breakpoint CSS 960/760/600/380. Tidak ada header pil tengah atau baris kedua navigasi tablet ala Gacha. Menu mengikuti peran dan prefiks terpanjang. Jangan menyembunyikan h1 bersama menu mobile.
- Semua halaman memakai satu sistem. Jangan mencampur dua gaya visual dalam satu halaman.

Aksesibilitas (WCAG 2.2 AA, syarat rilis):
- Tepat satu h1 per halaman, termasuk 403, 404, galat, dan keadaan kosong. Halaman 404/403/galat berbahasa proyek dan berstatus HTTP benar; jangan biarkan 404 bawaan framework berbahasa asing.
- Semua fungsi selesai dengan keyboard. Fokus terlihat (outline 2,5 px, offset 3 px, kontras ≥ 3:1 di kedua tema) dan tidak terpotong.
- Dialog/laci modal: fokus masuk, terjebak, Escape menutup bila aman, fokus kembali ke pemicu; pemicu memakai aria-controls/aria-expanded sesuai pola. Panel/menu non-modal: peran dan nama sesuai, Tab tidak membuat fokus hilang tanpa penutupan.
- Daftar/papan dengan panel detail: setelah memilih item, aksi dapat dicapai dalam ≤ 3 perpindahan fokus, atau aksi tersedia langsung di item. Drag selalu punya alternatif keyboard/tombol.
- Di ≤ 760 px, SEMUA target non-inline minimal 44 × 44 px, termasuk tautan baris tabel (td a), tautan aksi .taut, item dock/menu/laci, dan kontrol formulir. Tautan inline dalam kalimat boleh memakai pengecualian WCAG 2.5.8 (≥ 24 px) dan harus terdaftar. Jangan mengulang aturan yang hanya mencakup td button.
- Reflow 320 px tanpa gulir horizontal halaman; dock/tujuan tidak boleh terpotong overflow hidden. Di 390 px juga 0 gulir horizontal.
- Semua isian berlabel terlihat dan terhubung; galat memakai aria-invalid + aria-describedby + role=alert dan fokus diarahkan dengan wajar. Tombol ikon bernama; gambar informatif ber-alt; tabel memakai scope dan kolom aksi berlabel tersembunyi.
- Kontras teks ≥ 4,5:1 (besar ≥ 3:1) dan komponen/fokus ≥ 3:1, diukur pada latar efektif termasuk pseudo-element, di kedua tema. axe “0 pelanggaran” bukan bukti kontras: tinjau semua item color-contrast incomplete secara manual.
- Teks kritis tidak boleh terpotong elipsis tanpa alternatif. prefers-reduced-motion dihormati. Grafik/peta/kanvas berlabel dan punya alternatif teks/keyboard.

Responsif dan keadaan:
- Uji 320, 360, 390, 760, 761, 900, 960, 1024, 1280 × 675, 1366 px; kedua tema. Beranda inti muat di 1280 × 675 tanpa gulir halaman; tabel lebar bergulir di dalam kartunya. Pastikan rail sidebar, drawer (≤ 960), dan dock (≤ 760) bekerja di lebar batasnya.
- Setiap daftar, formulir, dan panel dinamis punya keadaan memuat (skeleton tidak menggeser tata letak), kosong (sebab + langkah), gagal (alasan + coba lagi), berhasil, dan tidak berizin. Halaman 404/403 tersedia.
- Toast maksimal 3, role=status/aria-live=polite, sekitar 4,5 detik, di atas dock; galat penting tidak hanya di toast.

Cara kerja dan pelaporan:
- Bekerja langsung di repo. JANGAN berhenti di rencana, ringkasan, atau contoh kode di jawaban; implementasikan dan verifikasi. Jangan mengubah pekerjaan pengguna yang tidak terkait; jangan commit/push kecuali diminta.
- Jalankan perintah yang benar-benar ada di proyek (lint, typecheck, test, build, E2E, axe, pengukuran 44 px/overflow, tangkapan layar). Jika perintah tidak tersedia atau lingkungan tidak memungkinkan, tulis persis apa yang tidak dapat dijalankan dan mengapa; jangan mengklaim sudah diuji.
- Laporan akhir wajib memuat: (1) apa yang diubah dan mengapa, (2) berkas utama yang disentuh, (3) perintah verifikasi dan hasil nyatanya, (4) bukti yang dihasilkan dan lokasinya, (5) penyimpangan dari PRD yang disetujui, (6) keterbatasan, risiko sisa, dan pekerjaan lanjutan.
- Bila menemukan masalah lisensi, akses, atau data pribadi yang tidak bisa diselesaikan, berhenti dan laporkan; jangan menutupinya.
```

## 3. Prompt pilihan

Setiap prompt di bawah ini dimaksudkan untuk ditempel **bersama Blok Aturan Wajib di bagian 2**. Ganti semua `[...]` dengan nilai proyek Anda. Bila ada placeholder yang tidak relevan, tentukan keputusannya secara eksplisit, jangan dibiarkan kosong.

### Prompt A — Proyek baru dari nol

**Dipakai untuk:** proyek yang belum memiliki UI atau masih berupa kerangka kosong. Mengikuti PRD bagian 17 fase 0–4.

```text
Peran: lead frontend engineer yang membangun UI/UX produk dari nol.

Konteks proyek:
- Nama proyek: [NAMA PROYEK]
- Ringkasan produk dan pengguna: [DESKRIPSI SINGKAT]
- Stack dan package manager: [STACK, mis. Next.js App Router + PostgreSQL + Prisma + npm]
- Bahasa antarmuka: [BAHASA]; locale format: [LOCALE]
- Peran pengguna: [DAFTAR PERAN]
- Alur kerja nyata pertama yang akan dijadikan irisan vertikal: [ALUR, mis. daftar pengajuan → detail → setujui/tolak]
- Rute untuk alur itu: [RUTE, mis. /pengajuan dan /pengajuan/[id]]
- Identitas visual proyek (logo/nama/warna aksen bila sudah ada): [ASET ATAU "BELUM ADA — buat placeholder netral milik proyek"]

Tugas:
Bangun fondasi UI/UX proyek baru ini mengikuti PRD-UI-UX-REUSE.md dan Blok Aturan Wajib. Jangan berhenti di rencana atau contoh kode di jawaban; implementasikan langsung di repo sampai alur kerja pertama lulus DoD 19.3. Jangan menyalin halaman, logo, nama, data, atau domain Gacha.

Langkah yang harus dikerjakan:
1. Fase 0 — verifikasi gerbang lisensi PRD 3.3 dan baca CATATAN-LISENSI.md. Untuk proyek ini VKBlue berlisensi MIT dan gerbang sudah TERPENUHI; bila proyek memakai materi Gacha/Fairlead untuk penggunaan komersial/klien dan akun Foldline Premium belum jelas, berhenti dan laporkan sebelum menyalin aset visual. Catat keputusan lisensi, peran, rute, bahasa, dan identitas proyek di dokumen adopsi (mis. docs/ui-ux-adoption.md).
2. Fase 1 — siapkan token terang/gelap lengkap, font sesuai PRD 7.3, layer Tailwind bila stack memakainya, util format angka/tanggal, dan saklar tema tersimpan tanpa kilatan tema. tokens.css adalah satu-satunya sumber warna inti.
3. Fase 2 — bangun shell VKBlue resmi: desktop ≥ 961 px dengan sidebar 252 px (`--side-w`) + topbar 56 px (`--top-h`), sidebar dapat diciutkan menjadi rail ikon ±72 px (state cookie `vk-side` dibaca server tanpa kilatan, toggle `aria-expanded`/`aria-controls`, tombol menu topbar tetap ada saat rail, item rail ber-`aria-label` + tooltip); ≤ 960 px sidebar hilang dan navigasi lewat tombol menu topbar + drawer `<dialog>`; 761–960 px TANPA dock; ≤ 760 px dock bawah 64 px berisi 4 item yang dipetakan ke menu proyek (bukan HRIS). Breakpoint CSS 960/760/600/380. Tambahkan menu berbasis peran, pencarian, pemberitahuan, akun, tautan lewati konten, fokus setelah navigasi, serta halaman 403, 404, dan galat berbahasa proyek dengan HTTP benar dan satu h1. Ikuti kontrak fokus PRD 8.3 dan jangan mengulang cacat F3.
4. Fase 3 — bangun primitif inti PRD 9.1 dan matriks keadaan 9.2 secukupnya untuk alur pertama, dengan namespace inti yang tidak mengimpor domain. Uji keyboard, axe, target 44 px di HP, dan kedua tema. Jangan mengulang F1, F2, F5, F6, F7, F8, F9.
5. Fase 4 — implementasikan alur kerja pertama secara utuh dengan data nyata atau adapter data proyek: daftar/isi, detail, aksi, validasi, serta keadaan memuat, kosong, gagal + coba lagi, berhasil, tidak berizin, data banyak, dan teks panjang. Pilih template yang sesuai PRD bagian 10. Jika memakai papan/daftar+detail, pastikan aksi tercapai dalam ≤ 3 perpindahan fokus.
6. Tambahkan tes/otomatisasi yang wajar untuk proyek ini (unit untuk util/validasi, E2E untuk alur utama di 390 dan 1280 px, pemeriksaan axe dan overflow bila alat tersedia). Jangan mengklaim lulus tanpa menjalankannya.

Kriteria selesai tugas ini:
- Alur [ALUR] dapat diselesaikan dengan keyboard dan mouse, kedua tema, tanpa gulir horizontal di 320/390 px, dan lolos DoD 19.3. Shell VKBlue lulus di 1280, 1024, 900, 761, 760, dan 390 px (rail, drawer, dock).
- Halaman 403/404/galat tersedia dan tidak memakai halaman bawaan framework berbahasa asing.
- Tidak ada hex warna inti di komponen, tidak ada teks UI < 12 px, tidak ada target non-inline < 44 px di ≤ 760 px.
- Perintah lint, typecheck, test, build, dan E2E yang tersedia dijalankan; hasilnya dilaporkan apa adanya.

Akhiri dengan laporan enam butir sesuai PRD 19.6.
```

### Prompt B — Retrofit proyek yang sudah berjalan

**Dipakai untuk:** aplikasi lama yang ingin mengadopsi UI/UX ini tanpa mengubah kontrak bisnis. Batasi gelombang pertama pada rute pilot; lanjutkan halaman lain dengan Prompt H. Mengikuti PRD bagian 18 tahap R0–R4.

```text
Peran: lead frontend engineer yang memimpin retrofit UI bertahap pada aplikasi yang sudah berjalan.

Konteks proyek:
- Nama proyek: [NAMA PROYEK]
- Stack dan package manager: [STACK]
- Jenis penggunaan dan status lisensi (proyek ini: MIT VKBlue + CATATAN-LISENSI.md; proyek Gacha/Fairlead: Foldline): [PERSONAL/PEMBELAJARAN atau KOMERSIAL DENGAN PREMIUM TERVERIFIKASI]
- Rute pilot: [RUTE PILOT, mis. /pengajuan]
- Peran yang memakai rute pilot: [PERAN]
- Mekanisme flag/rollback yang tersedia atau yang akan dibuat: [FLAG/ROUTE GROUP/KONFIGURASI]
- Halaman/komponen yang TIDAK boleh berubah di gelombang ini: [DAFTAR]

Tugas:
Lakukan retrofit rute pilot ke UI/UX PRD-UI-UX-REUSE.md secara nyata di repo, tahap R0 sampai R4, sampai rute pilot lulus DoD 19.3. Jangan memigrasikan seluruh aplikasi sekaligus, jangan berhenti di rencana, dan jangan mengubah data, URL, autentikasi, otorisasi, perhitungan, atau alur bisnis. Jangan menyalin halaman atau domain Gacha.

Langkah yang harus dikerjakan:
1. R0 — ambil baseline sebelum mengubah kode: inventaris rute menghadap pengguna, peran, komponen, CSS/token lama; tangkapan 390 dan 1280 px kedua tema; axe dasar; waktu muat build produksi; daftar alur utama; petakan rute pilot ke template PRD bagian 10. Simpan sebagai dokumen/berkas bukti di repo. Verifikasi gerbang lisensi PRD 3.3; berhenti bila belum jelas.
2. R1 — isolasi fondasi: namespace/prefix baru untuk token dan CSS inti, impor berurutan, batasi reset agar tidak bocor ke halaman lama. Tunjukkan lewat perbandingan tangkapan bahwa halaman yang belum dimigrasi tidak berubah. Rollback tahap ini harus cukup dengan menghapus impor baru.
3. R2 — pasang shell VKBlue resmi (sidebar 252 px + topbar 56 px yang dapat diciutkan menjadi rail ±72 px dengan cookie `vk-side`; drawer lewat tombol menu ≤ 960 px; dock 64 px hanya ≤ 760 px; navigasi peran, pencarian, pemberitahuan, akun, tema, halaman 403/404/galat) sebagai pulau di balik flag untuk rute pilot. Pastikan kontrak fokus PRD 8.3 lulus dan CSS tidak bocor. Jangan memindahkan semua rute.
4. R3 — bangun primitif inti yang dibutuhkan dan adapter/pembungkus untuk kontrol lama tanpa mengubah logika bisnis. Uji keyboard, axe, 44 px di HP, kedua tema, dan pengurangan gerak.
5. R4 — migrasikan seluruh alur rute pilot: tampilan, keadaan memuat/kosong/gagal/berhasil/tidak berizin, validasi, fokus, bahasa, format tanggal/angka, serta aksi papan/daftar dalam ≤ 3 perpindahan fokus. Pertahankan perilaku bisnis dan kontrak API. Ukur sebelum–sesudah (axe, 44 px, overflow, waktu muat, tangkapan).
6. Pastikan rollback per rute dapat dilakukan dengan mematikan flag dan kembalikan tampilan lama; dokumentasikan langkahnya.

Yang dilarang:
- Mengubah rute, API, aturan otorisasi, atau skema data hanya demi kecocokan template.
- Menyisipkan CSS global yang mengubah halaman yang belum dimigrasi.
- Menghapus komponen/CSS lama sebelum nol referensi dan periode stabil.
- Mempertahankan dua kerangka untuk rute pilot yang sudah dinyatakan selesai tanpa keputusan tertulis.
- Menunda tes aksesibilitas sampai akhir.

Kriteria selesai gelombang ini:
- Rute [RUTE PILOT] lulus DoD 19.3 dan seluruh fungsi bisnisnya tidak regresi (tunjukkan tes/alur yang dijalankan).
- Halaman yang belum dimigrasi tidak berubah secara visual atau fungsional.
- Rollback terdokumentasi dan teruji sejauh aman.
- Laporan enam butir PRD 19.6 disertai bukti sebelum–sesudah.
```

### Prompt C — Satu halaman atau komponen

**Dipakai untuk:** adopsi mode D (PRD 18.6), ketika hanya satu halaman atau komponen yang boleh disentuh.

```text
Peran: frontend engineer yang memigrasikan satu halaman/komponen secara terisolasi.

Konteks:
- Nama proyek dan stack: [NAMA PROYEK], [STACK]
- Halaman/rute/komponen sasaran: [RUTE ATAU KOMPONEN]
- Template acuan PRD bagian 10 yang paling cocok: [TEMPLATE, mis. 10.2 Daftar + detail]
- Perilaku/data yang harus dipertahankan persis: [PERILAKU, API, VALIDASI, OTORISASI]
- Halaman lain yang wajib terbukti tidak berubah: [DAFTAR RUTE]
- Jenis penggunaan/lisensi: [STATUS]

Tugas:
Migrasikan hanya [RUTE ATAU KOMPONEN] agar mengikuti PRD-UI-UX-REUSE.md dan Blok Aturan Wajib, tanpa mengubah halaman lain dan tanpa mengubah logika bisnis. Implementasikan langsung di repo, jangan berhenti di rencana.

Langkah:
1. Audit singkat sasaran: struktur sekarang, kelas CSS yang terdampak, kontrak data/aksi, keadaan yang ada, dan bukti baseline (tangkapan + axe + overflow + target 44 px di 390/1280 px, kedua tema).
2. Terapkan token/primitif yang dibutuhkan dengan namespace atau cakupan yang ketat (scoped). Jangan menyentuh body global, reset global, atau CSS halaman lain. Jika isolasi tidak mungkin tanpa membocorkan gaya, berhenti dan laporkan opsi beserta dampaknya.
3. Bangun ulang tampilan halaman/komponen memakai template dan primitif PRD; lengkapi semua keadaan relevan (memuat, kosong, gagal + coba lagi, berhasil, tidak berizin), satu h1 untuk halaman, label/galat form, fokus dialog/laci/menu, target ≥ 44 px non-inline di ≤ 760 px, dan teks ≥ 12 px. Cegah cacat F1–F10 AUDIT-UI-UX.md.
4. Pertahankan kontrak dan perilaku bisnis; tambahkan atau sesuaikan tes di dekat tes yang sudah ada.
5. Verifikasi: jalankan lint/typecheck/test/build yang tersedia; bandingkan tangkapan halaman sasaran sebelum–sesudah dan halaman lain sesudah perubahan; jalankan axe kedua tema; ukur 44 px dan overflow di 320/390/760/761/900/960/1024/1280 px; pastikan rail, drawer, dan dock shell VKBlue tidak rusak.
6. Catat status adopsi satu halaman ini dan tentukan apakah ada migrasi lanjutan; jangan menandai seluruh aplikasi selesai.

Kriteria selesai:
- Halaman/komponen sasaran lulus DoD 19.3 dengan bukti.
- Halaman lain tidak berubah (bukti tangkapan/test).
- Tidak ada impor domain Gacha, data contoh, atau hex di luar berkas token.
- Laporan enam butir PRD 19.6.
```

### Prompt D — Audit UI/UX terhadap PRD (read-only)

**Dipakai untuk:** menilai kesiapan/kepatuhan tanpa mengubah kode. Prompt ini boleh dijalankan pada proyek lama sebelum retrofit atau pada hasil migrasi.

```text
Peran: auditor UI/UX dan aksesibilitas yang independen.

Konteks:
- Nama proyek: [NAMA PROYEK]
- Stack dan cara menjalankan aplikasi: [PERINTAH/URL]
- Cakupan rute: [DAFTAR RUTE ATAU "SEMUA RUTE UTAMA"]
- Peran yang diuji: [PERAN]
- Alat yang tersedia: [mis. Playwright, axe-core, Lighthouse, pembaca layar]
- Berkas laporan keluaran: [mis. docs/AUDIT-ADOSI-UIUX.md]

Tugas:
Audit cakupan di atas terhadap PRD-UI-UX-REUSE.md dan Blok Aturan Wajib. Ini tugas READ-ONLY: jangan mengubah kode aplikasi, konfigurasi, atau data. Satu-satunya berkas yang boleh ditulis adalah laporan audit di [BERKAS LAPORAN].

Langkah:
1. Baca PRD, AUDIT-UI-UX.md (terutama F1–F10), dan dokumen adopsi proyek bila ada. Catat versi/komit yang diaudit.
2. Periksa fondasi: kelengkapan token terang/gelap, hex di luar token, tipografi minimum 12 px, tema tanpa kilatan, font, dan pemisahan inti–domain.
3. Periksa shell VKBlue di 320, 390, 760, 761, 900, 960, 1024, 1280×675, 1366 px: sidebar 252 px + topbar 56 px (≥ 961 px), rail ±72 px (cookie `vk-side` tanpa kilatan; toggle `aria-expanded`/`aria-controls`; tombol menu topbar tetap ada; item rail ber-`aria-label` + tooltip), drawer lewat tombol menu ≤ 960 px, TANPA dock di 761–960 px, dock 64 px 4 item ≤ 760 px, menu peran, pencarian/pemberitahuan/akun, fokus, tautan lewati konten, halaman 403/404/galat. Tidak boleh ada pil tengah atau baris kedua tablet sebagai shell resmi.
4. Uji aksesibilitas terhadap seluruh kriteria A11Y-01..22 PRD 13.1: axe kedua tema pada 390 dan 1280 px, tinjau manual semua color-contrast incomplete, ukur target non-inline 44 px, keyboard seluruh alur utama, fokus dialog/laci/menu, ≤ 3 perpindahan fokus pada papan/daftar, label/galat, heading, dan teks kritis.
5. Periksa keadaan (memuat, kosong, gagal, berhasil, tidak berizin), bahasa/format, performa build produksi bila bisa, lisensi/identitas, dan tidak adanya data/logo/domain Gacha.
6. Untuk setiap temuan, tulis: ID, tingkat (Tinggi/Sedang/Rendah), kriteria PRD/A11Y yang dilanggar, bukti konkret (rute, viewport, tema, berkas/baris bila ada), reproduksi, dan perbaikan yang disarankan. Pisahkan "terverifikasi", "tidak dapat diverifikasi", dan "di luar cakupan"; jangan menyimpulkan lulus hanya karena axe 0 pelanggaran.

Kriteria selesai:
- Laporan memuat ringkasan eksekutif, skor kesiapan per area, tabel temuan berprioritas, bukti yang dihasilkan beserta lokasi, rute yang belum diaudit, dan rekomendasi urutan perbaikan.
- Tidak ada satu pun berkas aplikasi yang diubah; verifikasi dengan pemeriksaan perubahan repo dan laporkan.
- Akhiri dengan laporan enam butir PRD 19.6 (untuk audit, butir "perubahan" berisi "tidak ada perubahan kode").
```

### Prompt E — Ekstrak kit inti portabel

**Dipakai untuk:** mengambil token, primitif inti, dan pola kerangka yang bersih dari domain Gacha untuk dipakai ulang di proyek tujuan. Prompt ini tidak mengizinkan penerbitan ulang paket atau template.

```text
Peran: frontend engineer yang menyiapkan kit UI inti portabel.

Konteks:
- Proyek tujuan dan lokasi kit: [NAMA PROYEK], [FOLDER/PAKET TUJUAN]
- Stack dan package manager tujuan: [STACK]
- Prefix/namespace kit: [PREFIX, mis. ui-]
- Sumber acuan: repo Gacha di [LOKASI REPO GACHA] (berkas token, primitif, dan kerangka sesuai PRD bagian 7–9)
- Jenis penggunaan dan status lisensi (proyek ini: MIT VKBlue + CATATAN-LISENSI.md; proyek Gacha/Fairlead: Foldline): [PERSONAL/PEMBELAJARAN atau KOMERSIAL DENGAN PREMIUM TERVERIFIKASI]
- Rencana distribusi kit: [INTERNAL SAJA / AKAN DIPUBLIKASIKAN — jika akan dipublikasikan, jawab dulu pertanyaan lisensi di langkah 1]

Tugas:
Ekstrak kit inti yang portabel dan bersih dari domain Gacha ke [FOLDER/PAKET TUJUAN], mengikuti PRD-UI-UX-REUSE.md dan Blok Aturan Wajib. Jangan berhenti di rencana; implementasikan dan verifikasi. Jangan menyalin aplikasi Gacha utuh.

Langkah:
1. Gerbang lisensi: verifikasi izin menyalin, memodifikasi, dan mendistribusikan. Untuk proyek ini VKBlue berlisensi MIT dan gerbang sudah TERPENUHI (CATATAN-LISENSI.md). Lisensi Foldline melarang penjualan/penerbitan ulang sebagai template, source, kursus, atau koleksi; bila rencana distribusi tidak jelas izinnya, berhenti sebelum menyalin aset dan laporkan. Jangan menghapus atau mengubah atribusi yang diwajibkan.
2. Inventaris hanya bahan inti dari PRD 9.1, token 7.2, tipografi 7.3, bentuk/spasi 7.4, dan pola kerangka 8: token warna terang/gelap, style dasar, tombol, isian/form, kartu, tabel, dialog/laci, menu, toast, badge status, keadaan kosong/galat/memuat, serta util format. Jangan sertakan komponen atau halaman domain HRIS, aksi bisnis, panggilan basis data, atau model domain.
3. Salin atau tulis ulang (lebih disukai bila perlu membersihkan ketergantungan) ke namespace [PREFIX]. Hapus semua impor ke domain Gacha; ganti contoh data dengan data netral milik proyek. Jangan menyertakan logo, nama, maskot, foto, CSV, NIK, rekening, gaji, teks, atau prompt Foldline/Gacha.
4. Pastikan token menjadi satu-satunya sumber warna inti; lengkapi tema terang/gelap; hormati reduced motion; terapkan perbaikan kontrak fokus PRD 8.3 dan cegah F1–F10 AUDIT-UI-UX.md, terutama target 44 px non-inline di ≤ 760 px, heading h1, label form, dan status tidak hanya warna.
5. Buat halaman/lab internal untuk memeriksa semua primitif dalam kedua tema dan keadaan (default, hover, fokus, disabled, galat, memuat, kosong). Tambahkan tes komponen/a11y yang sesuai dengan stack.
6. Tulis README kit: asal-usul, versi PRD, daftar komponen, kontrak props/keadaan, batasan lisensi, cara memakai token, dan hal yang sengaja tidak disertakan (domain/aset Gacha). Catat bila kit hanya untuk penggunaan internal proyek.
7. Jalankan lint, typecheck, test, build, axe, dan pengukuran 44 px/overflow yang tersedia. Buktikan tidak ada referensi ke domain/aset Gacha (grep/impor).

Kriteria selesai:
- Kit dapat di-build dan dipakai tanpa repo Gacha; tidak ada impor ke domain atau data Gacha.
- Semua primitif lulus keyboard, axe terkonfirmasi, kedua tema, dan target 44 px di HP.
- README dan catatan lisensi tersedia; tidak ada paket yang diterbitkan ke publik tanpa izin.
- Laporan enam butir PRD 19.6.
```

### Prompt F — Turunkan bagian “Tampilan” untuk PRD produk

**Dipakai untuk:** menyusun bagian tampilan/UI-UX pada PRD produk baru berdasarkan PRD-UI-UX-REUSE.md, tanpa menulis kode.

```text
Peran: product designer/technical writer yang menerjemahkan sistem UI/UX menjadi kebutuhan produk.

Konteks:
- Nama produk: [NAMA PRODUK]
- Ringkasan produk, masalah, dan pengguna: [RINGKASAN]
- Peran pengguna dan hak akses: [DAFTAR PERAN]
- Alur kerja utama dan rute yang direncanakan: [DAFTAR ALUR/RUTE]
- Stack yang direncanakan: [STACK]
- Batasan merek/identitas: [LOGO, WARNA, FONT, BAHASA, LOCALE]
- Apakah proyek baru atau retrofit: [BARU/RETROFIT]
- Berkas keluaran: [mis. docs/PRD-PRODUK.md atau bagian yang akan disisipkan]

Tugas:
Tulis bagian PRD berjudul "Tampilan dan Pengalaman" untuk [NAMA PRODUK] yang siap ditempel ke PRD produk. Ini tugas dokumentasi: jangan menulis kode aplikasi dan jangan mengubah berkas selain [BERKAS KELUARAN]. Gunakan PRD-UI-UX-REUSE.md dan Blok Aturan Wajib sebagai sumber; jangan mengarang fakta produk yang tidak diberikan.

Isi yang wajib ada:
1. Tujuan pengalaman dan non-tujuan yang spesifik untuk produk ini.
2. Prinsip desain yang dipakai, termasuk hal yang tidak boleh dilakukan (anti-pola PRD 6) dan cacat F1–F10 yang wajib dicegah.
3. Keputusan identitas dan lisensi: status lisensi (proyek ini: MIT VKBlue + CATATAN-LISENSI.md; atau Foldline Premium bila proyek memakai materi Gacha/Fairlead), bahasa, locale, format tanggal/angka/uang, serta identitas visual proyek.
4. Kerangka: shell VKBlue resmi sesuai breakpoint (sidebar 252 px + topbar 56 px dengan rail ±72 px di ≥ 961 px; drawer lewat tombol menu di ≤ 960 px tanpa dock di 761–960 px; dock 64 px hanya ≤ 760 px), daftar menu per peran, pencarian, pemberitahuan, akun, tema, halaman 403/404/galat, dan fokus.
5. Fondasi visual: token/warna, tipografi, radius, spasi, ikon, gerak, tema terang/gelap — rujuk nilai PRD atau tuliskan keputusan produk bila berbeda.
6. Peta rute → template PRD bagian 10, komponen inti yang dipakai, komponen khusus domain yang perlu dibuat, serta keadaan wajib per layar (memuat, kosong, gagal, berhasil, tidak berizin, data banyak, teks panjang).
7. Kriteria penerimaan aksesibilitas yang terukur (turunan A11Y-01..22) dan matriks QA viewport (320, 360, 390, 760, 761, 900, 960, 1024, 1280×675, 1366; kedua tema).
8. Rencana adopsi: fase proyek baru (PRD 17) atau tahap retrofit + rute pilot + rollback (PRD 18), checklist DoD yang relevan, dan bukti yang harus diserahkan.
9. Daftar keputusan terbuka dan asumsi produk. Tandai setiap asumsi dengan [ASUMSI] dan setiap keputusan yang perlu dikonfirmasi dengan [PERLU KEPUTUSAN]; jangan menyamarkannya sebagai fakta.

Kriteria selesai:
- Bagian PRD konsisten dengan PRD-UI-UX-REUSE.md, memakai istilah dan nomor rujukan yang sama, serta dapat langsung dipakai tim produk/engineering.
- Tidak ada requirement Gacha-specific (logo, data, domain HRIS) yang terbawa kecuali sebagai larangan.
- Akhiri dengan ringkasan berkas yang diubah dan daftar pertanyaan terbuka; tidak perlu mengklaim verifikasi kode karena tidak ada kode yang diubah.
```

### Prompt G — Verifikasi rilis dan perbaikan penghalang

**Dipakai untuk:** gerbang sebelum merge/rilis. Prompt ini menjalankan pemeriksaan, memperbaiki pelanggar stop-ship secara terbatas, lalu melaporkan lulus/gagal.

```text
Peran: release-quality engineer untuk UI/UX dan aksesibilitas.

Konteks:
- Proyek, stack, dan package manager: [NAMA PROYEK], [STACK]
- Cakupan rute yang diverifikasi: [DAFTAR RUTE]
- Peran yang diuji: [PERAN]
- Cara menjalankan build produksi dan URL/pratinjau: [PERINTAH/URL]
- Mekanisme autentikasi data uji yang aman (jangan memakai data produksi/PII): [CARA]
- Batas perbaikan yang diizinkan: [mis. hanya penghalang rilis; jangan refactor arsitektur]

Tugas:
Jalankan gerbang rilis PRD bagian 19 terhadap cakupan di atas. Perbaiki di repo hanya pelanggar yang termasuk kondisi stop-ship PRD 19.5 atau kegagalan kriteria rilis, lalu jalankan ulang verifikasinya. Jangan berhenti di laporan; jangan menurunkan ambang, menonaktifkan aturan/axe, melewati tes, atau menyembunyikan kegagalan untuk membuat laporan hijau. Jangan mengubah logika bisnis di luar kebutuhan perbaikan UI.

Langkah:
1. Periksa skrip dan konfigurasi proyek; tentukan perintah nyata untuk lint, typecheck, tes, build produksi, E2E, axe, pengukuran target 44 px, dan reflow. Catat perintah yang tidak tersedia.
2. Jalankan pemeriksaan otomatis: lint, typecheck, tes, build; rute × tema (terang/gelap) × viewport 390 dan 1280 untuk axe; target non-inline ≥ 44 px di 320 dan 390; overflow horizontal di 320, 360, 390, 760, 761, 900, 960, 1024, 1280, 1366; muat beranda di 1280×675. Tinjau manual semua temuan color-contrast incomplete.
3. Lakukan pemeriksaan manual: keyboard seluruh alur utama; fokus awal/terkembalikan dan trap pada dialog/laci/menu; shell VKBlue lulus di 1280, 1024, 900, 761, 760, 390 (rail ±72 px + cookie `vk-side` tanpa kilatan + toggle `aria-expanded`/`aria-controls`; tombol menu topbar tetap ada saat rail; item rail tooltip + `aria-label`; drawer ≤ 960 tanpa dock di 761–960; dock 64 px 4 item hanya ≤ 760 px); ≤ 3 perpindahan fokus ke aksi pada papan/daftar; label dan galat form; heading tepat satu h1 per rute termasuk 403/404/galat; bahasa halaman keadaan; status tidak hanya warna; teks kritis tidak terpotong; tanggal/angka sesuai locale; reduced motion; zoom 200%/400% bila bisa.
4. Periksa lisensi dan kebersihan: tidak ada logo/nama/data contoh/domain Gacha atau PII di kode, tangkapan, PDF, maupun data uji. Bila ada masalah lisensi atau PII yang tidak dapat diselesaikan, BERHENTI dan laporkan sebagai stop-ship.
5. Perbaiki penghalang rilis dengan perubahan terkecil yang benar dan sesuai pola proyek; tambahkan/perbarui tes regresi untuk setiap perbaikan. Jangan memperbaiki temuan kosmetik di luar cakupan tanpa mencatatnya.
6. Jalankan ulang semua pemeriksaan yang terdampak dan simpan bukti (tangkap 390/1280 kedua tema, hasil axe, catatan keyboard, ukuran 44 px/overflow, hasil performa). Jika tes tidak bisa dijalankan karena lingkungan, tulis persis perintah dan galatnya.

Kriteria selesai:
- Tabel lulus/gagal per kriteria PRD 19.2 dan 19.3 dengan bukti; tidak ada status "lulus" tanpa bukti.
- Tidak ada kondisi stop-ship PRD 19.5 yang tersisa; bila ada yang tidak dapat diperbaiki, nyatakan rilis TIDAK SIAP dan jelaskan.
- Laporan enam butir PRD 19.6, termasuk daftar peringatan/risiko sisa dan perintah yang belum dapat dijalankan.
```

### Prompt H — Lanjutkan pekerjaan adopsi yang sudah berjalan

**Dipakai untuk:** melanjutkan sesi/pekerjaan adopsi yang tertunda, baik proyek baru maupun retrofit, tanpa mengulang crawler atau audit yang sudah selesai.

```text
Peran: lead frontend engineer yang melanjutkan adopsi UI/UX dari kondisi saat ini.

Konteks:
- Nama proyek dan stack: [NAMA PROYEK], [STACK]
- Dokumen status/baseline/rollback: [LOKASI DOKUMEN ADOPSI]
- Tahap/fase terakhir yang dilaporkan selesai: [mis. R4 pilot / Fase 4 alur pertama]
- Pekerjaan berikutnya yang diminta: [IRISAN BERIKUTNYA, mis. migrasikan /pengajuan/baru atau selesaikan F3/F4]
- Rute yang sudah selesai dan tidak boleh regresi: [DAFTAR RUTE]
- Kendala yang diketahui: [KENDALA ATAU "TIDAK ADA"]

Tugas:
Lanjutkan adopsi UI/UX proyek ini sesuai PRD-UI-UX-REUSE.md dan Blok Aturan Wajib. Mulai dengan memeriksa kondisi nyata di repo, jangan hanya mempercayai ringkasan sebelumnya. Implementasikan irisan berikutnya sampai lulus DoD 19.3, lalu perbarui dokumen status. Jangan berhenti di rencana. Jangan mengulang audit/crawl penuh bila baseline dan bukti sudah ada dan masih relevan.

Langkah:
1. Verifikasi status aktual: baca dokumen adopsi, periksa perubahan repo/berkas terkait, jalankan pemeriksaan cepat yang tersedia, dan konfirmasi rute yang sudah selesai. Jika status dokumen tidak cocok dengan kode, catat selisihnya dan tentukan pekerjaan berdasarkan kode nyata.
2. Verifikasi ulang gerbang lisensi bila jenis penggunaan atau aset proyek berubah; berhenti bila ada masalah lisensi/PII yang belum selesai.
3. Tentukan irisan terkecil berikutnya sesuai urutan PRD 17/18. Pilih [IRISAN BERIKUTNYA] bila masih masuk akal; bila tidak, jelaskan pilihan pengganti. Untuk retrofit, jangan menambah cakupan halaman tanpa memperbarui mekanisme flag/rollback.
4. Untuk rute/komponen yang dilanjutkan: ambil baseline seperlunya, implementasikan sesuai template dan primitif PRD, lengkapi semua keadaan relevan, perbaiki cacat F1–F10 yang muncul, pertahankan kontrak bisnis, dan jaga shell VKBlue resmi (rail ±72 px, drawer ≤ 960 px, dock 64 px hanya ≤ 760 px, tanpa dock di 761–960 px). Jangan menyalin aset/domain Gacha.
5. Jalankan verifikasi nyata: lint, typecheck, tes, build, E2E alur, axe kedua tema di 390/1280, 44 px non-inline di 320/390, reflow di seluruh viewport matriks, keyboard, kontras manual, serta regresi rute yang sudah selesai.
6. Perbarui dokumen adopsi: rute selesai, bukti baru, penyimpangan PRD, keputusan terbuka, risiko sisa, rollback, dan langkah berikutnya. Jangan menandai rute selesai bila DoD belum terbukti.

Kriteria selesai:
- [IRISAN BERIKUTNYA] lulus DoD 19.3 dengan bukti dan tidak meregresikan rute yang sudah selesai.
- Dokumen adopsi mencerminkan kondisi kode dan bukti terbaru.
- Laporan enam butir PRD 19.6, ditambah status keseluruhan adopsi (rute selesai / total, tahap sekarang, risiko).
```

## 4. Pola penggunaan berurutan

- **Proyek baru:** A → H untuk setiap irisan berikutnya → G sebelum rilis.
- **Proyek lama:** D (baseline, bila belum ada) → B untuk rute pilot → H untuk gelombang berikutnya → G sebelum rilis.
- **Satu halaman/komponen:** C → G terbatas pada halaman itu.
- **Menyiapkan bahan untuk tim produk:** F; bila perlu menilai proyek yang sudah ada lebih dulu, jalankan D.
- **Mengambil inti untuk proyek lain:** E setelah gerbang lisensi lolos, lalu lanjutkan dengan A, B, atau C.

Setiap prompt harus tetap ditempel bersama **Blok Aturan Wajib (bagian 2)**. Jika agen berhenti sebelum kriteria selesai, minta ia melanjutkan dengan Prompt H dan tunjukkan dokumen status/bukti yang sudah ada.

