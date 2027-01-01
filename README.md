# Project Manager

Aplikasi web Project Manager multi-tim. Fondasi hari 1: Next.js App Router + React + TypeScript ketat + PostgreSQL + Prisma, aturan domain inti, migration awal, dan tooling. Hari 2: autentikasi F1–F2 (daftar, masuk, keluar, lupa/atur ulang kata sandi, sesi server-side, rate limit, CSRF, log terstruktur, health check). Hari 2–3: shell VKBlue responsif, kelola proyek F3 (aktif/arsip/pulihkan), Board 4 kolom F5–F6 (tugas, pindah dan urutkan kartu dengan drag atau keyboard, kontrol konkurensi `version`), pemilih tim aktif dengan isolasi data antar-tim, notifikasi, pencarian, dan halaman daftar anggota. F4 (undangan email, ubah peran, keluar/hapus anggota, aturan ADMIN terakhir) selesai dan teruji. F7 (checklist tugas) dan F8 (komentar tugas beserta halaman detail gabungan) selesai dan teruji; suite E2E permanen 27 tes (Playwright + axe), uji performa Board 200 tugas, deployment produksi (Dockerfile multi-stage, Docker Compose + nginx, preflight, backup systemd, restore drill), dan panduan operasi di `docs/OPERASI.md` tersedia di repo.

## Stack & requirement

- Node.js `>= 20.19` (dikembangkan di Node 24), npm (lockfile: `package-lock.json`)
- Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9 strict
- PostgreSQL 16 · Prisma ORM 7 (`prisma-client` generator + `@prisma/adapter-pg`)
- ESLint 10 flat config (`eslint-config-next/core-web-vitals` + TypeScript), Vitest 5
- Port dev: `3000`

## Struktur

```
.
├── LICENSE.md                # MIT 2026 (salinan di desain_sistem/vkblue/LICENSE.md)
├── PRD Aplikasi Project Manager.md  # PRD produk final
├── .dockerignore
├── .env.example              # placeholder aman: DATABASE_URL, SESSION_SECRET, APP_URL, SMTP_*, SEED_DEMO_PASSWORD
├── .gitignore
├── Dockerfile                # multi-stage: runner (non-root, standalone) + migrator (prisma migrate deploy)
├── docker-compose.yml        # PostgreSQL 16 lokal (tidak dijalankan otomatis)
├── docker-compose.prod.yml   # db + migrate + app + nginx (TLS, port app internal)
├── deploy/
│   ├── env.production.example
│   ├── nginx/project-man.conf
│   ├── systemd/project-man-backup.{service,timer} + backup.env.example
│   └── certs/                # sertifikat TLS host (gitignored)
├── eslint.config.mjs         # flat config, mengabaikan desain_sistem/**
├── next.config.ts            # security headers dasar
├── package.json / package-lock.json
├── prisma.config.ts          # schema, migrations, seed, datasource (Prisma 7)
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts               # data demo netral: 2 tim, 2 proyek (idempoten)
│   └── migrations/
│       ├── migration_lock.toml
│       ├── 20261231120000_init/migration.sql
│       └── 20261231130000_add_auth_attempt/migration.sql
├── src/
│   ├── proxy.ts              # Next.js 16 proxy: guard cookie sesi, X-Request-Id, Cache-Control: no-store
│   ├── app/
│   │   ├── layout.tsx, page.tsx (beranda terproteksi → `/proyek`), not-found.tsx, error.tsx, globals.css, shell.css
│   │   ├── (auth)/           # layout + halaman masuk, daftar, lupa-kata-sandi, atur-ulang-kata-sandi, undangan
│   │   ├── (app)/            # layout shell + proyek, proyek/[id], proyek/[id]/tugas/[taskId], board, anggota, tidak-diizinkan
│   │   └── api/
│   │       ├── auth/{register,login,logout,forgot-password,reset-password}/route.ts
│   │       ├── teams/{route.ts,aktif/route.ts,keluar/route.ts,invitations/...,members/[id]/route.ts}
│   │       ├── invitations/{lihat,terima}/route.ts
│   │       ├── projects/{route.ts,[id]/{route.ts,arsip/route.ts,pulihkan/route.ts,tasks/route.ts}}
│   │       ├── tasks/[id]/{route.ts,pindah/route.ts,checklist/route.ts,checklist/[itemId]/route.ts,checklist/urutkan/route.ts,comments/route.ts,comments/[commentId]/route.ts}
│   │       ├── notifications/route.ts
│   │       └── health/route.ts
│   ├── components/           # shell/* (AppShell, sidebar, pemilih tim, dialog, notifikasi, pencarian),
│   │                         # proyek/* (daftar/buat/ubah/arsip), papan/board-client.tsx, anggota/anggota-client.tsx,
│   │                         # tugas/* (checklist-panel.tsx, comment-panel.tsx)
│   ├── domain/
│   │   ├── teams.ts          # canLeaveTeam / leaveTeam / removeTeamMember / changeMemberRole
│   │   ├── authz.ts          # assertTeamAccess, assertTeamRole, assertCanInviteMember, resolveTeamScope
│   │   ├── invitations.ts    # normalisasi email, masa berlaku, status, prepareInvitation, format token & URL undangan
│   │   ├── tokens.ts         # generateToken, hashToken (SHA-256), verifyTokenHash
│   │   ├── auth.ts           # validasi registrasi/login/reset, TTL sesi & token, aturan rate limit
│   │   ├── projects.ts       # aturan nama proyek, status arsip, validasi deskripsi
│   │   ├── tasks.ts          # validasi tugas, transisi status, aturan assignee/tenggat
│   │   ├── checklist.ts      # validasi item, urutan/permutasi, ringkasan checklist
│   │   ├── comments.ts       # validasi komentar (1–2000), hak hapus, urutan kronologis, format waktu id-ID
│   │   └── *.test.ts         # 138 tes unit Vitest
│   ├── lib/
│   │   ├── db.ts             # Prisma client singleton (server-only)
│   │   ├── password.ts       # Argon2id hash/verify + hash dummy (server-only)
│   │   ├── safe-next.ts      # safeNextPath / firstParam: redirect internal setelah login/daftar
│   │   └── http-client.ts    # helper fetch POST/PATCH/DELETE untuk form client
│   └── server/
│       ├── auth.ts           # sesi server-side, cookie pm_session, requireUser
│       ├── api-auth.ts       # requireApiUser / requireApiTeam (sesi + tim aktif terverifikasi)
│       ├── workspace.ts      # getWorkspaceContext, cookie tim aktif pm_team (set/clear), buat tim pertama
│       ├── team-invitations.ts # list/invite/revoke/resend/preview/accept undangan + email setelah commit
│       ├── team-members.ts   # advisory lock tim, ubah peran, hapus anggota, keluar (aturan ADMIN terakhir)
│       ├── projects.ts       # akses proyek dengan teamId aktif, CRUD/arsip/pulihkan
│       ├── tasks.ts          # akses tugas dengan teamId aktif, CRUD, reorder transaksional
│       ├── checklists.ts     # daftar/tambah/ubah/hapus/urutkan item checklist (advisory lock per tugas)
│       ├── comments.ts       # daftar/tambah/hapus komentar (hak hapus ADMIN vs penulis)
│       ├── http.ts           # CSRF Origin, JSON error, no-store, correlation ID, body limit, log api.request
│       ├── logger.ts         # log JSON terstruktur tanpa PII/token
│       ├── mailer.ts         # SMTP (nodemailer) / outbox dev / disabled produksi; template undangan
│       └── rate-limit.ts     # sliding window AuthAttempt di PostgreSQL
├── .github/workflows/ci.yml  # CI: quality + e2e + container (compose prod, build image, migrate, smoke)
├── docs/OPERASI.md           # observability, deployment produksi, backup, drill restore, status gerbang rilis
├── scripts/
│   ├── backup-db.sh          # pg_dump custom + verifikasi pg_restore + sha256 + rotasi BACKUP_KEEP
│   ├── restore-drill.sh      # drill restore ke database <db>_drill_<UTC> terisolasi + verifikasi tabel
│   └── preflight-prod.mjs    # validasi env produksi sebelum start (tanpa mencetak rahasia)
├── tests/
│   ├── e2e/                  # auth, projects, team, tasks, isolation, flows, a11y, ops + helpers
│   └── perf/                 # board-200.spec.ts (build produksi, 5 run)
├── playwright.config.ts      # E2E dev server port 3000
├── playwright.perf.config.ts # performa build produksi port 3100
├── vitest.config.mts
└── desain_sistem/            # referensi desain + dokumen (PRD-UI-UX-REUSE, PANDUAN-DESAIN, CARA-PAKAI-SINGKAT, PROMPT-UI-UX, AUDIT-UI-UX, CATATAN-LISENSI, vkblue/) — TIDAK diimpor/diubah; dikecualikan dari tsconfig & ESLint
```

