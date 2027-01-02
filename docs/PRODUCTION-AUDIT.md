# Audit Kesiapan Produksi — Project Manager

Tanggal audit: 2027-01-02
Cakupan: source code di working tree saat audit, konfigurasi build/container, skrip operasional, dan kesiapan deploy native di aaPanel (Nginx + Node.js + PostgreSQL).

## 1. Ringkasan eksekutif

**Status: SIAP PRODUKSI DENGAN CATATAN** — setelah tiga perbaikan kode di bawah diterapkan, aplikasi layak dijalankan di produksi dengan mengikuti [`docs/AAPANEL-DEPLOYMENT.md`](AAPANEL-DEPLOYMENT.md).

Kekuatan utama:

- Autentikasi solid: Argon2id, token sesi/reset/undangan di-hash SHA-256, cookie `HttpOnly` + `Secure` + `SameSite=Lax` di produksi, rate limit berbasis PostgreSQL, CSRF berbasis `Origin`.
- Isolasi multi-team ditegakkan di service layer (`requireApiTeam`, 404 untuk resource tim lain).
- Validasi upload ketat: magic-byte, tipe raster/PDF terbatas, batas ukuran, disimpan di PostgreSQL (tidak bergantung volume terpisah).
- Operasional dasar tersedia: `/api/health`, log JSON tanpa PII, preflight env, backup + checksum + rotasi, restore drill, CI.
- Build produksi `output: 'standalone'` berhasil dan sudah diuji smoke test (`/api/health` 200, `/login` 200).

