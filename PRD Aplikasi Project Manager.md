# PRD: Aplikasi Project Manager

**Versi:** 1.0 (final)
**Tanggal:** 31 Desember 2026
**Status:** Final — kontrak implementasi yang mengikat
**Pemilik produk:** Pemilik `project-man`
**Dokumen terkait:** [PRD-UI-UX-REUSE.md](./desain_sistem/PRD-UI-UX-REUSE.md) v1.1, [AUDIT-UI-UX.md](./desain_sistem/AUDIT-UI-UX.md), [PANDUAN-DESAIN.md](./desain_sistem/PANDUAN-DESAIN.md), [CATATAN-LISENSI.md](./desain_sistem/CATATAN-LISENSI.md), [LICENSE.md](./LICENSE.md), [vkblue/LICENSE.md](./desain_sistem/vkblue/LICENSE.md)

## 1. Ringkasan dan tujuan

Produk ini adalah aplikasi web project manager untuk tim pengembang. Satu tempat untuk mencatat proyek, membagi tugas, dan memantau progres tanpa harus bertanya status lewat pesan.

**Tujuan MVP:**

- Anggota tim tahu apa yang harus dikerjakan, siapa penanggung jawabnya, dan kapan tenggatnya.
- Status setiap tugas dan progres proyek terlihat langsung di papan tanpa rapat tambahan.
- Satu akun dapat menjadi anggota lebih dari satu tim, dengan data yang terisolasi antar-tim.

**Ukuran keberhasilan MVP:**

- Proyek baru beserta tugas pertamanya dapat dibuat dalam kurang dari 5 menit.
- 80% anggota tim memperbarui tugas setiap minggu pada bulan pertama.
- Tidak ada temuan kebocoran data antar-tim pada tes isolasi API dan UI yang diwajibkan.

## 2. Keputusan final

Keputusan berikut sudah final per 31 Desember 2026 dan tidak perlu ditanyakan lagi:

| Hal | Keputusan |
|---|---|
| Status dokumen | Final v1.0; menggantikan draf lama |
| Pemilik produk | Pemilik `project-man` |
| Stack | Next.js App Router + PostgreSQL + Prisma |
| Package manager | `npm` (lockfile `package-lock.json`) |
| Cakupan tim | Multi-team sejak MVP |
| Target rilis | Hari 1: dokumen dan fondasi siap. Hari 2–3: autentikasi + daftar proyek + Board |
| Shell UI | Shell resmi VKBlue v1.1 (lihat PRD-UI-UX-REUSE.md §8 dan ADR-001 §20.3) |
| Lisensi | MIT 2026 untuk VKBlue, hak cipta "Pemilik project-man"; gerbang lisensi TERPENUHI di [CATATAN-LISENSI.md](./desain_sistem/CATATAN-LISENSI.md) |

## 3. Pengguna dan peran

Aplikasi memakai **tim** sebagai batas kepemilikan data. Setiap pengguna dapat memiliki keanggotaan di satu atau banyak tim.

| Peran | Cakupan | Ringkasan |
|---|---|---|
| **ADMIN** tim | Satu tim | Mengelola tim, anggota, undangan, dan proyek; dapat mengerjakan tugas seperti MEMBER |
| **MEMBER** tim | Satu tim | Melihat proyek aktif tim dan mengerjakan tugas, checklist, serta komentar |
| Pengguna terautentikasi tanpa keanggotaan | — | Hanya melihat undangan yang ditujukan kepadanya; tidak dapat melihat data tim lain |

Ketentuan keanggotaan:

- Setiap tim memiliki **minimal satu ADMIN**.
- **ADMIN terakhir tidak boleh keluar, dihapus, diturunkan menjadi MEMBER, atau dibiarkan keluar dari tim.** Sistem wajib menolak aksi tersebut dengan pesan yang menyebut bahwa harus ada ADMIN lain lebih dulu (mempromosikan anggota lain menjadi ADMIN).
- Pengguna yang bukan anggota tim tidak boleh mengetahui keberadaan tim, proyek, tugas, komentar, atau undangan tim tersebut.

## 4. Ruang lingkup

### 4.1 Termasuk dalam MVP