## Menjalankan lokal

```bash
cp .env.example .env          # isi SESSION_SECRET dengan nilai acak
npm install                   # postinstall menjalankan prisma generate
docker compose up -d db       # PostgreSQL 16 di localhost:5433 (5432 dipakai layanan lain di mesin ini)
npm run db:deploy             # terapkan migration (atau db:migrate saat mengubah schema)
npm run db:seed               # data demo 2 tim, 2 proyek (idempoten); set SEED_DEMO_PASSWORD untuk mengaktifkan login akun demo
npm run dev                   # http://localhost:3000
```

Akun demo dari seed (`admin@demo.local`, `anggota@demo.local`) memakai placeholder yang tidak bisa login sampai `SEED_DEMO_PASSWORD` (minimal 8 karakter) diatur saat menjalankan `npm run db:seed`. Pengguna baru bisa mendaftar langsung lewat `/daftar`.

Email atur ulang kata sandi dan undangan tim: di **development** tanpa `SMTP_HOST`, email ditulis ke `.mail-outbox/` (mode 0600, gitignored) agar alur reset/undangan bisa diuji tanpa penyedia email. Di **produksi**, `SMTP_HOST` wajib diisi; tanpa itu pengiriman gagal (dicatat tanpa token/email) dan tautan reset tidak terkirim, meskipun respons API tetap generik. Untuk undangan, API membalas `emailSent: false` sehingga UI menampilkan peringatan dan menawarkan **Kirim ulang**; undangan tetap tersimpan dan dapat dikirim ulang setelah SMTP diperbaiki.

Build, lint, typecheck, dan tes unit **tidak** membutuhkan database hidup.

**Status F1–F8 (termasuk F4) + suite E2E permanen:** database lokal berjalan di port 5433; migration `20261231120000_init` dan `20261231130000_add_auth_attempt` diterapkan, seed dijalankan. Constraint nyata sudah diuji: CHECK email lowercase menolak huruf besar, unique index `Project_team_name_lower_key` menolak duplikat nama proyek beda kapitalisasi, CHECK `position >= 0` menolak nilai negatif, partial unique index undangan aktif menolak undangan aktif ganda untuk tim+email yang sama. Verifikasi terakhir: `npm run typecheck`, `npm run lint`, `npm test` (138 tes) lulus; `npm run build` sukses (standalone); `npm run test:e2e` (27 tes Playwright + axe) lulus; `npm run test:perf` (Board 200 tugas, build produksi, 5 run) lulus dengan p50 419 ms dan p95 467 ms; drill restore penuh 2027-01-01 ke cluster PostgreSQL sementara berhasil (79 ms) dan uji `scripts/restore-drill.sh` berhasil (76 ms, 12 tabel + 0 migrasi tertunda); image Docker `runner` & `migrator` terbangun dan smoke container lulus (`/api/health` 200, `/masuk` 200, aset statis 200, CSRF 403, migrator exit 0); tinjauan manual `incomplete` axe terdokumentasi di `docs/OPERASI.md`; smoke API F7 (34) / F8 (32) dan skrip UI F4/F7/F8 di luar repo tetap menjadi catatan regresi historis.

## Menjalankan produksi (ringkas)

Lihat `docs/OPERASI.md` bagian *Deployment produksi* untuk detail lengkap. Ringkasnya:

```bash
cp deploy/env.production.example .env.production   # isi nilai nyata, jangan commit
# letakkan sertifikat TLS di deploy/certs/fullchain.pem & privkey.pem
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl -fsS https://project-man.example.com/api/health
```

- `Dockerfile` memiliki target `runner` (non-root, Next.js standalone, `HEALTHCHECK`) dan `migrator` (`prisma migrate deploy` sekali jalan).
- `scripts/preflight-prod.mjs` memvalidasi env produksi sebelum server start (tanpa mencetak rahasia).
- `docker-compose.prod.yml` menjalankan `db → migrate → app → nginx`; port aplikasi tidak diekspos ke host.
- Backup harian: `scripts/backup-db.sh` + unit systemd timer (`deploy/systemd/`) atau cron.
- Uji restore aman: `npm run restore:drill:db` (database drill `<db>_drill_<UTC>`, tidak menghapus otomatis).

## Scripts

