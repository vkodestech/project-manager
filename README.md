# Project Manager

Aplikasi web Project Manager multi-tim. Fondasi hari 1: Next.js App Router + React + TypeScript ketat + PostgreSQL + Prisma, aturan domain inti, migration awal, dan tooling. Halaman fitur (login/register/reset, daftar proyek, Board) dikerjakan hari 2–3.

## Stack & requirement

- Node.js `>= 20.19` (dikembangkan di Node 24), npm (lockfile: `package-lock.json`)
- Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9 strict
- PostgreSQL 16 · Prisma ORM 7 (`prisma-client` generator + `@prisma/adapter-pg`)
- ESLint 10 flat config (`eslint-config-next/core-web-vitals` + TypeScript), Vitest 5
- Port dev: `3000`

## Struktur

```
.
├── .env.example              # placeholder aman: DATABASE_URL, SESSION_SECRET, APP_URL
├── .gitignore
├── docker-compose.yml        # PostgreSQL 16 lokal (tidak dijalankan otomatis)
├── eslint.config.mjs         # flat config, mengabaikan desain_sistem/**
├── next.config.ts            # security headers dasar
├── package.json / package-lock.json
├── prisma.config.ts          # schema, migrations, seed, datasource (Prisma 7)
├── prisma/
│   ├── schema.prisma
│   ├── seed.ts               # data demo netral: 2 tim, 2 proyek (idempoten)
│   └── migrations/
│       ├── migration_lock.toml
│       └── 20261231120000_init/migration.sql
├── src/
│   ├── app/                  # layout (lang=id), page placeholder, not-found, globals.css (token)
│   ├── domain/
│   │   ├── teams.ts          # canLeaveTeam / leaveTeam / removeTeamMember / changeMemberRole
│   │   ├── authz.ts          # assertTeamAccess, assertTeamRole, assertCanInviteMember, resolveTeamScope
│   │   ├── invitations.ts    # normalisasi email, masa berlaku, status, prepareInvitation
│   │   ├── tokens.ts         # generateToken, hashToken (SHA-256), verifyTokenHash
│   │   └── *.test.ts         # 49 tes unit Vitest
│   └── lib/db.ts             # Prisma client singleton (server-only)
├── vitest.config.mts
└── desain_sistem/            # folder referensi desain (TIDAK diimpor/diubah; dikecualikan dari tsconfig & ESLint)
```

## Menjalankan lokal

```bash
cp .env.example .env          # isi SESSION_SECRET dengan nilai acak
npm install                   # postinstall menjalankan prisma generate
docker compose up -d db       # opsional; butuh izin sebelum dijalankan
npm run db:migrate            # buat/terapkan migration ke PostgreSQL lokal
npm run db:seed               # opsional: data demo 2 tim, 2 proyek
npm run dev                   # http://localhost:3000
```

Build, lint, typecheck, dan tes unit **tidak** membutuhkan database hidup.

## Scripts

| Script | Perintah | Keterangan |
| --- | --- | --- |
| `dev` | `next dev --port 3000` | server pengembangan |
| `build` | `prisma generate && next build` | build produksi |
| `start` | `next start --port 3000` | jalankan hasil build |
| `lint` | `eslint .` | lint flat config |
| `typecheck` | `tsc --noEmit` | TypeScript strict |
| `test` | `vitest run` | tes unit domain |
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

## Aturan domain

- **Admin terakhir (`src/domain/teams.ts`)**: `canLeaveTeam`, `leaveTeam`, `canRemoveTeamMember`, `removeTeamMember`, `changeMemberRole` menolak keluar/hapus/turun peran bila hanya tersisa satu ADMIN (`code: 'LAST_ADMIN'`). Transfer admin = promosikan anggota lain menjadi ADMIN dulu. Implementasi DB wajib membungkus cek + update dalam satu transaksi (mis. `SELECT ... FOR UPDATE` atau serializable) agar dua admin tidak lolos keluar bersamaan.
- **Undangan (`src/domain/invitations.ts`)**: hanya ADMIN tim yang sama (`assertInviter` → `assertCanInviteMember`); email di-trim + lowercase + validasi (maks 320); berlaku 7 hari (`createInvitationExpiry`); status `PENDING | ACCEPTED | REVOKED | EXPIRED`; `prepareInvitation` menolak `tokenHash` yang bukan SHA-256 hex. Token dibuat dengan `generateToken()` (32 byte acak) dan disimpan sebagai `hashToken()` (`src/domain/tokens.ts`).
- **Isolasi antar-tim (`src/domain/authz.ts`)**: `assertTeamAccess(membership, resource)` membandingkan `membership.teamId` dengan `teamId` asli resource dari database. Pengguna tim A (termasuk ADMIN) ditolak untuk resource tim B. Repository wajib memakai `resolveTeamScope(membership, teamId)` pada klausa `where` proyek/tugas dan tidak boleh mempercayai `teamId` dari klien.
- **Release gate**: tes unit domain hanya membuktikan kebijakan. Tes isolasi API (request lintas tim → 403/404) dan E2E UI Playwright (pengguna tim A tidak melihat/mengubah data tim B) **wajib lulus sebelum rilis** dan dijadwalkan bersama halaman hari 2–3.

## Hari 2–3 dan risiko

1. **Auth & sesi**: implementasi register/login/reset (F1–F2) memakai hash password (scrypt/argon2), cookie sesi `HttpOnly` + `Secure` + `SameSite`, rate limit endpoint auth, dan `SESSION_SECRET` dari env. Seed hari 1 memakai `passwordHash` placeholder yang tidak dapat login — ganti saat auth tersedia. `src/lib/db.ts` sudah siap (Prisma 7 + `PrismaPg` adapter).
2. **Halaman & API fitur**: daftar proyek, anggota, Board, detail tugas, checklist, komentar. Semua Route Handler/Server Action memvalidasi input di boundary, memakai `assertTeamAccess`/`resolveTeamScope`, dan memakai transaksi untuk reorder Board serta perubahan peran/keanggotaan.
3. **Tes**: tambah tes API lintas tim dan E2E Playwright sebagai release gate; tes unit baru untuk aturan assignee satu tim, slug team, dan transisi undangan.
4. **Verifikasi DB nyata**: migration init (termasuk CHECK & partial unique index) belum dijalankan ke PostgreSQL karena Docker/DB tidak dijalankan tanpa izin. Langkah pertama hari 2: `cp .env.example .env`, `docker compose up -d db`, `npm run db:migrate`, `npm run db:seed`, lalu uji constraint.
5. **Perbedaan Prisma CLI**: Prisma 7.10.1 memakai `--to-schema` (bukan `--to-schema-datamodel`) pada `prisma migrate diff`. Perintah yang dipakai: `npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/migrations/20261231120000_init/migration.sql`, lalu constraint manual ditambahkan di akhir file.
6. **Referensi desain**: `desain_sistem/vkblue` tidak diimpor ke build, dikecualikan dari `tsconfig.json` dan ESLint. Token warna netral/biru di `src/app/globals.css` diadaptasi dari token VKBlue tanpa komponen/domain HRIS.