- Autentikasi: daftar, masuk, keluar, lupa kata sandi, atur ulang kata sandi.
- Tim: keanggotaan multi-tim, undangan lewat email, perubahan peran, keluar tim.
- Proyek: daftar, buat, ubah, arsipkan, pulihkan; nama unik per tim.
- Tugas: buat, ubah, hapus, pindah status di Board, urutan posisi tersimpan, prioritas, penanggung jawab, tenggat.
- Board 4 kolom: TODO, IN_PROGRESS, REVIEW, DONE.
- Checklist item pada tugas.
- Komentar pada tugas.
- Progres proyek: jumlah tugas Done dibagi total tugas.
- Keadaan kosong, memuat, galat, berhasil, dan tidak berizin di setiap layar utama.

### 4.2 Di luar lingkup MVP

- Dashboard analitik/ringkasan lintas proyek.
- Tampilan List atau Kalender sebagai pengganti Board.
- Halaman pengaturan profil mandiri (di luar ganti kata sandi lewat alur lupa kata sandi).
- Notifikasi dalam aplikasi atau email selain email undangan dan atur ulang kata sandi.
- Lampiran file.
- Aplikasi mobile native.
- Pelacakan waktu (time tracking).
- Penagihan/billing dan langganan.
- Integrasi GitHub/GitLab: **belum diputuskan** (lihat bagian 12).

## 5. Arsitektur dan stack final

| Lapisan | Pilihan |
|---|---|
| Framework | Next.js App Router (React + TypeScript ketat) |
| Database | PostgreSQL |
| ORM/migrasi | Prisma; perubahan skema hanya lewat migration |
| Package manager | `npm` |
| Gaya | CSS token VKBlue (`src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`); tidak menambah UI kit baru |
| Shell | VKBlue `AppShell`/`IsiSamping`: sidebar 252 px + topbar 56 px, rail ±72 px, drawer ≤ 960 px, dock 64 px ≤ 760 px |
| Tes | Unit/integrasi + Playwright E2E + axe-core; tes isolasi API dan UI wajib |
| Bahasa | Indonesia; locale format `id-ID` |

Prinsip implementasi:

- Validasi input di batas server (route handler/server action) dengan skema bersama; jangan mengandalkan validasi klien saja.
- Setiap query data tim wajib difilter `teamId` dari keanggotaan pengguna yang diverifikasi di server.
- Logika bisnis berada di lapisan domain/service, bukan di komponen tampilan.
- Rahasia (kunci sesi, kredensial email, URL database) hanya di environment server; tidak pernah masuk bundle klien.

## 6. Model data

Semua ID menggunakan UUID (atau CUID yang konsisten); semua waktu disimpan UTC. Kolom `createdAt`/`updatedAt` ada di semua tabel utama.

| Entitas | Kolom wajib | Aturan |
|---|---|---|
| **User** | `id`, `email` unik lowercase, `name`, `passwordHash`, `createdAt`, `updatedAt` | Email disimpan dan dibandingkan dalam lowercase setelah trim |
| **Team** | `id`, `name`, `createdAt`, `updatedAt` | Nama tim wajib 1–80 karakter |
| **TeamMembership** | `id`, `teamId`, `userId`, `role` (`ADMIN`/`MEMBER`), `createdAt` | Unik (`teamId`, `userId`); minimal satu `ADMIN` per tim ditegakkan di transaksi |
| **TeamInvitation** | `id`, `teamId`, `email` lowercase, `role` (`ADMIN`/`MEMBER`), `tokenHash` unik, `expiresAt`, `acceptedAt`, `revokedAt`, `invitedById`, `createdAt` | Token mentah hanya dikirim lewat email; DB menyimpan hash. Status efektif: PENDING, ACCEPTED, REVOKED, EXPIRED |
| **Project** | `id`, `teamId`, `name`, `description`, `archivedAt`, `createdById`, `createdAt`, `updatedAt` | Nama unik per tim secara case-insensitive (trim); arsip = `archivedAt` terisi |
| **Task** | `id`, `projectId`, `title`, `description`, `status` (`TODO`/`IN_PROGRESS`/`REVIEW`/`DONE`), `priority` (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), `assigneeId` (opsional), `dueDate` (opsional, tanggal), `position`, `version`, `createdById`, `createdAt`, `updatedAt` | `assigneeId` harus anggota tim proyek; `position` menentukan urutan dalam kolom; `version` untuk kontrol konkurensi |
| **ChecklistItem** | `id`, `taskId`, `content`, `isDone`, `position`, `createdAt`, `updatedAt` | Terurut `position`; ikut terhapus saat tugas dihapus |
| **Comment** | `id`, `taskId`, `authorId`, `body`, `createdAt`, `updatedAt` | Ikut terhapus saat tugas dihapus; penulis ditampilkan dengan nama dan waktu |
| **PasswordResetToken** | `id`, `userId`, `tokenHash` unik, `expiresAt`, `usedAt`, `createdAt` | Valid 1 jam, sekali pakai; token mentah hanya dikirim lewat email |
| **Session** | `id`, `userId`, `tokenHash` unik, `expiresAt`, `createdAt`, `revokedAt` | Sesi server-side; token sesi disimpan di cookie `HttpOnly`, `Secure`, `SameSite=Lax` |