| Script | Perintah | Keterangan |
| --- | --- | --- |
| `dev` | `next dev --port 3000` | server pengembangan |
| `build` | `prisma generate && next build` | build produksi |
| `start` | `next start --port 3000` | jalankan hasil build |
| `start:prod` | `node scripts/preflight-prod.mjs && next start --port 3000` | start produksi dengan preflight env |
| `preflight:prod` | `node scripts/preflight-prod.mjs` | validasi env produksi |
| `lint` | `eslint .` | lint flat config |
| `typecheck` | `tsc --noEmit` | TypeScript strict |
| `test` | `vitest run` | tes unit domain |
| `test:e2e` | `playwright test` | E2E permanen 27 tes (dev server otomatis; butuh DB hidup) |
| `test:perf` | `npm run build && playwright test --config=playwright.perf.config.ts` | ukur Board 200 tugas pada build produksi (server port 3100) |
| `backup:db` | `bash scripts/backup-db.sh` | backup PostgreSQL harian (format custom + checksum) |
| `restore:drill:db` | `bash scripts/restore-drill.sh` | drill restore ke database terisolasi + verifikasi tabel |
| `prisma:validate` | `prisma validate` | validasi schema |
| `prisma:generate` | `prisma generate` | generate client ke `src/generated/prisma` (gitignored) |
| `db:migrate` | `prisma migrate dev` | migration pengembangan |
| `db:deploy` | `prisma migrate deploy` | migration produksi |
| `db:seed` | `prisma db seed` | seed data demo |

## Skema ringkas

| Model | Inti | Relasi & onDelete |
| --- | --- | --- |
| `User` | `id`, `email` unik (lowercase), `name`, `passwordHash`, timestamps | — |
| `Team` | `id`, `name`, `slug` unik, timestamps | — |
| `TeamMembership` | PK komposit `(teamId, userId)` = unique, `role` ADMIN/MEMBER, `createdAt`, index `userId` | team → Cascade; user → Cascade |
| `TeamInvitation` | `teamId`, `email`, `role`, `tokenHash` unik, `invitedById`, `expiresAt`, `acceptedAt?`, `revokedAt?`, `createdAt`, index `(teamId,email)` & `email` | team → Cascade; invitedBy → Restrict |
| `Project` | `teamId`, `name`, `description?`, `archivedAt?`, `createdById`, timestamps, unique `(teamId,name)`, index `teamId`, `(teamId,archivedAt)` | team → Cascade; createdBy → Restrict |
| `Task` | `projectId`, `title`, `description?`, `status` TODO/IN_PROGRESS/REVIEW/DONE, `priority` LOW/MEDIUM/HIGH/URGENT, `assigneeId?`, `dueDate?` (DATE), `position` Int, `version` Int default 0, `createdById`, timestamps, index `(projectId,status,position)`, `assigneeId` | project → Cascade; assignee → SetNull; createdBy → Restrict |
| `ChecklistItem` | `taskId`, `content`, `isDone`, `position`, timestamps, index `taskId` | task → Cascade |
| `Comment` | `taskId`, `authorId`, `body`, timestamps, index `(taskId,createdAt)` & `authorId` | task → Cascade; author → Restrict |
| `Session` | `userId`, `tokenHash` unik, `expiresAt`, `revokedAt?`, `createdAt`, index `userId` | user → Cascade |
| `PasswordResetToken` | `userId`, `tokenHash` unik, `expiresAt`, `usedAt?`, `createdAt`, index `userId` | user → Cascade |
| `AuthAttempt` | `id`, `bucket` (SHA-256 hex dari scope+identitas), `createdAt`, index `(bucket, createdAt)` & `createdAt` | tanpa relasi (pembersihan berkala saat konsumsi) |

Enum: `TeamRole`, `TaskStatus`, `TaskPriority`. Semua timestamp `timestamptz(3)`.

### Aturan database (ditambahkan manual di migration init)

- `CHECK (email = lower(email))` pada `User` dan `TeamInvitation`; `Team.slug` harus cocok `^[a-z0-9]+(-[a-z0-9]+)*$`.
- Partial unique index `TeamInvitation_active_team_email_key` pada `(teamId, email)` `WHERE "acceptedAt" IS NULL AND "revokedAt" IS NULL`: satu undangan aktif per email per tim. Undangan kedaluwarsa tetap menempati slot sampai di-revoke (`revokedAt` diisi) oleh service sebelum mengundang ulang.
- Unique index fungsional `Project_team_name_lower_key` pada `(teamId, lower(btrim(name)))`: nama proyek unik per tim secara case-insensitive.
- `CHECK (tokenHash ~ '^[0-9a-f]{64}$')` pada `TeamInvitation`, `PasswordResetToken`, dan `Session` — token plaintext tidak akan pernah bisa tersimpan.
- `CHECK (position >= 0)` pada `Task` dan `ChecklistItem`.

### Keputusan yang perlu diketahui

- **Urutan Board tidak memakai unique `(projectId, status, position)`.** Drag-and-drop menggeser banyak kartu dalam satu transaksi; unique constraint langsung akan bentrok di tengah transaksi (butuh deferred constraint/dua fase). Yang dipakai: index `(projectId, status, position)` + service reorder transaksional yang menulis ulang posisi berurutan. Pembacaan Board tetap terindeks. Jika nanti dibutuhkan jaminan keras, tambahkan `DEFERRABLE INITIALLY DEFERRED` unique constraint lewat migration SQL manual.
- **`Project` unik `(teamId, name)`** termasuk proyek yang diarsipkan; proyek tidak dapat berpindah tim.
- **`Task` mewarisi `teamId` dari `Project`**; `ChecklistItem`/`Comment` mewarisi dari `Task`. Assignee wajib anggota tim yang sama — dijaga service layer (bukan constraint DB) dan diuji di release gate.
- **`User` tidak dihapus cascade ke data historis**: `Project.createdById`, `Task.createdById`, `Comment.authorId`, `TeamInvitation.invitedById` memakai `Restrict`. Penghapusan akun bukan bagian MVP.
- **`archivedAt`** menandai arsip proyek; daftar proyek default memfilter `archivedAt: null`.

## Autentikasi (F1–F2)

### Alur & endpoint

