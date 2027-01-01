# Project Manager

[![CI](https://github.com/vkodestech/project-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/vkodestech/project-manager/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE.md)

Aplikasi web manajemen proyek **multi-tim**: kelola proyek, Board 4 kolom, checklist, komentar, undangan anggota lewat email, dan isolasi data antar-tim. Dibangun dengan Next.js 16 App Router, React 19, TypeScript strict, PostgreSQL 16, dan Prisma 7.

- Panduan operasi & rilis: [`docs/OPERASI.md`](docs/OPERASI.md)
- Produk: [`PRD Aplikasi Project Manager.md`](PRD%20Aplikasi%20Project%20Manager.md)
- Lisensi: [`LICENSE.md`](LICENSE.md) (MIT)

## Fitur

- **F1–F2 Autentikasi** — daftar, masuk, keluar, lupa/atur ulang kata sandi lewat email (token hash sekali pakai, 1 jam), sesi server-side 7 hari, rate limit berbasis PostgreSQL, CSRF `Origin`, log JSON terstruktur, dan `/api/health`.
- **F3 Proyek** — buat/ubah/arsip/pulihkan; mutasi khusus ADMIN; nama unik per tim (case-insensitive); proyek arsip hanya-baca bagi ADMIN dan tersembunyi (404) bagi MEMBER.
- **F4 Tim & undangan** — undang lewat email (token 7 hari di fragmen URL, hanya hash di DB), terima via `/undangan`, kirim ulang/batalkan, ubah peran, hapus anggota, keluar tim, aturan ADMIN terakhir, dan pemilih tim aktif (`pm_team`).
- **F5–F6 Board** — 4 kolom (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`), drag-and-drop + kontrol keyboard, prioritas, assignee (wajib anggota tim), tenggat dengan penanda terlambat, kontrol konkurensi `version` (409 memuat ulang papan), urutan `position` transaksional, dan tata letak mobile tanpa overflow halaman.
- **F7 Checklist** — tambah/centang/ubah/urutkan/hapus item, progres per tugas, toggle optimistis, dan pengumuman live region.
- **F8 Komentar** — kronologis, hak hapus ADMIN/penulis, teks dirender literal (aman XSS), dan format waktu id-ID (Asia/Jakarta).
- **UI & aksesibilitas** — shell responsif (sidebar/rail/drawer/dock), tema terang/gelap, axe 0 pelanggaran, teks ≥12 px, target sentuh ≥44 px, dan dukungan `prefers-reduced-motion`.

## Stack

| Komponen | Pilihan |
| --- | --- |
| Runtime | Node.js `>= 20.19`, npm (`package-lock.json`) |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.9 strict |
| Database | PostgreSQL 16, Prisma ORM 7 (`prisma-client` + `@prisma/adapter-pg`) |
| Kualitas | ESLint 10 flat config, Vitest 5 (138 unit test), Playwright + axe-core (27 E2E), uji performa Board 200 tugas |
| Deployment | Docker multi-stage (`runner` non-root + `migrator`), Docker Compose + nginx TLS, preflight env, systemd timer backup |

## Menjalankan lokal

```bash
cp .env.example .env          # isi SESSION_SECRET dengan string acak (mis. openssl rand -base64 48)
npm install                   # postinstall menjalankan prisma generate
docker compose up -d db       # PostgreSQL 16 di localhost:5433
npm run db:deploy             # terapkan migration (db:migrate saat mengubah schema)
npm run db:seed               # data demo 2 tim, 2 proyek (idempoten)
npm run dev                   # http://localhost:3000
```

- **Akun demo** (`admin@demo.local`, `anggota@demo.local`) memakai placeholder dan baru bisa login setelah `SEED_DEMO_PASSWORD` (minimal 8 karakter) diatur saat menjalankan `npm run db:seed`. Pengguna baru juga bisa mendaftar di `/daftar`.
- **Email pengembangan**: tanpa `SMTP_HOST`, email reset dan undangan ditulis ke `.mail-outbox/` (mode 0600, gitignored). Di produksi `SMTP_HOST` wajib diisi.
- `npm run lint`, `npm run typecheck`, `npm test`, dan `npm run build` tidak membutuhkan database hidup.

## Perintah npm

| Script | Keterangan |
| --- | --- |
| `dev` | Server pengembangan (`next dev --port 3000`) |
| `build` | Build produksi (`prisma generate && next build`, output standalone) |
| `start` | Menjalankan hasil build (`next start --port 3000`) |
| `start:prod` | Preflight env produksi lalu `next start` |
| `preflight:prod` | Validasi env produksi tanpa mencetak rahasia |
| `lint` / `typecheck` | ESLint + `tsc --noEmit` |
| `test` / `test:watch` | Unit test Vitest (tanpa database) |
| `test:e2e` | E2E Playwright + axe (butuh PostgreSQL hidup; dev server otomatis) |
| `test:perf` | Build produksi + uji Board 200 tugas (port 3100) |
| `backup:db` | Backup PostgreSQL format custom + checksum + rotasi `BACKUP_KEEP` |
| `restore:drill:db` | Drill restore ke database `<db>_drill_<UTC>` terisolasi |
| `prisma:validate` / `prisma:generate` | Validasi schema / generate client |
| `db:migrate` / `db:deploy` / `db:seed` | Migration dev / migration produksi / seed demo |

## Struktur proyek

```
.
├── src/
│   ├── proxy.ts              # Guard sesi Next.js 16, X-Request-Id, Cache-Control: no-store
│   ├── app/
│   │   ├── (auth)/           # masuk, daftar, lupa/atur-ulang kata sandi, undangan
│   │   ├── (app)/            # board, proyek, detail tugas, anggota, tidak-diizinkan
│   │   └── api/              # auth, teams, invitations, projects, tasks, notifications, health
│   ├── components/           # shell, proyek, papan (Board), anggota, tugas (checklist, komentar)
│   ├── domain/               # aturan murni + *.test.ts (auth, teams, invitations, projects, tasks, checklist, comments)
│   ├── lib/                  # password Argon2id, safe-next, http-client
│   └── server/               # service DB, sesi, CSRF, rate limit, mailer, logger, API auth
├── prisma/
│   ├── schema.prisma         # User, Team, TeamMembership, TeamInvitation, Project, Task, ChecklistItem, Comment, Session, AuthAttempt, PasswordResetToken
│   ├── seed.ts
│   └── migrations/           # 20261231120000_init, 20261231130000_add_auth_attempt
├── tests/
│   ├── e2e/                  # auth, projects, team, tasks, isolation, flows, a11y, ops + helpers
│   └── perf/board-200.spec.ts
├── scripts/                  # backup-db.sh, restore-drill.sh, preflight-prod.mjs
├── deploy/                   # env.production.example, nginx/, systemd/, certs/
├── docs/OPERASI.md           # observability, deployment, backup, restore drill, gerbang rilis
├── .github/workflows/ci.yml  # quality + e2e + container
├── Dockerfile / docker-compose.yml / docker-compose.prod.yml
└── desain_sistem/            # referensi desain & dokumen (tidak diimpor; dikecualikan dari tsconfig/ESLint)
```

## Arsitektur & isolasi multi-tim

- **Tim aktif wajib** di semua API proyek/tugas: `requireApiUser()` memeriksa sesi, `requireApiTeam()` memeriksa keanggotaan pada tim aktif (`pm_team`). Resource di luar keanggotaan → **404**; aksi tanpa izin di dalam tim → **403**; mutasi pada proyek arsip → **409 `PROJECT_ARCHIVED`**. Cookie `pm_team` milik tim asing ditolak (404 `TEAM_NOT_FOUND`), bukan fallback diam-diam.
- **Mutasi keanggotaan/undangan/checklist** memakai transaksi + `pg_advisory_xact_lock` untuk mencegah balapan (ADMIN terakhir, undangan aktif ganda, posisi checklist kembar).
- **Keamanan**: kata sandi Argon2id, token sesi/reset/undangan disimpan sebagai hash SHA-256, CSRF berbasis `Origin` untuk semua mutasi non-GET, body JSON dibatasi 16 KB, header keamanan di `next.config.ts` + `proxy.ts`, dan log tanpa PII/token.
- **Kontrak error** konsisten: `{ error: { code, message, fields? } }` dengan kode antara lain `VALIDATION_ERROR` (422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CSRF_REJECTED` (403), `PROJECT_ARCHIVED` (409), `VERSION_CONFLICT` (409), `LAST_ADMIN` (409), `RATE_LIMITED` (429), `EMAIL_MISMATCH` (403), `INVITATION_USED`/`INVITATION_REVOKED` (409), `INVITATION_EXPIRED` (410).

### Ringkasan endpoint

| Area | Endpoint |
| --- | --- |
| Auth | `POST /api/auth/register`, `login`, `logout`, `forgot-password`, `reset-password`; `GET /api/health` |
| Tim | `GET/POST /api/teams`, `POST /api/teams/aktif`, `POST /api/teams/keluar`, `PATCH/DELETE /api/teams/members/[id]` |
| Undangan | `GET/POST /api/teams/invitations`, `POST .../[id]/batalkan`, `.../[id]/kirim-ulang`, `POST /api/invitations/lihat`, `POST /api/invitations/terima` |
| Proyek | `GET/POST /api/projects`, `GET/PATCH /api/projects/[id]`, `POST .../[id]/arsip`, `POST .../[id]/pulihkan` |
| Tugas | `GET/POST /api/projects/[id]/tasks`, `PATCH/DELETE /api/tasks/[id]`, `POST /api/tasks/[id]/pindah` |
| Checklist | `GET/POST /api/tasks/[id]/checklist`, `PATCH/DELETE .../[itemId]`, `POST .../urutkan` |
| Komentar | `GET/POST /api/tasks/[id]/comments`, `DELETE .../[commentId]` |
| Lainnya | `GET /api/notifications` |

Rincian kontrak per fitur ada di [`PRD Aplikasi Project Manager.md`](PRD%20Aplikasi%20Project%20Manager.md) dan riwayat commit.

## Database

- Migration: `20261231120000_init` dan `20261231130000_add_auth_attempt`; seed demo idempoten.
- Constraint khusus yang ditambahkan manual di migration init: CHECK email lowercase, CHECK `position >= 0`, unique index nama proyek case-insensitive per tim (`Project_team_name_lower_key`), dan partial unique index undangan aktif per tim+email. Pertahankan constraint ini saat membuat migration baru.
- Menghapus tugas menghapus checklist dan komentar (`onDelete: Cascade`); menghapus anggota tidak menghapus data yang dibuatnya (`createdBy` → `Restrict`).

## Pengujian & kualitas

- **Unit** — `npm test`: 138 tes Vitest tanpa database (domain, password, safe-next, mailer, log `withApi`).
- **E2E permanen** — `npm run test:e2e`: **27 tes** Playwright + axe pada dev server otomatis (butuh PostgreSQL hidup; di CI memakai Chromium Playwright):

  | File | Cakupan | Tes |
  | --- | --- | --- |
  | `tests/e2e/auth.spec.ts` | F1–F2: register/login/logout, rate limit, lupa & reset via outbox, form auth UI | 5 |
  | `tests/e2e/projects.spec.ts` | F3: CRUD/arsip/pulihkan, peran, progres, dialog & filter arsip | 3 |
  | `tests/e2e/team.spec.ts` | F4: undangan, terima via tautan, kirim ulang/batal, peran, hapus, keluar | 4 |
  | `tests/e2e/tasks.spec.ts` | F5–F6: validasi, assignee, pindah/version/urutan, konflik 409, hapus cascade, UI Board & keyboard | 3 |
  | `tests/e2e/isolation.spec.ts` | Isolasi antar-tim API + UI, 401/CSRF, proyek arsip, endpoint tim/undangan/notifikasi | 5 |
  | `tests/e2e/flows.spec.ts` | Alur proyek → Board → tugas → checklist, komentar + XSS, mobile 390 px, peran member | 4 |
  | `tests/e2e/a11y.spec.ts` | axe 0, teks ≥12 px, target ≥44 px, tema terang/gelap, 390 & 1280 px | 2 |
  | `tests/e2e/ops.spec.ts` | Health check `GET /api/health` | 1 |

- **Performa** — `npm run test:perf`: build produksi, Board 200 tugas, 5 run (ambang 2000 ms; hasil terakhir p50 419 ms, p95 467 ms di mesin pengembangan).
- **CI** — `.github/workflows/ci.yml` (push ke `main`, PR, `workflow_dispatch`): job `quality` (lint, typecheck, unit, build), `e2e` (PostgreSQL 16, migrasi, Playwright + axe, performa), dan `container` (validasi compose prod, build image migrator/runner, migrasi, smoke health/`/masuk`/CSRF).

## Deployment produksi

Panduan lengkap ada di [`docs/OPERASI.md`](docs/OPERASI.md) bagian *Deployment produksi*.

```bash
cp deploy/env.production.example .env.production   # isi nilai nyata, jangan commit
# letakkan sertifikat TLS di deploy/certs/fullchain.pem & privkey.pem
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl -fsS https://project-man.example.com/api/health
```

- `Dockerfile` menyediakan target `runner` (non-root, Next.js standalone, `HEALTHCHECK`, preflight saat start) dan `migrator` (`prisma migrate deploy`).
- `docker-compose.prod.yml` menjalankan `db → migrate → app → nginx`; port aplikasi tidak diekspos ke host.
- **Backup**: `npm run backup:db` (arsip custom + `.sha256` + rotasi) dengan unit systemd di `deploy/systemd/` atau cron.
- **Restore drill**: `npm run restore:drill:db` memverifikasi checksum, me-restore ke database `<db>_drill_<UTC>` terisolasi, memeriksa 12 tabel + migrasi, tanpa menghapus apa pun otomatis.
- **Observability**: setiap route API menulis log JSON `api.request` (`method`, `status`, `durationMs`, `requestId`); event auth/error dicatat terpisah; probe health di `/api/health`.

## Dokumentasi & lisensi

- [`docs/OPERASI.md`](docs/OPERASI.md) — observability, deployment, backup, restore drill, gerbang rilis.
- [`PRD Aplikasi Project Manager.md`](PRD%20Aplikasi%20Project%20Manager.md) — spesifikasi produk final.
- [`desain_sistem/`](desain_sistem) — [`PRD-UI-UX-REUSE.md`](desain_sistem/PRD-UI-UX-REUSE.md) (v1.1), [`PANDUAN-DESAIN.md`](desain_sistem/PANDUAN-DESAIN.md), [`CARA-PAKAI-SINGKAT.md`](desain_sistem/CARA-PAKAI-SINGKAT.md), [`PROMPT-UI-UX.md`](desain_sistem/PROMPT-UI-UX.md), [`AUDIT-UI-UX.md`](desain_sistem/AUDIT-UI-UX.md), [`CATATAN-LISENSI.md`](desain_sistem/CATATAN-LISENSI.md).
- [`AGENTS.md`](AGENTS.md) — aturan Next.js Agent untuk repo ini.
- Lisensi **MIT** (2026) — [`LICENSE.md`](LICENSE.md); salinan lisensi referensi desain di [`desain_sistem/vkblue/LICENSE.md`](desain_sistem/vkblue/LICENSE.md).

## Catatan & risiko

1. **HTTPS wajib di produksi** — cookie `pm_session` dan `pm_team` memakai `Secure` saat `NODE_ENV=production`. Jalankan di belakang reverse proxy tepercaya (nginx menimpa `X-Real-IP`/`X-Forwarded-For`); jangan buka port aplikasi langsung.
2. **SMTP produksi** — isi `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM`. Pengiriman berjalan sinkron setelah commit tanpa antrean/retry; bila gagal, undangan dibalas `emailSent: false` dan perlu **Kirim ulang**.
3. **`SESSION_SECRET`** — wajib diisi untuk preflight, tetapi token sesi saat ini acak dan disimpan sebagai hash (belum ditandatangani dengan secret); siapkan nilai acak ≥32 byte.
4. **Rate limit & sesi** — `AuthAttempt` dibersihkan saat kuota daftar/reset dikonsumsi; sesi kedaluwarsa/dicabut tidak dihapus otomatis agar dapat diaudit.
5. **Image Docker** — base image belum dipin ke digest; pin untuk build produksi yang reproducible.
6. **Migration** — bersifat maju (tanpa rollback otomatis); rollback kode memakai image sebelumnya, rollback data lewat restore backup.
7. **Stack Compose produksi penuh** — `nginx` + TLS nyata belum dijalankan end-to-end di lingkungan pengembangan; job CI `container` memvalidasi compose, build image, migrasi, dan smoke aplikasi.