Aturan turunan:

- **Progres proyek** = jumlah tugas berstatus `DONE` ÷ total tugas proyek. Jika total tugas = 0, teks yang ditampilkan adalah **"Belum ada tugas"** (bukan 0%, bukan NaN). Bila total > 0, persentase dibulatkan ke bilangan bulat terdekat.
- Menghapus tugas menurunkan total dan, bila tugas itu `DONE`, jumlah Done; progres dihitung ulang.
- Mengarsipkan proyek tidak menghapus tugas, checklist, atau komentar. Proyek arsip bersifat baca-saja dan hanya terlihat oleh ADMIN.

## 7. Matriks izin per tim

Izin berlaku **per tim**. Keanggotaan di tim A tidak memberi akses apa pun ke tim B. Aksi yang tidak diizinkan karena peran mengembalikan **403**; sumber daya yang berada di luar keanggotaan pengguna mengembalikan **404** (tidak membocorkan keberadaan).

| Aksi | ADMIN tim | MEMBER tim |
|---|---|---|
| Melihat tim, daftar anggota, dan proyek aktif | Ya | Ya |
| Mengubah nama/pengaturan tim | Ya | Tidak |
| Mengundang anggota baru (email + peran) | Ya | Tidak |
| Membatalkan atau mengirim ulang undangan | Ya | Tidak |
| Menerima undangan | Ya, bila email cocok | Ya, bila email cocok |
| Mengubah peran anggota lain | Ya | Tidak |
| Menghapus anggota lain | Ya | Tidak |
| Keluar dari tim | Ya, kecuali ADMIN terakhir | Ya |
| Membuat proyek | Ya | Tidak |
| Mengubah proyek | Ya | Tidak |
| Mengarsipkan / memulihkan proyek | Ya | Tidak |
| Melihat proyek arsip | Ya | Tidak |
| Melihat detail proyek aktif | Ya | Ya |
| Membuat, mengubah, menghapus tugas di proyek aktif | Ya | Ya |
| Menetapkan penanggung jawab tugas | Ya | Ya |
| Memindahkan tugas di Board dan mengubah posisi | Ya | Ya |
| Menambah, mencentang, menghapus checklist | Ya | Ya |
| Menulis komentar | Ya | Ya |
| Menghapus komentar | Ya (semua) | Hanya miliknya sendiri |
| Melihat aktivitas proyek arsip | Ya | Tidak (404/403) |

Penegakan:

- ADMIN terakhir yang mencoba keluar, dihapus oleh ADMIN lain, atau diturunkan perannya harus ditolak (409/422) sampai ada ADMIN lain. Menghapus ADMIN saat masih ada ADMIN lain boleh.
- Semua pemeriksaan izin dilakukan di server, bukan hanya menyembunyikan tombol.
- Setiap endpoint/route data tim memverifikasi keanggotaan (`teamId`, `userId`) sebelum mengambil data apa pun.

## 8. Kebutuhan fungsional dan kriteria terima

Setiap butir F1–F8 harus dapat diuji otomatis atau dengan langkah tes yang terdokumentasi.

