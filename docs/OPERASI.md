# Operasi & rilis MVP

Dokumen ini melengkapi PRD 11.3 (persiapan rilis): observability minimal, backup harian,
dan prosedur uji restore bulanan.

## Observability minimal

- **Health check**: `GET /api/health` menjalankan `SELECT 1` ke PostgreSQL dan membalas
  `200 {"status":"ok","database":"ok","timestamp":"..."}` atau `503` tanpa detail internal.
  Respons memakai `Cache-Control: no-store`. Arahkan probe monitoring/load balancer ke
  endpoint ini setiap 30–60 detik; `503` berarti aplikasi hidup tetapi database bermasalah.
- **Log terstruktur**: server menulis satu baris JSON ke stdout/stderr melalui
  `logEvent` (`src/server/logger.ts`) dengan field `timestamp`, `level`, `event`, dan field
  kontekstual seperti `requestId`. Kunci sensitif (password, token, secret, email, cookie,
  authorization, name, ip) disaring otomatis dan nilai string dipotong 160 karakter.
  Contoh event: `api.request` (setiap route API yang memakai `withApi`, field `method`,
  `status`, `durationMs`, `requestId`; level `info` untuk 2xx/3xx, `warn` untuk 4xx,
  `error` untuk 5xx), `api.unhandled_error`, `api.csrf_rejected`, `auth.login.failed`,
  `auth.login.success`, `health.database_failed`.
- **Metrik dasar dari log**: hitung latensi (field `durationMs` pada `api.request`, mis. p50/p95
  per `method`+`status`), tingkat galat (`status >= 500` atau `api.unhandled_error` dibagi
  total `api.request`), dan kegagalan login (`event: "auth.login.failed"` vs
  `"auth.login.success"`). Semua log membawa `requestId` yang sama dengan header
  `X-Request-Id` pada respons sehingga dapat dikorelasikan dengan laporan pengguna.
- **Pengumpulan log**: di produksi, tangkap stdout/stderr container/process manager
  (mis. `docker logs`, journald, atau sidecar) ke penyimpanan log terpusat. Minimal:
  retensi 14–30 hari, alert untuk `level: "error"`, lonjakan `api.csrf_rejected`, dan
  lonjakan `auth.login.failed`.
- **Yang belum ada**: metrics/tracing terdistribusi, dashboard alert otomatis, dan
  agregasi time-series. Untuk MVP, health check + log JSON + alert sederhana dianggap
  memadai.

## Deployment produksi (Docker Compose + nginx)

Berkas: `Dockerfile` (target `runner` dan `migrator`), `docker-compose.prod.yml`,
`deploy/nginx/project-man.conf`, `deploy/env.production.example`,
`scripts/preflight-prod.mjs`, `deploy/systemd/project-man-backup.{service,timer}`.

- **Image**: multi-stage `node:22-bookworm-slim` + OpenSSL. `deps` menjalankan
  `npm ci --ignore-scripts`; `builder` menjalankan `npm run build` (Next.js
  `output: 'standalone'`); `runner` berjalan sebagai user non-root `nextjs` (uid 1001),
  hanya berisi standalone + `.next/static` + `scripts/preflight-prod.mjs`, dengan
  `HEALTHCHECK` ke `/api/health`. `migrator` berisi Prisma CLI + schema/migrations dan
  menjalankan `prisma migrate deploy` sekali jalan (user `node`).
- **Urutan start**: `db` (healthcheck `pg_isready`) → `migrate` (selesai exit 0) → `app`
  (healthcheck) → `nginx` (80/443). Port aplikasi tidak dipublikasikan ke host; satu-satunya
  pintu masuk adalah nginx. Data PostgreSQL di volume `pgdata`.
- **Preflight**: `node scripts/preflight-prod.mjs` dijalankan sebelum `node server.js`
  (dan tersedia via `npm run preflight:prod`). Memeriksa `NODE_ENV=production`,
  `DATABASE_URL`, `SESSION_SECRET` (≥32 karakter acak, bukan placeholder), `APP_URL`
  (`https://`, tanpa garis miring akhir), `SMTP_HOST`/`MAIL_FROM`, dan `PORT`; tidak
  pernah mencetak nilai rahasia. Override `PREFLIGHT_ALLOW_HTTP=1`,
  `PREFLIGHT_SKIP_SMTP=1`, `PREFLIGHT_ALLOW_INSECURE_DB=1` hanya untuk uji lokal/CI.