## 2. Hasil verifikasi yang dijalankan

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint` | Lulus |
| `npm run typecheck` | Lulus |
| `npm test` | Lulus — 18 file, 184 test |
| `npm run build` | Lulus — Next.js 16.5.3, Prisma client ter-generate |
| Smoke test standalone (`node server.js` + salinan `.next/static`) | `/api/health` → 200 `{"status":"ok","database":"ok"}`, `/login` → 200 |
| `npx next start` dengan `output: 'standalone'` | Berjalan tetapi Next.js memberi peringatan: *"next start does not work with output: standalone; use node .next/standalone/server.js"* |
| Preflight dengan placeholder `deploy/env.production.example` | Sekarang ditolak (setelah perbaikan) |
| Preflight dengan env CI container | Sekarang lulus (setelah perbaikan) |
| E2E Playwright + axe (45 test) & perf | Tidak dijalankan ulang pada audit ini; suite tersedia dan CI sudah dikonfigurasi |

## 3. Temuan dan status

### 3.1 Tinggi — Preflight menerima placeholder dari `deploy/env.production.example`

**Bukti:** `scripts/preflight-prod.mjs` hanya mendeteksi placeholder `ganti-dengan`, `changeme`, `placeholder`, `example`, `ci-only`, `build-time`. Nilai contoh `SESSION_SECRET=replace-with-random-string-min-32-bytes-from-openssl` dan `POSTGRES_PASSWORD=replace-with-url-safe-random-db-password` **lolos** preflight bila SMTP/MAIL_FROM sudah diganti. `MAIL_FROM` juga meloloskan subdomain `*.example.com`.

**Risiko:** operator mengira konfigurasi sudah aman padahal masih memakai secret contoh.

**Status:** **Diperbaiki** di `scripts/preflight-prod.mjs` — deteksi `replace-with`, `random-string`, `min-32`, validasi placeholder password DB, validasi domain `*.example.com` pada `MAIL_FROM`, dan cek versi Node `>= 20.19` (sebelumnya hanya cek major `>= 20`). Diverifikasi: env contoh gagal dengan exit 1.

### 3.2 Tinggi — CI job `container` gagal di preflight

**Bukti:** `.github/workflows/ci.yml` job `container` memakai `SESSION_SECRET=ci-only-session-secret-minimal-32-bytes-long`. Dockerfile `runner` menjalankan `node scripts/preflight-prod.mjs && exec node server.js`, dan preflight menolak nilai yang mengandung `ci-only`.

**Status:** **Diperbaiki** — secret smoke test job `container` diganti nilai non-placeholder; preflight dengan override CI (`PREFLIGHT_ALLOW_HTTP=1`, `PREFLIGHT_SKIP_SMTP=1`, `PREFLIGHT_ALLOW_INSECURE_DB=1`) diverifikasi lulus.

### 3.3 Tinggi — Artefak standalone membawa `.env` dan `.mail-outbox/`

**Bukti:** setelah `npm run build` sebelum perbaikan, `.next/standalone/.env` (573 byte) dan **241 file** di `.next/standalone/.mail-outbox/` ikut tersalin. File outbox berisi token reset password/undangan dari pengembangan.

**Dampak:** deploy native aaPanel yang menyalin `.next/standalone` apa adanya berpotensi membocorkan secret lokal dan token sensitif. Jalur Docker aman karena `.dockerignore` mengecualikan `.env*` dan `.mail-outbox`.

**Status:** **Diperbaiki sebagian di kode + didokumentasikan:**
- `next.config.ts`: `outputFileTracingExcludes` mengecualikan `.mail-outbox/**`.
- `package.json`: `postbuild` menjalankan `scripts/clean-standalone.mjs` yang menghapus `.env*` dan `.mail-outbox` dari `.next/standalone`.
- Diverifikasi setelah build: `.env`, `.env.production`, `.mail-outbox` tidak ada di standalone.
- Tetap disarankan: jangan menaruh `.env` di root repo server; pakai `/etc/project-man/app.env` (tutorial).

### 3.4 Menengah — `start:prod` memakai `next start` dengan `output: standalone`

**Bukti:** `package.json` `start`/`start:prod` memakai `next start`, padahal `next.config.ts` memakai `output: 'standalone'`. Next.js 16 mengeluarkan peringatan resmi dan merekomendasikan `node .next/standalone/server.js`.

**Status:** Didokumentasikan; tutorial aaPanel memakai `server.js` standalone. Saran lanjutan: ubah `start:prod` agar menjalankan standalone setelah menyalin `.next/static`.

### 3.5 Menengah — Restore drill butuh role `CREATEDB`; `DRILL_SERVER_URL` tidak diimplementasikan

**Bukti:** `scripts/restore-drill.sh` menjalankan `CREATE DATABASE` dan `pg_restore` memakai `DATABASE_URL` yang sama. Dokumentasi (`docs/OPERATIONS.md`) menyebut `DRILL_SERVER_URL`, tetapi variabel itu tidak dipakai di skrip. Role aplikasi `project_manager` sebaiknya tidak punya `CREATEDB` di operasi harian.

**Mitigasi (ada di tutorial):**
- Jalankan restore drill dengan `DATABASE_URL` milik role admin/drill khusus (bukan role aplikasi), atau beri `CREATEDB` hanya ke role drill terpisah.
- `backup-db.sh` dan `restore-drill.sh` memanggil `node`, jadi `PATH` cron wajib memuat bin Node selain `pg_dump`/`psql`.

### 3.6 Menengah — Jebakan deploy aaPanel (bukan bug aplikasi)

1. **`client_max_body_size` default aaPanel 1 MB** → upload gambar proyek (maks 2 MB) dan lampiran tugas (maks 3 MB/upload) gagal 413. Tutorial menetapkan `5m`.
2. **Location regex statis bawaan aaPanel** (`\.js|\.css|\.jpg...`) dapat mencuri `/_next/static` sehingga aset 404. Tutorial mengganti seluruh site config tanpa location statis.
3. **Port 3000/5432 terbuka** → rate limit IP bisa dipalsukan lewat `X-Real-IP`/`X-Forwarded-For`, dan DB terekspos. Tutorial bind `HOSTNAME=127.0.0.1`, PostgreSQL `listen_addresses='127.0.0.1'`, dan firewall hanya 80/443.
4. **Renewal Let's Encrypt** bisa gagal bila blok port 80 hanya redirect. Template Nginx menyediakan `/.well-known/acme-challenge/`.
5. **`npm ci` dengan `NODE_ENV=production`** melewati devDependencies (TypeScript, Prisma CLI) sehingga build gagal. Tutorial memakai `npm ci --include=dev`.
6. **Build di server**: `@node-rs/argon2` adalah binary native; build di server target menghindari mismatch glibc/arsitektur.

### 3.7 Menengah — `SESSION_SECRET` wajib tetapi tidak dipakai runtime

**Bukti:** pencarian `SESSION_SECRET` hanya menemukan `scripts/preflight-prod.mjs`. Token sesi dibuat acak dan disimpan sebagai hash, tidak ditandatangani dengan secret ini (README juga mencatatnya).

**Dampak:** bukan celah keamanan, tetapi rotasi `SESSION_SECRET` tidak meng-invalidate sesi dan operator bisa salah mengira. Biarkan tetap acak dan rahasia; untuk logout massal, revoke baris `Session` di database.

### 3.8 Rendah — Batas body JSON/upload bergantung `Content-Length`

**Bukti:** `readJsonBody` (`src/server/http.ts`) dan route upload gambar proyek memeriksa `content-length`; request chunked tanpa header tersebut dapat mem-buffer body lebih besar sebelum validasi ukuran. Route lampiran tugas sudah memakai `TransformStream` berbatas.

**Mitigasi:** `client_max_body_size 5m` di Nginx (wajib di tutorial). Saran lanjutan: streaming limit di `readJsonBody` dan route upload gambar.

### 3.9 Rendah — Header keamanan & CSRF

- Tidak ada `Content-Security-Policy`; HSTS hanya di Nginx (tutorial menambahkan HSTS). Pertimbangkan CSP/report-only setelah deploy.
- `isSameOriginRequest` menerima `http://host` maupun `https://host` walau `APP_URL` https; di balik redirect HTTPS ini rendah risiko, tetapi `APP_URL` harus persis origin publik.
- `next.config.ts` masih mencantumkan `project-manager.vkodes.tech` di `allowedDevOrigins`; hanya berlaku saat dev.

### 3.10 Rendah — Operasional backup & pemeliharaan data

- `backup-db.sh` meneruskan URL (bila berisi password) ke argumen `pg_dump` sehingga sekilas terlihat di `ps`; tutorial memakai URL tanpa password + `PGPASSWORD`.
- Backup tidak otomatis terenkripsi/offsite; tutorial mewajibkan salinan terenkripsi ke storage terpisah.
- Lampiran/gambar disimpan sebagai `BYTEA` di PostgreSQL → ukuran backup mengikuti data file.
- Sesi kedaluwarsa dan token reset lama tidak dibersihkan otomatis (hanya `AuthAttempt` yang dibersihkan saat registrasi/reset). Tambahkan cron pembersihan berkala bila perlu.
- `SMTP` pengiriman sinkron tanpa antrean/retry; kegagalan undangan perlu **Resend**. Uji SMTP setelah deploy.

## 4. Perubahan yang dilakukan pada audit ini

| File | Perubahan |
| --- | --- |
| `scripts/preflight-prod.mjs` | Deteksi placeholder lebih lengkap, validasi password DB & `MAIL_FROM`, cek Node `>= 20.19` |
| `.github/workflows/ci.yml` | Secret smoke test job `container` bukan placeholder |
| `next.config.ts` | `outputFileTracingExcludes` untuk `.mail-outbox/**` |
| `scripts/clean-standalone.mjs` | Baru — membersihkan `.env*` dan `.mail-outbox` dari standalone setelah build |
| `package.json` | `postbuild` menjalankan pembersih standalone |
| `docs/PRODUCTION-AUDIT.md` | Dokumen ini |
| `docs/AAPANEL-DEPLOYMENT.md` | Tutorial deploy aaPanel lengkap |
| `deploy/aapanel/*` | Template env, systemd, Nginx, cron backup |

## 5. Checklist go-live

- [ ] Domain A record mengarah ke IP server; port 80/443 terbuka, 3000/5432 tertutup dari publik.
- [ ] Node.js 22 LTS dan PostgreSQL 16 terpasang; `psql`/`pg_dump` versi 16.
- [ ] `/etc/project-man/app.env` berisi secret asli (bukan placeholder), permission `640 root:projectman`.
- [ ] `npm run preflight:prod` lulus.
- [ ] `npm run db:deploy` sukses; tidak menjalankan `db:seed` di produksi.
- [ ] Akun admin dibuat via `npm run create:admin`; password acak disimpan aman.
- [ ] `npm run build` sukses; `.next/standalone/.next/static` ada; standalone bersih dari `.env`/`.mail-outbox`.
- [ ] Service `project-man` aktif dan `curl http://127.0.0.1:3000/api/health` 200.
- [ ] Nginx aaPanel + SSL Let's Encrypt + HSTS; `https://domain/api/health` 200.
- [ ] Login, buat proyek, upload gambar/lampiran, reset password (email masuk) berhasil.
- [ ] Backup harian berjalan + checksum valid + salinan offsite terenkripsi.
- [ ] Restore drill minimal sekali berhasil ke database terisolasi.
- [ ] Monitoring `/api/health` + alert log `level=error`; retensi log 14–30 hari.
- [ ] Prosedur update & rollback dipahami (migrasi forward-only; backup sebelum deploy).