### F1 — Daftar, masuk, keluar

- Daftar dengan nama, email, dan kata sandi. Email unik (case-insensitive) dan disimpan lowercase.
- Kata sandi minimal **8 karakter**; tolak di server dengan pesan yang menyebut batas minimum.
- Kata sandi disimpan sebagai **hash argon2id atau bcrypt (cost ≥ 12)**; tidak pernah dalam bentuk teks biasa atau dapat didekripsi.
- Pesan galat kredensial salah bersifat **generik** (tidak membedakan "email tidak terdaftar" dan "kata sandi salah").
- Sesi dibuat setelah daftar/masuk berhasil, dengan cookie aman; keluar mencabut sesi di server dan menghapus cookie.
- **Rate limit:** maksimal 5 percobaan masuk gagal per akun+IP dalam 15 menit; setelah itu ditolak dengan `429` dan `Retry-After`. Daftar dibatasi 10 percobaan per jam per IP. Rate limit juga berlaku untuk reset kata sandi (lihat F2).
- Pengguna yang belum masuk diarahkan ke halaman masuk; tidak ada data tim yang bocor sebelum autentikasi.
- Setelah keluar, tombol Back browser tidak menampilkan data terautentikasi dari cache.

### F2 — Lupa dan atur ulang kata sandi

- Permintaan reset selalu menampilkan pesan sukses generik yang sama, baik email terdaftar maupun tidak (mencegah enumerasi akun).
- Token reset dibuat acak kriptografis (≥ 32 byte), **hanya hash** yang disimpan di `PasswordResetToken.tokenHash`, dan token mentah hanya dikirim lewat email ke alamat terdaftar.
- Masa berlaku token **1 jam**; token **sekali pakai** (`usedAt` diisi saat berhasil; percobaan ulang ditolak).
- Token kedaluwarsa, sudah dipakai, tidak dikenal, atau milik pengguna lain ditolak dengan pesan yang tidak membocorkan detail.
- Permintaan reset dibatasi 3 kali per jam per email+IP.
- Setelah reset berhasil, semua sesi aktif pengguna dicabut dan pengguna diarahkan ke halaman masuk.
- Email reset memuat tautan dengan token; token tidak pernah muncul di log aplikasi.

### F3 — Kelola proyek

- ADMIN dapat membuat proyek dengan nama dan deskripsi opsional. **Nama proyek unik per tim** (case-insensitive, trim); duplikat ditolak dengan `409` dan pesan yang menunjuk kolom nama.
- ADMIN dapat mengubah nama/deskripsi proyek; aturan unik tetap berlaku.
- ADMIN dapat mengarsipkan proyek (`archivedAt` diisi). Proyek arsip:
  - hilang dari daftar proyek aktif milik MEMBER (MEMBER mendapat 404 saat membuka langsung);
  - terlihat oleh ADMIN pada filter "Arsip" dan dapat dipulihkan;
  - baca-saja selama arsip: tombol/aksi ubah, tambah tugas, pindah kartu, checklist, dan komentar dinonaktifkan di UI dan ditolak di server.
- Daftar proyek menampilkan nama, jumlah tugas, progres (atau "Belum ada tugas"), dan status arsip untuk ADMIN.
- Proyek anggota tim lain tidak pernah muncul dan mengembalikan 404 bila URL-nya ditebak.

### F4 — Anggota tim dan undangan

- Hanya ADMIN yang dapat mengundang anggota lewat email dengan peran `ADMIN` atau `MEMBER`.
- Email undangan disimpan dan diproses dalam **lowercase** setelah trim.
- Undangan menyimpan **hash token** (bukan token mentah); token mentah dikirim lewat email. Undangan berlaku 7 hari dan tidak dapat dipakai ulang setelah `acceptedAt` atau `revokedAt` terisi.
- Penerima harus masuk dengan email yang **sama persis** (lowercase) dengan email undangan untuk menerima; pengguna lain ditolak.
- Undangan untuk email yang sudah menjadi anggota aktif ditolak (409) atau tidak menduplikasi keanggotaan.
- ADMIN dapat membatalkan undangan PENDING dan mengirim ulang undangan (token lama tidak berlaku).
- ADMIN dapat mengubah peran MEMBER ↔ ADMIN dan menghapus anggota, dengan pengecualian ADMIN terakhir (bagian 7).
- MEMBER dapat keluar dari tim; ADMIN terakhir tidak dapat keluar sebelum mempromosikan ADMIN lain.
- Menerima undangan menambah `TeamMembership` dan langsung memberi akses sesuai peran.