| Endpoint | Perilaku |
| --- | --- |
| `POST /api/auth/register` | Validasi nama/email/kata sandi (min 8, pesan menyebut minimum), email dinormalkan lowercase, hash Argon2id (19 MiB, 2 iterasi, paralel 1), buat user + sesi, set cookie. Email sudah terdaftar → 409. Rate limit 10 percobaan/jam/IP → 429 + `Retry-After`. |
| `POST /api/auth/login` | Pesan galat generik `Email atau kata sandi salah.` (email tak dikenal tetap menjalankan verifikasi Argon2 dummy untuk menyamakan waktu). 5 kegagalan per akun+IP per 15 menit → 429 + `Retry-After` (percobaan benar pun ikut diblok sampai jendela lewat). |
| `POST /api/auth/logout` | Mencabut sesi di server (`Session.revokedAt`) dan menghapus cookie. |
| `POST /api/auth/forgot-password` | Respons generik sama untuk email terdaftar/tidak. Token acak 32 byte; hanya SHA-256 yang disimpan di `PasswordResetToken`; token lama yang belum dipakai dibatalkan saat permintaan baru; TTL 1 jam; tautan email `{APP_URL}/atur-ulang-kata-sandi#token=...`. Rate limit 3 permintaan/jam per email+IP → 429 + `Retry-After`. |
| `POST /api/auth/reset-password` | Klaim token atomik (`usedAt`) dalam transaksi; token tidak dikenal/kedaluwarsa/sudah dipakai → 400 dengan pesan yang sama. Sukses: ganti `passwordHash`, cabut semua sesi aktif user, hapus cookie, arahkan ke `/masuk?status=reset`. |
| `GET /api/health` | `SELECT 1` ke database; 200 `{status:'ok', database:'ok'}` atau 503 tanpa detail internal. |
| Halaman | `/masuk`, `/daftar`, `/lupa-kata-sandi`, `/atur-ulang-kata-sandi` (publik); `/` terproteksi dan mengalihkan ke `/masuk` bila belum masuk/ sesi dicabut/kedaluwarsa. |

### Keputusan keamanan

- **Cookie sesi** `pm_session`: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` saat `NODE_ENV=production` (wajib HTTPS di produksi), `Expires` 7 hari. Nilai cookie = token acak base64url 32 byte; server menyimpan SHA-256-nya di `Session.tokenHash` (CHECK constraint 64 hex). Validasi sesi selalu ke database (bukan hanya keberadaan cookie); `src/proxy.ts` hanya melakukan pengalihan optimistis tanpa cookie.
- **Tanpa cache untuk halaman terautentikasi**: proxy dan route API mengirim `no-store, no-cache, must-revalidate, max-age=0`, sehingga tombol Back setelah keluar tidak menampilkan data terautentikasi dari cache.
- **CSRF**: semua mutasi API (`POST`) memeriksa header `Origin` terhadap origin aplikasi/`APP_URL`/`Host` (atau `Sec-Fetch-Site: same-origin` bila `Origin` tidak ada). Origin asing/`null` → 403 `CSRF_REJECTED`.
- **Token reset tidak pernah sampai ke server lewat URL**: tautan email menaruh token di fragmen `#token=...`; halaman reset membacanya di client lalu mengirim ke API lewat body `POST`. Fragmen tidak dikirim ke server/log proxy. Token/URL/email tidak dicatat di log; `error` log hanya memuat `requestId`, nama/kode galat, atau peristiwa.
- **Rate limit** disimpan di PostgreSQL (`AuthAttempt`) dengan bucket = SHA-256 dari scope+identitas, sehingga email/IP mentah tidak tersimpan. Konsumsi kuota daftar/lupa kata sandi memakai `pg_advisory_xact_lock` per bucket agar request paralel tidak lolos dari batas; login hanya mencatat kegagalan.
- **Log terstruktur**: JSON `{timestamp, level, event, requestId, ...}`; `requestId` dibuat/diteruskan lewat `X-Request-Id` dan dikembalikan di header respons. Logger menyaring kunci sensitif (password/token/secret/email/cookie/authorization/name/ip) sebagai pengaman tambahan.
- **Galat aman**: handler auth menangkap galat tak terduga dan mengembalikan 500 `INTERNAL_ERROR` generik tanpa stack/SQL; detail hanya dicatat ke server dengan kode/nama galat.
- **IP klien** diambil dari `X-Real-IP` (diisi reverse proxy tepercaya) lalu entri paling kanan `X-Forwarded-For`; lihat risiko di bawah.
- **Aksesibilitas**: form memakai label eksplisit, `aria-invalid`/`aria-describedby` untuk galat, fokus terlihat, target sentuh ≥44px, teks ≥12px, satu `h1` per halaman, `prefers-reduced-motion` dihormati. Diuji axe (WCAG 2.0/2.1/2.2 A/AA) 0 pelanggaran pada semua halaman auth dan beranda.

## Fitur proyek, tim, dan Board (F3, F5–F6)

### Endpoint

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/teams` | Daftar tim yang diikuti pengguna beserta peran dan tim aktif. |
| `POST /api/teams` | Membuat tim baru; pembuat menjadi ADMIN dan tim baru langsung aktif. |
| `POST /api/teams/aktif` | Memilih tim aktif lewat cookie `pm_team`; tim yang bukan milik pengguna → 404. |
| `GET /api/projects` | Proyek aktif tim aktif; `?arsip=1` hanya untuk ADMIN menampilkan arsip. |
| `POST /api/projects` | Buat proyek (ADMIN): nama wajib 1–160, unik case-insensitive per tim → 409 pada kolom `name`, deskripsi opsional maks 4000. |
| `GET/PATCH /api/projects/:id` | Detail/ubah proyek. `PATCH` hanya ADMIN; proyek tim lain atau tidak aktif → 404; proyek arsip → 409 `PROJECT_ARCHIVED`. |
| `POST /api/projects/:id/arsip`, `/pulihkan` | Arsipkan/pulihkan proyek (ADMIN). Mutasi pada proyek arsip ditolak 409; MEMBER tidak melihat proyek arsip. |
| `GET/POST /api/projects/:id/tasks` | Daftar/buat tugas (semua anggota tim). Status di luar enum, tanggal tidak valid, atau assignee di luar tim → 422. |
| `PATCH/DELETE /api/tasks/:id` | Ubah (judul, deskripsi, status, prioritas, assignee, tenggat, `version`) atau hapus tugas; posisi kolom dirapikan dan progres dihitung ulang. |
| `POST /api/tasks/:id/pindah` | Pindah status/urutan dengan `version` yang diharapkan; transaksi menulis ulang posisi kolom asal/tujuan. Versi basi → 409 `VERSION_CONFLICT`. |

### Perilaku dan isolasi

- **Tim aktif wajib di semua API proyek/tugas**: `requireApiUser()` memeriksa sesi, `requireApiTeam()` memeriksa keanggotaan tim aktif (`pm_team`) dan mengembalikan 404 `TEAM_NOT_FOUND` bila tidak ada. `getProjectAccess`/`getTaskAccess` membandingkan `teamId` resource dengan tim aktif; pengguna yang menjadi anggota beberapa tim tetap tidak dapat membaca data tim non-aktif lewat URL langsung. Cookie `pm_team` yang tidak ada di keanggotaan pengguna ditolak (bukan fallback diam-diam): API membalas 404 `TEAM_NOT_FOUND`, halaman menampilkan "Pilih tim aktif" beserta tombol tim yang masih diikuti (dan pemilih tim di sidebar berubah menjadi "Pilih tim"), sehingga pengguna dapat memulihkan diri tanpa menghapus cookie manual. Tanpa cookie, keanggotaan pertama yang dipakai.
- **Board 4 kolom** (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`): kartu menampilkan judul, prioritas, assignee, tenggat (ditandai terlambat bila lewat), dan progres; tersedia drag-and-drop serta tombol keyboard "Pindahkan ke…"/naik/turun. Saat 409, UI memuat ulang papan dan memberi tahu bahwa data telah diperbarui.
- **UI proyek**: daftar dengan jumlah tugas, progres atau "Belum ada tugas", filter arsip untuk ADMIN, dialog konfirmasi arsip/hapus, pembuatan tim pertama untuk pengguna tanpa tim. Proyek arsip read-only di UI dan server.
- **Shell VKBlue**: sidebar 252 px / rail 72 px, drawer ≤960 px, dock ≤760 px, pencarian cepat, pemilih tim, panel notifikasi (placeholder kosong karena notifikasi di luar MVP), tema terang/gelap mengikuti preferensi sistem, serta kerangka aksesibilitas (skip link, fokus terlihat, target sentuh ≥44 px, `prefers-reduced-motion`).