- **nginx**: TLS + HSTS, header proxy (`X-Real-IP`, `X-Forwarded-For`,
  `X-Forwarded-Proto`), `limit_req` untuk endpoint auth dan API, `/healthz` internal.
  Sertifikat di `deploy/certs/fullchain.pem` dan `privkey.pem` (gitignored).
- **Langkah rilis**:

```bash
cp deploy/env.production.example .env.production   # isi nilai nyata, jangan commit
# letakkan sertifikat TLS di deploy/certs/
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl -fsS https://project-man.example.com/api/health
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app
```

- **Rollback**: image diberi tag; untuk rollback kode, jalankan ulang image `runner`
  sebelumnya. Migration Prisma bersifat maju — jangan menghapus migration yang sudah
  diterapkan; buat migration koreksi atau pulihkan dari backup bila perlu.
- **Backup terjadwal**: unit systemd `project-man-backup.timer` (harian) memanggil
  `scripts/backup-db.sh` dengan `EnvironmentFile=/etc/project-man/backup.env` (contoh di
  `deploy/systemd/backup.env.example`). Alternatif cron ada di bagian berikut.

## Backup harian

Script: `scripts/backup-db.sh` (npm: `npm run backup:db`).

- Membaca `DATABASE_URL` dari environment atau `.env` (parameter Prisma `?schema=public`
  dihapus otomatis untuk `pg_dump`).
- Menulis arsip custom `backups/project_manager_<UTC>.dump` (mode `0600`, folder `0700`),
  memverifikasi arsip dengan `pg_restore --list`, lalu membuat `.sha256`.
- Rotasi opsional: `BACKUP_KEEP=<N>` (default `0` = tidak menghapus) menyimpan `N` arsip
  terbaru dan menghapus arsip `.dump` + `.sha256` yang lebih lama di `BACKUP_DIR` yang sama.
  Nilai non-angka ditolak sebelum backup dijalankan. Folder `backups/` sudah di-gitignore.
- Di produksi, arahkan `BACKUP_DIR` ke penyimpanan terpisah dari database dan enkripsi
  arsip (mis. `age`/`gpg`) sebelum disalin ke lokasi offsite. Batasi akses ke operator.

Contoh cron harian (02.00 waktu server, retensi 14 salinan harian):

```cron
0 2 * * * cd /srv/project-man && BACKUP_KEEP=14 BACKUP_DIR=/mnt/backup/project-man npm run backup:db >> /var/log/project-man-backup.log 2>&1
```

Retensi minimum PRD adalah 7 salinan harian; `BACKUP_KEEP=14` memberi margin satu minggu
tambahan. Untuk retensi panjang (4 mingguan, 3 bulanan), salin arsip mingguan/bulanan ke
direktori/penyimpanan terpisah sebelum rotasi harian menghapusnya. Periksa
`sha256sum -c <file>.sha256` sebelum memulihkan.

## Uji restore bulanan

Restore penuh bersifat destruktif bila diarahkan ke database aktif. **Jangan** menjalankan
restore ke database produksi tanpa persetujuan dan tanpa backup baru. Prosedur drill aman
sudah diotomasi di `scripts/restore-drill.sh` (npm: `npm run restore:drill:db`):

```bash
BACKUP_DIR=/mnt/backup/project-man npm run restore:drill:db
# atau menunjuk arsip tertentu:
bash scripts/restore-drill.sh backups/project_manager_<stamp>.dump
```

Script memverifikasi checksum `.sha256` (wajib, kecuali `ALLOW_NO_CHECKSUM=1`), memeriksa
`pg_restore --list`, membuat database baru `<db>_drill_<UTC>` di server yang sama
(atau `DRILL_SERVER_URL`/`DRILL_ADMIN_DB`), memulihkan dengan `--no-owner --no-privileges
--exit-on-error`, lalu memverifikasi 12 tabel inti + tidak ada migrasi tertunda. Database
drill **tidak** dihapus otomatis; operator melakukan smoke test lalu menghapusnya manual
sesuai perintah yang dicetak. Script menolak nama database drill yang tidak aman atau sama
dengan database aplikasi.