### F5 — Kelola tugas

- Tugas memiliki judul wajib (1–200 karakter), deskripsi opsional, status, prioritas, penanggung jawab opsional, dan tenggat opsional.
- Status: `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Prioritas: `LOW`, `MEDIUM`, `HIGH`, `URGENT`. Nilai di luar enum ditolak `422`.
- Penanggung jawab harus anggota tim proyek; pengguna di luar tim ditolak `422`.
- Tenggat berupa tanggal (tanpa waktu); tanggal tidak valid ditolak; tanggal yang sudah lewat tetap boleh disimpan tetapi ditandai terlambat di UI.
- Board menampilkan 4 kolom sesuai status dan menghitung jumlah tugas per kolom.
- **Hapus tugas** harus memakai dialog konfirmasi yang menyebut judul tugas dan akibatnya: checklist dan komentar ikut terhapus, serta progres proyek dihitung ulang. Setelah konfirmasi:
  - tugas, seluruh `ChecklistItem`, dan seluruh `Comment` terkait terhapus (cascade);
  - posisi tugas lain di kolom yang sama dirapikan;
  - progres dan jumlah tugas proyek diperbarui;
  - fokus dikembalikan ke elemen yang wajar dan perubahan diumumkan.
- Membatalkan dialog tidak mengubah data.

### F6 — Board 4 kolom

- Empat kolom: **TODO**, **IN_PROGRESS**, **REVIEW**, **DONE** dengan urutan tetap.
- Setiap kartu menampilkan judul, prioritas, penanggung jawab (bila ada), tenggat (bila ada), dan indikator checklist (mis. 2/4).
- Kartu dapat dipindahkan antar-kolom dan diurutkan ulang; **urutan posisi tersimpan** di database dan tetap sama setelah muat ulang halaman.
- Semantik urutan: urutkan berdasarkan `position` menaik lalu `id` sebagai tie-breaker. Pindah kartu dilakukan dalam transaksi yang menetapkan `position` baru dan merapikan posisi kolom asal/tujuan; posisi akhir harus deterministik.
- **Konflik konsisten:** setiap perubahan status/posisi menyertakan `version` yang diharapkan. Bila versi sudah berubah (pengguna lain lebih dulu), server menolak dengan `409`, UI memuat ulang papan dan memberi tahu bahwa data telah diperbarui; tidak boleh ada dua posisi kembar atau kartu hilang.
- **Alternatif non-drag wajib** untuk WCAG 2.2 AA: setiap kartu memiliki aksi keyboard/tombol (mis. "Pindahkan ke…", "Naik", "Turun") sehingga pengguna dapat memindahkan status atau urutan tanpa drag. Setelah memilih kartu, aksi pindah dapat dicapai dalam **≤ 3 perpindahan fokus**; fokus tetap di kartu/aksi yang wajar setelah perpindahan dan hasil diumumkan ke pembaca layar.
- Di layar sempit, papan tetap dapat digunakan (kolom bergulir horizontal dengan penanda atau tampilan per tahap) tanpa gulir horizontal halaman.
- Jumlah tugas per kolom dan status disampaikan dengan teks, bukan warna saja.

### F7 — Checklist

- Pengguna dapat menambah item checklist (teks wajib), mencentang/membatalkan (`isDone`), menghapus item, dan mengurutkan ulang bila antarmuka menyediakannya.
- Item terurut berdasarkan `position`; perubahan tersimpan setelah muat ulang.
- Indikator ringkas (mis. "2/4") tampil di kartu Board dan detail tugas.
- Menghapus item tidak menghapus tugas; menghapus tugas menghapus semua item (F5).
- Keadaan kosong menjelaskan cara menambah item pertama.

### F8 — Komentar

- Pengguna dapat menambah komentar pada tugas di proyek aktif; teks wajib (1–2000 karakter).
- Komentar menampilkan **nama penulis** dan **waktu** dengan format `id-ID` (mis. `31 Des 2026, 14.05`), dan diurutkan kronologis.
- Penulis dapat menghapus komentarnya sendiri; ADMIN dapat menghapus komentar apa pun di tim (bagian 7).
- Komentar tidak dapat diedit setelah dikirim (MVP) dan tidak dapat ditambahkan pada proyek arsip atau oleh pengguna di luar tim (404/403).
- Menghapus tugas menghapus semua komentar terkait.

## 9. Alur utama

1. **Daftar/masuk:** pengguna membuat akun, masuk, dan membuat tim pertama (pembuat otomatis menjadi ADMIN tim).
2. **Undang tim:** ADMIN mengundang anggota lewat email; anggota menerima undangan dengan email yang cocok dan masuk ke tim sesuai peran.
3. **Buat proyek:** ADMIN membuat proyek dengan nama unik; proyek muncul di daftar dengan teks "Belum ada tugas".
4. **Buat dan tugaskan tugas:** anggota membuat tugas, memilih prioritas, penanggung jawab, dan tenggat; tugas muncul di kolom TODO.
5. **Kerjakan di Board:** anggota memindahkan kartu mengikuti progres hingga DONE (dengan drag atau alternatif keyboard); urutan dan status tersimpan.
6. **Detail tugas:** anggota menambah checklist dan komentar; progres proyek dan indikator kartu diperbarui.
7. **Arsip:** ADMIN mengarsipkan proyek yang selesai; proyek hilang dari daftar anggota dan tetap dapat dilihat/dipulihkan ADMIN.
8. **Keluar:** pengguna keluar; sesi dicabut di server.

## 10. Kebutuhan nonfungsional (terukur)

### 10.1 Kinerja

- **Board dengan 200 tugas: p95 < 2 detik** diukur pada **build produksi** (bukan dev server), di laptop 4-core/8 GB RAM, browser Chrome 120+ atau Firefox 120+, jaringan broadband 20 Mbps dengan RTT 50 ms.
- Ukur **5 kali run** dengan Lighthouse atau Playwright (mis. navigasi sampai kartu Board siap/interaktif). Laporkan **p50 dan p95**; simpan hasil dan kondisi pengukuran.
- **Dev server bukan bukti.** Angka dari `next dev` tidak boleh dipakai untuk menyatakan target terpenuhi.
- Halaman daftar proyek dan operasi simpan tugas tidak boleh menampilkan gulir horizontal atau lompatan tata letak saat data dimuat.

### 10.2 Aksesibilitas

- **WCAG 2.2 Level AA** untuk seluruh alur utama.
- **axe-core: 0 pelanggaran** pada kedua tema di viewport 390 dan 1280 px; tinjau manual semua temuan `incomplete` (khususnya kontras).
- Target sentuh non-inline di HP (≤ 760 px) minimal **44 × 44 px**.
- Teks antarmuka minimal **12 px** (tidak ada teks UI di bawah 12 px).
- Fokus terlihat di kedua tema, urutan fokus logis, tidak ada perangkap fokus, dialog/drawer mengembalikan fokus ke pemicu.
- Semua fungsi dapat diselesaikan dengan keyboard, termasuk memindahkan kartu Board (F6) dan membuka/menutup menu.
- `prefers-reduced-motion` dihormati secara global.
- Setiap halaman, termasuk 403/404/galat, memiliki tepat satu `h1`.

### 10.3 Keamanan

- Kata sandi di-hash dengan argon2id atau bcrypt (cost ≥ 12); tidak ada rahasia di kode/klien.
- HTTPS wajib di produksi; cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax`.
- Perlindungan CSRF untuk semua mutasi berbasis cookie (token/Origin check).
- Rate limit untuk masuk, daftar, dan reset kata sandi (F1/F2).
- Sesi memiliki masa berlaku dan dapat dicabut server-side saat keluar/reset kata sandi.
- Otorisasi server-side per tim dan per peran (bagian 7); tidak ada IDOR antar-tim.
- Input divalidasi di server; output di-escape sesuai konteks; query memakai parameter Prisma (tanpa SQL mentah tanpa parameter).
- Pesan galat tidak membocorkan stack trace, SQL, path internal, atau keberadaan email/akun.