## Undangan dan anggota tim (F4)

### Endpoint

Semua endpoint di bawah memerlukan sesi (`401` tanpa sesi) dan memakai `Runtime = nodejs`, `withApi`, serta pemeriksaan CSRF `Origin` untuk mutasi non-GET (`403 CSRF_REJECTED`). Endpoint tim memakai `requireApiTeam()`; resource di luar tim aktif → `404`.

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/teams/invitations` | Daftar undangan tim aktif yang belum diterima/dibatalkan (ADMIN; MEMBER → 403). Status efektif `PENDING`/`EXPIRED` dihitung dari `expiresAt`. |
| `POST /api/teams/invitations` | Undang email dengan peran `ADMIN`/`MEMBER` (ADMIN). Email di-trim + lowercase, validasi format (maks 320) & peran → 422; undangan aktif untuk email sama → 409 `INVITATION_EXISTS` pada `fields.email`; email anggota aktif → 409. Membuat token acak 32 byte, menyimpan **hanya** SHA-256 hash + `expiresAt` 7 hari, lalu mengirim email setelah transaksi commit. Respons `{invitation, emailSent}`. |
| `POST /api/teams/invitations/:id/batalkan` | Batalkan undangan PENDING (ADMIN) dengan mengisi `revokedAt`; idempoten untuk undangan yang sudah dibatalkan. Undangan tim lain → 404. |
| `POST /api/teams/invitations/:id/kirim-ulang` | Terbitkan token baru (hash + masa berlaku baru) dan cabut token lama (`revokedAt`) dalam satu transaksi; kirim email baru; `{invitation, emailSent}`. Undangan yang sudah diterima/dibatalkan/kedaluwarsa → 409. |
| `POST /api/invitations/lihat` | Pratinjau undangan dari body `{token}` (harus login). Membalas `{teamName, role, status, expiresAt, emailMatch}`; token tidak dikenal → 404; token milik undangan tim lain/orang lain tidak membocorkan data selain pratinjau ini. `emailMatch: false` bila email akun ≠ email undangan. |
| `POST /api/invitations/terima` | Terima undangan `{token}`: email akun harus sama persis dengan email undangan (→ 403 `EMAIL_MISMATCH`), undangan harus `PENDING` (sudah dipakai → 409 `INVITATION_USED`, dibatalkan → 409, kedaluwarsa → 410). Menambah `TeamMembership` (bila belum anggota), menandai `acceptedAt`, menyetel cookie `pm_team` ke tim tersebut, membalas `{ok, team, role, alreadyMember}`. Bila akun sudah anggota tim, peran lama dipertahankan dan undangan tetap ditandai diterima. |
| `PATCH /api/teams/members/:id` | Ubah peran anggota (`ADMIN` ↔ `MEMBER`) oleh ADMIN tim; menurunkan ADMIN terakhir atau diri sendiri saat ADMIN terakhir → 409 `LAST_ADMIN`; id di luar tim → 404; peran tidak valid → 422. |
| `DELETE /api/teams/members/:id` | Hapus anggota oleh ADMIN; ADMIN terakhir → 409 `LAST_ADMIN`; menghapus diri sendiri lewat endpoint ini ditolak (gunakan `/api/teams/keluar`). |
| `POST /api/teams/keluar` | Keluar dari tim aktif (semua peran); ADMIN terakhir → 409 `LAST_ADMIN`. Respons `{ok, nextTeamId}`; cookie `pm_team` diset ke tim berikutnya atau dihapus bila tidak ada tim tersisa. |

### Alur undangan & keamanan

- **Token di fragmen URL**: tautan undangan berbentuk `${APP_URL}/undangan#token=<base64url 43 karakter>`. Fragmen tidak dikirim ke server/proxy sehingga token tidak tercatat di log akses. Halaman `/undangan` publik (dikecualikan di `src/proxy.ts`) membaca token dari `location.hash`, menyimpannya sementara di `sessionStorage` (`pm-undangan-token`) bila pengguna perlu masuk/daftar dulu, lalu menghapusnya saat token tidak dikenal.
- **Login/daftar dengan `next`**: tautan dari `/undangan` membawa `?next=/undangan`; `src/lib/safe-next.ts` hanya menerima path internal (`/` di awal, bukan `//`, tanpa backslash/karakter kontrol) sehingga tidak bisa dipakai open redirect. Setelah login/daftar pengguna kembali ke `/undangan` dan token dipulihkan dari `sessionStorage`. Perubahan hash pada tab yang sama (`hashchange`) memicu pemeriksaan ulang token.
- **Hash token saja di DB**: `TeamInvitation.tokenHash` unik (SHA-256 hex); token mentah hanya ada di email dan body permintaan. Perbandingan dilakukan lewat hash. Indeks unik parsial di migration mencegah dua undangan aktif untuk tim+email yang sama; balapan tetap ditangani dengan advisory lock transaksi `team:${teamId}` (`lockTeam` di `src/server/team-members.ts`).
- **Serialisasi mutasi keanggotaan**: `lockTeam(tx, teamId)` memakai `pg_advisory_xact_lock` sebelum membaca jumlah ADMIN dan menulis perubahan, sehingga dua ADMIN yang keluar/menurunkan peran bersamaan tidak dapat melewati aturan ADMIN terakhir.
- **Email setelah commit**: `sendTeamInvitationEmail` dipanggil setelah transaksi tersimpan. Kegagalan kirim tidak membatalkan undangan; respons memuat `emailSent: false` dan UI menampilkan peringatan serta tombol **Kirim ulang**. Email berisi nama tim, peran, tautan `/undangan#token=...`, masa berlaku 7 hari, dan nama pengundang; HTML di-escape.
- **UI `/anggota`** (`src/components/anggota/anggota-client.tsx`): ADMIN melihat form undang (dialog dengan validasi email & peran), `select` peran per anggota, tombol hapus ikon untuk anggota lain, serta daftar undangan dengan aksi Kirim ulang/Batalkan (dialog konfirmasi). MEMBER hanya melihat daftar tanpa kontrol admin dan tombol "Keluar dari tim". Bila hanya tersisa satu ADMIN, opsi "Anggota" untuk diri sendiri dinonaktifkan, tombol keluar dinonaktifkan dengan `aria-describedby="alasan-admin-terakhir"`, dan server tetap menolak dengan 409. Semua aksi memakai dialog konfirmasi native, fokus masuk ke dialog, target sentuh ≥44px di mobile, teks ≥12px, dan `router.refresh()` setelah berhasil.
- **Setelah keluar/dihapus**: cookie `pm_team` diset ke tim berikutnya atau dihapus; pengguna tanpa tim diarahkan ke `/proyek` yang menampilkan pembuatan tim pertama. Anggota yang dihapus langsung kehilangan akses ke semua API tim tersebut.

