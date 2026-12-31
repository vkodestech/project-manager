# Cara Pakai Singkat: Sistem UI/UX VKBlue dan Gacha di OpenCode

**Tanggal:** 31 Desember 2026
**Dokumen utama:** [PROMPT-UI-UX.md](./PROMPT-UI-UX.md), [PRD-UI-UX-REUSE.md](./PRD-UI-UX-REUSE.md), [AUDIT-UI-UX.md](./AUDIT-UI-UX.md), [PANDUAN-DESAIN.md](./PANDUAN-DESAIN.md), [CATATAN-LISENSI.md](./CATATAN-LISENSI.md), [LICENSE.md](../LICENSE.md)

Panduan ini untuk memakai sistem UI/UX VKBlue (shell resmi proyek ini, lisensi MIT) dan pola Gacha (repo eksternal) di proyek baru maupun proyek yang sudah berjalan dengan OpenCode atau agen coding lain.

---

## 1. Siapkan

1. **Salin folder `desain_sistem/`** ke akar repo proyek tujuan. Jika sedang mengerjakan repo ini, tidak perlu disalin.
2. **Jalankan OpenCode di akar repo tujuan:**
   ```bash
   opencode
   ```
3. **Opsional — agar aturan selalu terbaca.** Tambahkan ke `AGENTS.md` proyek tujuan:
   ```md
   ## UI/UX
   Sebelum mengubah UI, baca dan patuhi:
   - `desain_sistem/PRD-UI-UX-REUSE.md` (kontrak utama; shell resmi VKBlue di bagian 8)
   - `desain_sistem/AUDIT-UI-UX.md` (cacat F1–F10 yang tidak boleh diulang)
   - `desain_sistem/PANDUAN-DESAIN.md` (ringkasan)
   - `desain_sistem/CATATAN-LISENSI.md` (lisensi MIT VKBlue; gerbang proyek ini)
   ```

## 2. Pilih satu prompt

Buka [PROMPT-UI-UX.md](./PROMPT-UI-UX.md) bagian 3, lalu pilih sesuai kebutuhan:

| Kode | Kapan dipakai |
|---|---|
| **A** | Proyek baru dari nol |
| **B** | Retrofit proyek yang sudah berjalan (mulai dari rute pilot) |
| **C** | Hanya satu halaman atau komponen |
| **D** | Audit read-only terhadap PRD |
| **E** | Ekstrak kit inti portabel tanpa domain Gacha |
| **F** | Turunkan bagian “Tampilan” untuk PRD produk |
| **G** | Verifikasi rilis dan perbaikan penghalang |
| **H** | Lanjutkan pekerjaan adopsi yang tertunda |

Untuk proyek baru, mulai dari **A**, lanjutkan dengan **H**, dan tutup dengan **G** sebelum rilis. Untuk proyek lama: **D** (bila perlu baseline) → **B** → **H** → **G**.

## 3. Tempel ke OpenCode

Salin ke chat OpenCode:

1. **Blok Aturan Wajib** di `desain_sistem/PROMPT-UI-UX.md` bagian 2 — selalu ikut disertakan.
2. **Satu prompt pilihan** dari bagian 3.
3. Ganti semua placeholder `[...]` dengan data proyek. Jika ada yang tidak relevan, tentukan keputusan default dari PRD.

Contoh untuk proyek baru:

```text
Baca dan patuhi Blok Aturan Wajib di desain_sistem/PROMPT-UI-UX.md bagian 2.
Kemudian kerjakan Prompt A di bagian 3 dengan isian:
- Nama proyek: Aplikasi Kasir
- Ringkasan produk dan pengguna: kasir dan admin toko retail
- Stack dan package manager: Next.js App Router + PostgreSQL + Prisma + npm
- Bahasa antarmuka: Indonesia; locale: id-ID
- Peran pengguna: admin, kasir
- Alur kerja pertama: daftar transaksi → detail → refund
- Rute: /transaksi dan /transaksi/[id]
- Identitas visual: belum ada — buat placeholder netral milik proyek
- Lisensi: MIT (VKBlue) — lihat desain_sistem/CATATAN-LISENSI.md
```

Shell resmi yang dibangun Prompt A: **shell VKBlue** — sidebar 252 px + topbar 56 px yang dapat diciutkan menjadi rail ikon ±72 px di ≥ 961 px; drawer lewat tombol menu di ≤ 960 px tanpa dock di 761–960 px; dock bawah 64 px hanya di ≤ 760 px.

## 4. Jalankan dan periksa

- Gunakan **mode Build**, bukan hanya Plan, karena prompt meminta implementasi dan verifikasi. Prompt **D** dan **F** bersifat read-only/dokumen.
- Jangan berhenti pada jawaban berupa rencana. Jika agen berhenti sebelum DoD, lanjutkan dengan **Prompt H** dan sebutkan dokumen status/bukti yang sudah ada.
- Periksa laporan akhir: perubahan, berkas, perintah + hasil nyata, bukti, penyimpangan, dan risiko sisa.
- Sebelum merge/rilis, jalankan **Prompt G**.

## 5. Catatan penting

- **Lisensi proyek ini:** VKBlue adalah karya orisinal pemilik repo dan berlisensi **MIT** (2026, “Pemilik project-man”); lihat [LICENSE.md](../LICENSE.md), [vkblue/LICENSE.md](./vkblue/LICENSE.md), dan [CATATAN-LISENSI.md](./CATATAN-LISENSI.md). Gerbang lisensi proyek ini sudah **TERPENUHI**.
- **Proyek lain yang memakai materi Gacha/Fairlead:** proyek komersial/klien memerlukan Foldline Premium terverifikasi. Jangan menyalin atau menerbitkan ulang paket Gacha/Fairlead sebagai template. Materi Gacha hanya rujukan historis; repo Gacha (`app_hrd`, `src/app/gacha.css`, `src/komponen/*`, `skrip/ukur.mjs`, `PRD.md`) adalah **repo eksternal yang tidak ada di repo ini**.
- **Jangan menyalin** logo, nama, maskot, data demo (`Nusantara Group`, `Ratna Puspitasari`), PII, atau halaman domain HRIS Gacha.
- Jika agen tidak bisa menjalankan server, peramban, atau tes, ia wajib menulis perintah yang belum dijalankan dan tidak boleh mengklaim sudah teruji.