### 10.4 Ketersediaan data dan cadangan

- **Backup database harian** ke penyimpanan terpisah dari database utama.
- **Retensi 7 hari** (minimal 7 salinan harian).
- **Uji restore bulanan** yang tercatat (tanggal, operator, hasil, waktu restore); kegagalan ditindaklanjuti.
- **RPO ≤ 24 jam** dan **RTO ≤ 4 jam**.
- Migrasi Prisma dijalankan terkontrol dan dapat di-rollback/dipulihkan dari backup.

### 10.5 Kompatibilitas

- Browser: Chrome 120+, Firefox 120+, Edge 120+, Safari 16+ (desktop dan mobile).
- Responsif dari 320 px hingga 1440 px; shell VKBlue lulus di 1280, 1024, 900, 761, 760, 390 px.
- Format tanggal dan angka `id-ID`; tanggal disimpan UTC, ditampilkan dalam zona waktu pengguna (default `Asia/Jakarta`).

### 10.6 Observability minimal

- Log terstruktur untuk request/error server dengan ID korelasi; tanpa kata sandi, token, atau data pribadi sensitif di log.
- Endpoint health check (database + aplikasi) untuk pemantauan.
- Pencatatan error server (minimal ke log/penerimaan error) dan metrik dasar (latensi, tingkat galat, kegagalan login).
- Halaman galat ramah pengguna; detail teknis hanya di log server.