## Checklist tugas (F7)

Halaman detail tugas `src/app/(app)/proyek/[id]/tugas/[taskId]/page.tsx` menampilkan metadata tugas dan panel checklist (`src/components/tugas/checklist-panel.tsx`); judul kartu di Board menaut ke halaman ini dan kartu menampilkan indikator `Checklist selesai/total` bila checklist berisi item. Pengguna tanpa akses tim/proyek/tugas mendapat 404; proyek arsip tetap dapat dibaca ADMIN tetapi seluruh mutasi checklist ditolak `409 PROJECT_ARCHIVED` dan UI menampilkan mode baca-saja.

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/tasks/[id]/checklist` | Item terurut (`position`, lalu `id`) beserta `summary {total, done}`. Wajib sesi + tim aktif; tugas di luar tim aktif → 404. Proyek arsip tetap dapat dibaca. |
| `POST /api/tasks/[id]/checklist` | Tambah item di akhir (`{content}`; trim, wajib 1–500 karakter → 422 `fields.content`). ADMIN & MEMBER tim aktif; proyek arsip → 409 `PROJECT_ARCHIVED`; membalas `201 {items, summary}`. |
| `PATCH /api/tasks/[id]/checklist/[itemId]` | Ubah teks dan/atau `isDone` (`{content?, isDone?}`, minimal satu field → 422). Item tugas lain/tidak ada → 404. Membalas `{items, summary}`. |
| `DELETE /api/tasks/[id]/checklist/[itemId]` | Hapus item tanpa menghapus tugas, lalu rapatkan posisi item tersisa menjadi `0..n-1`; id tidak ada → 404. |
| `POST /api/tasks/[id]/checklist/urutkan` | Terapkan urutan baru `{ids}`; `ids` wajib permutasi persis item saat ini (duplikat/kosong → 422 `fields.ids`; daftar tidak cocok → 409 `CHECKLIST_CHANGED`). UI memuat ulang daftar terbaru saat 409. |

Semua mutasi non-GET memeriksa CSRF `Origin` (403 `CSRF_REJECTED`). Tambah/hapus/urut ulang berjalan dalam transaksi dengan `pg_advisory_xact_lock(hashtext('checklist:<taskId>'))` agar posisi tidak kembar saat ada perubahan bersamaan. Menghapus tugas menghapus seluruh item checklist karena relasi `onDelete: Cascade`. Di UI, centang/batal centang bersifat optimistis (dipulihkan bila gagal), pengumuman ringkasan dibacakan lewat live region, tombol naik/turun menonaktifkan ujung daftar, dan target sentuh mobile ≥44px.

## Komentar tugas (F8)

Panel komentar (`src/components/tugas/comment-panel.tsx`) tampil di halaman detail tugas di bawah checklist, menampilkan jumlah komentar, daftar kronologis (terlama lebih dulu), waktu berformat id-ID zona Asia/Jakarta (mis. "31 Des 2026, 14.05", dari `src/domain/comments.ts`), dan formulir "Tulis komentar". Komentar tidak dapat diedit pada MVP. Teks dirender sebagai teks biasa (React escape), sehingga HTML/script yang diketik tampil literal. Penulis melihat tombol hapus untuk komentarnya sendiri, ADMIN untuk semua komentar; penghapusan memakai dialog konfirmasi. Proyek arsip: ADMIN tetap dapat membaca komentar, tetapi formulir/tombol hapus tidak tampil dan mutasi API ditolak `409 PROJECT_ARCHIVED`; MEMBER tidak dapat mengakses halaman/API proyek arsip (404).

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/tasks/[id]/comments` | Daftar komentar kronologis (`createdAt` menaik, `id` tie-breaker) berisi `{id, taskId, body, author{id,name}, createdAt, canDelete}`. Wajib sesi + tim aktif; tugas di luar tim aktif → 404. ADMIN proyek arsip tetap dapat membaca. |
| `POST /api/tasks/[id]/comments` | Tambah komentar `{body}`; trim, wajib 1–2000 karakter → 422 `fields.body`; non-string/kosong/terlalu panjang ditolak. ADMIN & MEMBER tim aktif; proyek arsip → 409 `PROJECT_ARCHIVED`; membalas `201 {comment}` dengan `canDelete: true` untuk penulis. |
| `DELETE /api/tasks/[id]/comments/[commentId]` | Hapus komentar; ADMIN boleh menghapus komentar siapa pun, MEMBER hanya miliknya (`canDelete`). Komentar milik orang lain → 403 `FORBIDDEN`; komentar tidak ada atau milik tugas lain → 404 `NOT_FOUND`. Proyek arsip → 409 `PROJECT_ARCHIVED`; membalas `{ok: true}`. |