Prosedur manual (bila tidak memakai script):

1. Ambil arsip terbaru dan verifikasi checksum: `sha256sum -c project_manager_<stamp>.dump.sha256`.
2. Buat database terisolasi (contoh: `createdb -h 127.0.0.1 -p 5433 -U project_manager project_manager_restore_drill`).
3. Restore ke database terisolasi:
   `pg_restore --no-owner --no-privileges --dbname "postgresql://project_manager:project_manager@127.0.0.1:5433/project_manager_restore_drill" backups/project_manager_<stamp>.dump`.
4. Verifikasi: jumlah tabel inti (`User`, `Team`, `Project`, `Task`, `ChecklistItem`,
   `Comment`), tabel `_prisma_migrations`, lalu jalankan aplikasi dengan `DATABASE_URL`
   diarahkan ke database drill dan cek `/api/health` + login smoke.
5. Catat hasil di tabel bawah. Hapus database drill hanya setelah operator mengonfirmasi.

### Catatan uji restore

| Tanggal (UTC) | Arsip | Checksum | `pg_restore --list` | Restore penuh ke DB terisolasi | Operator |
| --- | --- | --- | --- | --- | --- |
| 2027-01-01 | `project_manager_20270101T053007Z.dump` (uji lokal via `BACKUP_DIR=/tmp/opencode/backups-test`) | OK (`sha256sum -c`) | OK — seluruh tabel `TABLE DATA` terbaca | Belum dijalankan pada saat uji awal | Otomasi rilis |
| 2027-01-01 | `project_manager_20270101T053642Z.dump` (backup baru sebelum drill) | OK (`sha256sum -c`) | OK | **Ya** — cluster PostgreSQL 16 sementara (`initdb`, port 5544) + database `project_manager_restore_drill`, `pg_restore --no-owner --no-privileges --exit-on-error` **79 ms**; verifikasi 9 tabel inti (User 33, Team 16, TeamMembership 17, Project 35, Task 55, ChecklistItem 0, Comment 0, Session 101, `_prisma_migrations` 2, migrasi belum selesai 0); aplikasi build produksi diarahkan ke DB drill: `/api/health` 200, login seed 200, login salah 401; cluster dihentikan dan data sementara dihapus | Otomasi rilis |
| 2027-01-01 | `project_manager_20270101T065258Z.dump` (uji `scripts/restore-drill.sh`) | OK (`sha256sum -c` otomatis) | OK | **Ya** — script `restore-drill.sh` ke cluster PostgreSQL 16 sementara (port 55433) + DB `project_manager_drill_20270101T065310Z`, **76 ms**, verifikasi 12 tabel (User 33, Team 16, TeamMembership 17, TeamInvitation 0, Project 35, Task 55, ChecklistItem 0, Comment 0, Session 101, PasswordResetToken 9, AuthAttempt 439, `_prisma_migrations` 2) dan 0 migrasi tertunda; cluster sementara dihentikan & dihapus | Otomasi rilis |

Catatan drill 2027-01-01: database aktif (port 5433) tidak disentuh. Drill dilakukan pada
cluster sementara di `/tmp/opencode` yang dihentikan dan dihapus setelah verifikasi; arsip
dan log tersimpan di `/tmp/opencode/backups-test` dan `/tmp/opencode/pg-drill-*.log`.
Rotasi `BACKUP_KEEP=2` juga diuji pada direktori sementara: dua arsip tertua dihapus, dua
arsip terbaru dipertahankan; `BACKUP_KEEP=abc` ditolak dengan exit 1 sebelum backup.

## Status gerbang rilis (PRD 11.3)