### 10.7 Privasi

- Kumpulkan data minimal: nama, email, kata sandi ter-hash, keanggotaan, konten proyek/tugas.
- Email hanya dipakai untuk undangan, reset kata sandi, dan komunikasi operasional yang diperlukan.
- Tidak ada data produksi/PII yang dipakai di lingkungan uji atau tangkapan layar; data uji harus sintetis.
- Pengguna dapat meminta penghapusan akun melalui pemilik produk; data yang dihapus mengikuti kebijakan retensi backup.
- Akses database dan backup dibatasi ke operator yang berwenang.

## 11. Rencana rilis dan acceptance

### 11.1 Hari 1 — dokumen dan fondasi siap

Acceptance hari 1 (semua wajib tercentang):

**Dokumen dan lisensi**

- [ ] `LICENSE.md` MIT 2026 di akar repo dan salinannya di `desain_sistem/vkblue/LICENSE.md`.
- [ ] PRD produk final (dokumen ini) + `desain_sistem/PRD-UI-UX-REUSE.md` v1.1 + ADR shell VKBlue (§20.3) tersedia.
- [ ] Dokumen sinkron: `CARA-PAKAI-SINGKAT.md`, `PROMPT-UI-UX.md` (Prompt A/B/D/G/H), `AUDIT-UI-UX.md` (baris 34 dan 111 diperbaiki) sesuai shell VKBlue resmi dan path `desain_sistem/`.

**Shell VKBlue dan aksesibilitas**

- [ ] Sidebar dapat diciutkan menjadi rail ikon ±72 px terpasang (cookie `vk-side` dibaca server tanpa kilatan; toggle `aria-expanded`/`aria-controls`; tombol menu topbar tetap ada saat rail; item rail ber-`aria-label` + tooltip).
- [ ] Verifikasi ulang shell lulus di **1280, 1024, 900, 761, 760, 390 px** untuk fokus, overflow, drawer (≤ 960 px), dan dock (≤ 760 px, tanpa dock di 761–960 px).
- [ ] **P1 aksesibilitas VKBlue** dikerjakan setelah gerbang shell ini dan **sebelum fitur login dinyatakan selesai**: 108 temuan font < 12 px, target sentuh 44 px, kontras `--invmute`/`--inva`, 5 select, pengurangan gerak global, fokus pasca-navigasi, listbox lengkap, dan CSV anti-formula.

**Repo dan fondasi aplikasi**