Semua mutasi non-GET memeriksa CSRF `Origin` (403 `CSRF_REJECTED`). Menghapus tugas menghapus seluruh komentar karena relasi `onDelete: Cascade`. Live region mengumumkan jumlah komentar setelah tambah/hapus; target sentuh mobile ≥44px dan setelah komentar dihapus fokus berpindah ke area komentar.

## Aturan domain

- **Admin terakhir (`src/domain/teams.ts`)**: `canLeaveTeam`, `leaveTeam`, `canRemoveTeamMember`, `removeTeamMember`, `changeMemberRole` menolak keluar/hapus/turun peran bila hanya tersisa satu ADMIN (`code: 'LAST_ADMIN'`). Transfer admin = promosikan anggota lain menjadi ADMIN dulu. Implementasi DB wajib membungkus cek + update dalam satu transaksi (mis. `SELECT ... FOR UPDATE` atau serializable) agar dua admin tidak lolos keluar bersamaan.
- **Undangan (`src/domain/invitations.ts`)**: hanya ADMIN tim yang sama (`assertInviter` → `assertCanInviteMember`); email di-trim + lowercase + validasi (maks 320); berlaku 7 hari (`createInvitationExpiry`); status `PENDING | ACCEPTED | REVOKED | EXPIRED`; `prepareInvitation` menolak `tokenHash` yang bukan SHA-256 hex. Token dibuat dengan `generateToken()` (32 byte acak) dan disimpan sebagai `hashToken()` (`src/domain/tokens.ts`).
- **Isolasi antar-tim (`src/domain/authz.ts`)**: `assertTeamAccess(membership, resource)` membandingkan `membership.teamId` dengan `teamId` asli resource dari database. Pengguna tim A (termasuk ADMIN) ditolak untuk resource tim B. Repository wajib memakai `resolveTeamScope(membership, teamId)` pada klausa `where` proyek/tugas dan tidak boleh mempercayai `teamId` dari klien.
- **Komentar (`src/domain/comments.ts`)**: teks wajib 1–2000 karakter setelah trim; daftar diurutkan kronologis (`createdAt` menaik, `id` tie-breaker); `canDeleteComment` mengizinkan ADMIN atau penulis komentar; waktu diformat id-ID zona Asia/Jakarta; komentar tidak dapat diedit pada MVP.
- **Autentikasi (`src/domain/auth.ts`)**: email memakai `normalizeEmail` (trim + lowercase, maks 320); kata sandi 8–128 karakter; sesi 7 hari; token reset 1 jam sekali pakai; batas login 5 gagal/15 menit, daftar 10/jam, reset 3/jam. Validasi murni diuji tanpa database.
- **Release gate**: tes unit domain hanya membuktikan kebijakan. Tes isolasi API (request lintas tim → 403/404) dan E2E UI Playwright (pengguna tim A tidak melihat/mengubah data tim B) **wajib lulus sebelum rilis** dan dijadwalkan bersama halaman fitur berikutnya.

## Pengujian & operasi