| Kriteria | Status |
| --- | --- |
| F1–F8 lulus | Ya — unit 138 tes + suite E2E permanen 27 tes (`auth` 5, `projects` 3, `team` 4, `tasks` 3, `isolation` 5, `flows` 4, `a11y` 2, `ops` 1) |
| Tes isolasi API + UI Playwright wajib | Ya — `tests/e2e/isolation.spec.ts` (5 tes, termasuk endpoint tim/undangan/notifikasi) + alur UI `flows.spec.ts` (4 tes) |
| axe 0 pelanggaran, target 44 px, teks ≥12 px | Ya — `tests/e2e/a11y.spec.ts` (2 tes, tema terang/gelap, 390 & 1280 px, halaman aplikasi & auth) |
| Board 200 tugas p95 < 2 detik (build produksi, 5 run) | Ya — `npm run test:perf`; hasil terakhir p50 419 ms, p95 467 ms (runs 467/443/405/419/404 ms) |
| Backup harian | Script + cron + unit systemd timer + rotasi `BACKUP_KEEP` tersedia; arsip & checksum terverifikasi lokal |
| Uji restore bulanan tercatat | Ya — drill restore penuh ke cluster & database terisolasi 2027-01-01 (79 ms; 9 tabel + health/login 200) dan uji `scripts/restore-drill.sh` (76 ms; 12 tabel + 0 migrasi tertunda) |
| Deployment produksi | Dockerfile multi-stage (`runner` non-root + `migrator`), `docker-compose.prod.yml`, nginx TLS/rate-limit, preflight env, unit systemd backup; build image + smoke container terverifikasi lokal (health 200, `/masuk` 200, aset statis 200, login tanpa Origin asing 403 `CSRF_REJECTED`, migrator exit 0) |
| Observability minimal | `/api/health` + log JSON (`api.request` latensi/status, `auth.login.failed`, `api.unhandled_error`) + `requestId`; probe/alert produksi perlu dikonfigurasi operator |
| Peninjauan manual temuan `incomplete` axe | Ya — 2027-01-01: 2 temuan non-kontras diperbaiki (badge checklist `aria-prohibited-attr`, label saklar tema `label-content-name-mismatch`); sisa 10 temuan `color-contrast` (dock 390px & select peran) diverifikasi manual: rasio 6.22–19.43:1 (AA lulus) |
| CI | `.github/workflows/ci.yml` — job `quality` (lint, typecheck, unit, build), `e2e` (PostgreSQL 16, migrasi, Playwright+axe, performa), dan `container` (validasi compose prod, build image migrator+runner, migrate, smoke health/`/masuk`/CSRF); belum pernah dijalankan di GitHub Actions |
| Repo & dokumentasi | Ya — `LICENSE.md` MIT 2026 (salinan `desain_sistem/vkblue/LICENSE.md`), PRD final + `desain_sistem/PRD-UI-UX-REUSE.md` v1.1 + dokumen desain sinkron, `.env.example` placeholder aman tanpa rahasia, `.gitignore` menutup `.env`/`.next`/`node_modules`/backup/sertifikat/outbox, `package-lock.json` tersedia |

## Dokumentasi & lisensi

- **Lisensi**: MIT 2026 — [`LICENSE.md`](../LICENSE.md); salinan lisensi referensi desain di
  [`desain_sistem/vkblue/LICENSE.md`](../desain_sistem/vkblue/LICENSE.md) dan catatan pemenuhan di
  [`desain_sistem/CATATAN-LISENSI.md`](../desain_sistem/CATATAN-LISENSI.md).
- **Produk & desain**: [`PRD Aplikasi Project Manager.md`](../PRD%20Aplikasi%20Project%20Manager.md),
  [`desain_sistem/PRD-UI-UX-REUSE.md`](../desain_sistem/PRD-UI-UX-REUSE.md),
  [`desain_sistem/PANDUAN-DESAIN.md`](../desain_sistem/PANDUAN-DESAIN.md),
  [`desain_sistem/CARA-PAKAI-SINGKAT.md`](../desain_sistem/CARA-PAKAI-SINGKAT.md),
  [`desain_sistem/PROMPT-UI-UX.md`](../desain_sistem/PROMPT-UI-UX.md),
  [`desain_sistem/AUDIT-UI-UX.md`](../desain_sistem/AUDIT-UI-UX.md).
- **Ringkasan repo & cara menjalankan**: [`README.md`](../README.md).
- **Aturan agen**: [`AGENTS.md`](../AGENTS.md).