- [ ] Git init + `.gitignore` (tanpa `node_modules`, `.next`, `.env`, artefak build/rahasia).
- [ ] Scaffold Next.js App Router + TypeScript ketat + PostgreSQL + Prisma (npm).
- [ ] Skema Prisma multi-tim (User, Team, TeamMembership, TeamInvitation, Project, Task, ChecklistItem, Comment, PasswordResetToken, Session) + migration pertama.
- [ ] `package-lock.json` ter-commit; `lint`, `typecheck`, `build`, dan tes awal lulus (hasil nyata dicatat).
- [ ] `.env.example` berisi placeholder aman; tidak ada rahasia nyata di repo.

### 11.2 Hari 2–3 — autentikasi + daftar proyek + Board

- Register, login, logout (F1), lupa/atur ulang kata sandi (F2) berfungsi dan teruji.
- Daftar proyek dan buat/ubah/arsipkan proyek (F3) berfungsi dan teruji.
- Board 4 kolom dengan tugas, pemindahan kartu, urutan tersimpan, dan alternatif keyboard (F5/F6) berfungsi dan teruji minimal untuk alur utama.
- Tes isolasi API dan tes isolasi UI Playwright lulus untuk fitur yang sudah ada.
- P1 aksesibilitas VKBlue (11.1) selesai sebelum login dinyatakan selesai.

### 11.3 Sebelum rilis MVP (setelah hari 2–3)

- F4 (anggota, undangan, aturan ADMIN terakhir), F7 (checklist), F8 (komentar) selesai dan teruji.
- Seluruh kriteria F1–F8 lulus; tes isolasi API + UI Playwright wajib lulus sebagai **syarat rilis di atas** Playwright/axe biasa.
- Audit axe 0 pelanggaran, target 44 px, teks ≥ 12 px, dan pemeriksaan manual kontras lulus.
- Uji performa Board 200 tugas pada build produksi (5 run, p50/p95) memenuhi p95 < 2 detik.
- Backup harian dan uji restore bulanan tercatat; observability minimal aktif.

## 12. Risiko dan pertanyaan terbuka

### 12.1 Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kebocoran data antar-tim lewat IDOR | Tinggi | Filter `teamId` + verifikasi keanggotaan di server; tes isolasi API dan UI wajib |
| ADMIN terakhir hilang sehingga tim yatim | Tinggi | Tolak keluar/hapus/turunkan ADMIN terakhir sampai ada ADMIN lain |
| Konflik pindah kartu bersamaan | Sedang | `version` + transaksi + 409 + muat ulang papan |
| Token undangan/reset bocor | Tinggi | Simpan hash, masa berlaku, sekali pakai, rate limit |
| P1 aksesibilitas VKBlue tertunda | Sedang | Gerbang sebelum login dinyatakan selesai |
| Target performa hanya diukur di dev | Sedang | Wajib build produksi, 5 run, laporkan p50/p95 |
| Backup tidak pernah diuji restore | Tinggi | Uji restore bulanan tercatat; RPO 24 jam/RTO 4 jam |

### 12.2 Pertanyaan terbuka

- **Integrasi GitHub/GitLab:** apakah diperlukan di rilis berikutnya? Jika ya, bentuk integrasi (tautan repo, sinkronisasi issue, atau webhook) belum ditentukan.
- **Penyedia email transaksional:** belum dipilih; hanya diperlukan untuk undangan dan reset kata sandi.
- **Hosting dan penyimpanan backup:** target platform produksi serta lokasi penyimpanan backup terpisah belum ditetapkan.
- **Kebijakan retensi data setelah penghapusan akun:** berapa lama data boleh tetap ada di backup sebelum kedaluwarsa.
- **Batas ukuran tim per paket:** belum ada batas keras pada MVP.

## 13. Riwayat dokumen

| Versi | Tanggal | Perubahan |
|---|---|---|
| Draf | 31 Desember 2026 | Draf awal satu tim, enam tabel, pertanyaan terbuka |
| 1.0 final | 31 Desember 2026 | Kontrak implementasi final: multi-team, stack Next.js App Router + PostgreSQL + Prisma + npm, F1–F8 teruji, matriks izin, NFR terukur, rencana rilis hari 1 dan hari 2–3, P1 aksesibilitas VKBlue, shell VKBlue resmi |