- **Tes unit**: `npm test` (138 tes, tanpa database; termasuk log metrik `withApi` di `src/server/http.test.ts`).
- **E2E permanen**: `npm run test:e2e` (butuh PostgreSQL hidup; di lokal memakai Chrome sistem di `/usr/bin/google-chrome`, atau atur `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; di CI memakai Chromium hasil `playwright install`; dev server otomatis dijalankan/dihentikan, atau set `E2E_BASE_URL` ke server yang sudah hidup). Cakupan 27 tes:
  - `tests/e2e/auth.spec.ts` — F1–F2: register/login/logout, rate limit, lupa & atur ulang kata sandi lewat outbox email, form auth UI (5 tes).
  - `tests/e2e/projects.spec.ts` — F3: buat/ubah/arsip/pulihkan, hak ADMIN vs MEMBER, progres, dialog & filter arsip (3 tes).
  - `tests/e2e/team.spec.ts` — F4: undangan, terima via tautan, kirim ulang/batal, ubah peran, hapus, keluar, isolasi endpoint tim (4 tes).
  - `tests/e2e/tasks.spec.ts` — F5–F6: validasi tugas, assignee, pindah/version/urutan, konflik 409, hapus cascade + progres, UI Board + keyboard + mobile (3 tes).
  - `tests/e2e/isolation.spec.ts` — isolasi antar-tim API + UI, 401/CSRF, proyek arsip, endpoint tim/undangan/notifikasi (5 tes, syarat rilis).
  - `tests/e2e/flows.spec.ts` — alur proyek → Board → detail tugas → checklist, komentar + XSS literal + hapus, mobile 390px (overflow, target ≥44px, axe), peran member (4 tes).
  - `tests/e2e/a11y.spec.ts` — axe 0, teks ≥12px, target sentuh ≥44px pada tema terang & gelap di viewport 390px dan 1280px untuk halaman aplikasi dan autentikasi (2 tes).
  - `tests/e2e/ops.spec.ts` — health check `GET /api/health` (1 tes).
- **Performa Board 200 tugas**: `npm run test:perf` membangun build produksi lalu menjalankan server di port 3100, membuat 200 tugas, dan mengukur 5 run navigasi sampai seluruh kartu siap. Hasil ditulis ke `test-results/perf-board-200.json`; hasil terakhir p50 419 ms, p95 467 ms (ambang 2000 ms). Uji ini tidak memakai dev server.
- **Backup & observability**: `npm run backup:db` membuat arsip custom + `.sha256`, memverifikasi `pg_restore --list`, dan mendukung rotasi `BACKUP_KEEP=<N>`. Setiap route API menulis log JSON `api.request` (`method`, `status`, `durationMs`, `requestId`) selain event auth/error; lihat [`docs/OPERASI.md`](docs/OPERASI.md) untuk metrik turunan, prosedur backup harian, drill restore bulanan, catatan uji (termasuk drill restore penuh 2027-01-01 ke cluster sementara), dan hasil tinjauan manual `incomplete` axe.
- **CI**: `.github/workflows/ci.yml` (push ke `main`, pull request, `workflow_dispatch`) menjalankan tiga job: `quality` (`lint`, `typecheck`, `npm test`, `build`), `e2e` (PostgreSQL 16 service, `npm run db:deploy`, Chromium Playwright, `npm run test:e2e`, `npm run test:perf`, unggah laporan), dan `container` (validasi `docker compose` produksi, build image `migrator` + `runner`, migrasi lewat container, smoke health/`/masuk`/CSRF). Workflow belum pernah dijalankan di GitHub Actions; validasi YAML lokal dengan PyYAML.

## Lisensi & dokumen terkait

- Lisensi proyek: **MIT** (2026) — lihat [`LICENSE.md`](LICENSE.md); salinan lisensi referensi desain ada di [`desain_sistem/vkblue/LICENSE.md`](desain_sistem/vkblue/LICENSE.md) dan catatan pemenuhan lisensi di [`desain_sistem/CATATAN-LISENSI.md`](desain_sistem/CATATAN-LISENSI.md).
- Dokumen produk & desain: [`PRD Aplikasi Project Manager.md`](PRD%20Aplikasi%20Project%20Manager.md), [`desain_sistem/PRD-UI-UX-REUSE.md`](desain_sistem/PRD-UI-UX-REUSE.md) (v1.1), [`desain_sistem/PANDUAN-DESAIN.md`](desain_sistem/PANDUAN-DESAIN.md), [`desain_sistem/CARA-PAKAI-SINGKAT.md`](desain_sistem/CARA-PAKAI-SINGKAT.md), [`desain_sistem/PROMPT-UI-UX.md`](desain_sistem/PROMPT-UI-UX.md), [`desain_sistem/AUDIT-UI-UX.md`](desain_sistem/AUDIT-UI-UX.md).
- Operasi & rilis: [`docs/OPERASI.md`](docs/OPERASI.md) (observability, deployment produksi, backup, restore drill, gerbang rilis).
- Aturan agen/kontribusi otomatis: [`AGENTS.md`](AGENTS.md) (aturan Next.js Agent untuk proyek ini).

## Hari berikutnya dan risiko

1. **Rilis MVP**: suite E2E permanen, uji performa, workflow CI, drill restore penuh (cluster sementara, 2027-01-01), dan tinjauan manual `incomplete` axe sudah selesai (lihat `docs/OPERASI.md`). Sebelum rilis: jalankan `.github/workflows/ci.yml` pertama kali di GitHub Actions, siapkan backup offsite terenkripsi, dan konfigurasi probe/alert produksi untuk log `level: "error"` / `auth.login.failed`. Pertahankan `requireApiTeam()` + transaksi/advisory lock untuk setiap perubahan keanggotaan/undangan/checklist/komentar baru.
2. **Proxy tepercaya untuk IP**: `getClientIp` mempercayai `X-Real-IP`/`X-Forwarded-For` paling kanan. Di produksi, pasang di belakang reverse proxy yang menimpa header tersebut (mis. nginx `proxy_set_header X-Real-IP $remote_addr; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). Jangan buka port aplikasi langsung ke internet; jika terpaksa, tambahkan pembacaan alamat soket atau rate limit tambahan di edge.
3. **SMTP produksi**: isi `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM` agar tautan reset dan undangan terkirim. Tanpa itu, `forgot-password` tetap membalas generik tetapi email gagal (dicatat di log) dan pengguna tidak menerima tautan; undangan dibalas `emailSent: false` dan perlu dikirim ulang. Pertimbangkan antrean/retry untuk pengiriman email di produksi (saat ini pengiriman sinkron setelah commit; kegagalan tidak di-retry otomatis).
4. **`SESSION_SECRET` belum dipakai langsung**: token sesi dibuat acak dan disimpan sebagai hash, bukan ditandatangani dengan secret; variabel dipertahankan untuk kebutuhan penandatanganan lain di masa depan (mis. cookie tambahan) dan boleh diisi acak.
5. **Rate limit & sesi berbasis DB**: tabel `AuthAttempt` dibersihkan (entri >24 jam) saat kuota daftar/reset dikonsumsi; bila fitur auth jarang dipakai, tambahkan job pembersihan berkala. Sesi kedaluwarsa/dicabut tidak dihapus otomatis (tetap dapat diaudit).
6. **Tes otomatis**: 138 unit test (domain, safe-next, mailer, log `withApi`) berjalan di `npm test`; suite Playwright/axe permanen (27 tes) berjalan di `npm run test:e2e` dengan DB hidup; uji performa Board 200 tugas berjalan di `npm run test:perf` (build produksi). Skrip smoke API F4/F7/F8 dan UI F4/F7/F8 di luar repo adalah catatan verifikasi manual historis dan tidak diperlukan lagi untuk gerbang rilis. Workflow CI sudah tersedia di `.github/workflows/ci.yml` tetapi belum dijalankan di GitHub Actions.
7. **Database lokal**: PostgreSQL 16 berjalan di Docker Compose port host **5433** dengan `.env` lokal (tidak di-commit). Migration init + `add_auth_attempt` dan seed sudah diterapkan serta constraint diuji pada DB nyata.
8. **Perbedaan Prisma CLI**: Prisma 7.10.1 memakai `--to-schema` (bukan `--to-schema-datamodel`) pada `prisma migrate diff`. Perintah yang dipakai: `npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/migrations/20261231120000_init/migration.sql`, lalu constraint manual ditambahkan di akhir file. Migration `20261231130000_add_auth_attempt` dibuat dengan `prisma migrate dev` lalu di-rename agar berurutan.
9. **Referensi desain**: `desain_sistem/vkblue` tidak diimpor ke build, dikecualikan dari `tsconfig.json` dan ESLint. Token warna netral/biru di `src/app/globals.css` diadaptasi dari token VKBlue tanpa komponen/domain HRIS. `.eyebrow` memakai `--tintink` (bukan `--brand-teks`) untuk memenuhi kontras AA di latar `--bg`.
10. **Navigasi setelah login di build produksi**: tautan merek di halaman auth sempat mem-prefetch `/` saat belum login sehingga redirect `/` → `/masuk` ter-cache router klien dan `router.replace('/')` setelah login kembali ke `/masuk`. Perbaikan: form masuk/daftar langsung menuju `/proyek` dan tautan merek memakai `prefetch={false}`. Jangan mengembalikan `router.replace('/')` di form auth tanpa menguji build produksi.
11. **Cookie `Secure` di produksi**: `pm_session` dan `pm_team` memakai `Secure` saat `NODE_ENV=production`, jadi produksi wajib HTTPS (localhost dianggap aman oleh browser modern untuk pengujian lokal).
12. **Undangan & email**: pengiriman email undangan terjadi sinkron setelah commit transaksi tanpa antrean/retry; bila SMTP gagal sementara, ADMIN harus menekan Kirim ulang. Token undangan berlaku 7 hari dan sekali pakai; undangan yang kedaluwarsa tetap tampil di daftar ADMIN dengan status Kedaluwarsa sampai dikirim ulang/dibatalkan. URL undangan memakai fragmen (`#token=`) sehingga tidak pernah sampai ke server; pastikan tidak ada kode yang memindahkan token ke query/path/log.
