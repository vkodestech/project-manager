# Project Manager

[![CI](https://github.com/vkodestech/project-manager/actions/workflows/ci.yml/badge.svg)](https://github.com/vkodestech/project-manager/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE.md)

A **multi-team** project management web application: manage projects, a 4-column Board, checklists, comments, member invitations via email, and data isolation between teams. Built with Next.js 16 App Router, React 19, strict TypeScript, PostgreSQL 16, and Prisma 7.

- Operations & release guide: [`docs/OPERATIONS.md`](docs/OPERATIONS.md)
- Product: [`PRD Project Manager App.md`](PRD%20Project%20Manager%20App.md)
- License: [`LICENSE.md`](LICENSE.md) (MIT)

## Features

- **F1–F2 Authentication** — register, sign in, sign out, forgot/reset password via email (single-use hashed token, 1 hour), 7-day server-side session, PostgreSQL-backed rate limit, `Origin` CSRF, structured JSON logs, and `/api/health`.
- **Profile** — edit display name and email from `/profile` (reachable from the account menu), change password with current-password verification, rate-limited failed attempts, and revocation of other active sessions after a password change.
- **F3 Projects** — create/edit/archive/restore; project status (`Active`, `On hold`, `Completed`, `Cancelled`) can be selected when creating/editing and filtered in the list (ADMIN only for mutations); metadata mutations are ADMIN-only; unique name per team (case-insensitive); archived projects are read-only for ADMIN and hidden (404) from MEMBER; edit projects from both the list and the detail page; manage **project image files** on the detail page (multiple files per project, PNG/JPG/WebP max. 2 MB per image, stored in PostgreSQL, viewable, downloadable, and deletable by all members; upload/delete is read-only while archived).
- **F4 Teams & invitations** — invite via email (7-day token in the URL fragment, only the hash in the DB), accept via `/invitation`, resend/revoke, change role, assign a division, remove member, leave team, last-ADMIN rule, and active team picker (`pm_team`).
- **Divisions** — team-scoped groups managed at `/divisions` (ADMIN create/edit/delete; all members view). Names are unique per team case-insensitively. Members, invitations, and projects optionally reference one division; deleting a division unassigns them (`ON DELETE SET NULL`) and never deletes data. Projects can be filtered by division (`/projects?divisionId=...`). Usage guide: [`docs/DIVISIONS.md`](docs/DIVISIONS.md).
- **Task deadlines & delay** — optional `deadline` date per task, validated to be on or after `dueDate` (including merged PATCH validation), plus `completedAt` set when a task enters `DONE` and cleared when it leaves. Delay is derived server-side in `Asia/Jakarta`: open tasks are `ON_TRACK`, `DUE_PASSED` (past due but within deadline), or `DELAYED` (past deadline, or past due without a deadline); done tasks are `DONE_ON_TIME` or `DONE_LATE`, with late-day counters. Board cards and task details show deadline and delay badges.
- **Workspace management** — `/workspace` page (linked from the workspace picker, sidebar, account menu, and search): overview stats, ADMIN-only rename (1–80 characters, validated on the client and server), ADMIN-only permanent deletion behind a confirmation dialog, and read-only settings for MEMBERs. Deleting a workspace cascades memberships, invitations, projects, tasks, files, checklists, and comments, then switches the `pm_team` cookie to the next workspace (or clears it).
- **F5–F6 Board** — 4 columns (`TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`), drag-and-drop + keyboard controls, priority, assignee (must be a team member), due date, deadline, delay badges, `version` concurrency control (409 reloads the board), transactional `position` ordering, and a mobile layout without page overflow.
- **Task attachments** — pick files when adding or editing a task on the Board. Click the attachment count or the task title to open details, add files, view images, download, and delete attachments. PDFs can only be downloaded. All team members can manage attachments on active projects. Limits: 10 files per task, PDF/PNG/JPG/WebP, 2 MB per file and 3 MB per upload.
- **F7 Checklist** — add/check/edit/reorder/delete items, per-task progress, optimistic toggle, and live region announcements.
- **F8 Comments** — chronological, ADMIN/author delete rights, literal text rendering (XSS-safe), and `id-ID` time formatting (Asia/Jakarta).
- **UI & accessibility** — responsive shell (sidebar/rail/drawer/dock), light/dark theme, 0 axe violations, text ≥12 px, touch targets ≥44 px, and `prefers-reduced-motion` support.

## Stack

| Component | Choice |
| --- | --- |
| Runtime | Node.js `>= 20.19`, npm (`package-lock.json`) |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.9 strict |
| Database | PostgreSQL 16, Prisma ORM 7 (`prisma-client` + `@prisma/adapter-pg`) |
| Quality | ESLint 10 flat config, Vitest 5 (184 unit tests), Playwright + axe-core (45 E2E), Board 200-task performance test |
| Deployment | Multi-stage Docker (`runner` non-root + `migrator`), Docker Compose + nginx TLS, env preflight, systemd backup timer |

## Running locally

```bash
cp .env.example .env          # fill SESSION_SECRET with a random string (e.g. openssl rand -base64 48)
npm install                   # postinstall runs prisma generate
docker compose up -d db       # PostgreSQL 16 on localhost:5433
npm run db:deploy             # apply migrations (db:migrate when changing the schema)
npm run db:seed               # demo data: 2 teams, 2 projects (idempotent)
npm run dev                   # http://localhost:3000
```

- **Demo accounts** (`admin@demo.local`, `anggota@demo.local`) use placeholders and can only sign in after `SEED_DEMO_PASSWORD` (minimum 8 characters) is set when running `npm run db:seed`. New users can also register at `/register`.
- **Administrator accounts** for local/production are created via `npm run create:admin -- --email admin@project-man.local` (add `--name`, `--team`, or `--password` as needed). This command is idempotent: it creates/updates the user, hashes the password with Argon2id, and ensures the user is an ADMIN in that team. Without `--password`, a random 24-character password is shown once in the terminal.
- **Development email**: without `SMTP_HOST`, reset and invitation emails are written to `.mail-outbox/` (mode 0600, gitignored). In production `SMTP_HOST` is required.
- `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` do not require a live database.

## npm commands

| Script | Description |
| --- | --- |
| `dev` | Development server (`next dev --port 3000`) |
| `build` | Production build (`prisma generate && next build`, standalone output) |
| `start` | Run the build output (`next start --port 3000`) |
| `start:prod` | Production env preflight then `next start` |
| `preflight:prod` | Validate production env without printing secrets |
| `lint` / `typecheck` | ESLint + `tsc --noEmit` |
| `test` / `test:watch` | Vitest unit tests (no database) |
| `test:e2e` | Playwright + axe E2E (requires a live PostgreSQL; dev server starts automatically) |
| `test:perf` | Production build + Board 200-task test (port 3100) |
| `backup:db` | PostgreSQL custom-format backup + checksum + `BACKUP_KEEP` rotation |
| `restore:drill:db` | Restore drill into an isolated `<db>_drill_<UTC>` database |
| `prisma:validate` / `prisma:generate` | Validate schema / generate client |
| `db:migrate` / `db:deploy` / `db:seed` | Dev migration / production migration / demo seed |
| `create:admin` | Create/update an administrator account + ADMIN team (idempotent; random password if `--password` is omitted) |

## Project structure

```
.
├── src/
│   ├── proxy.ts              # Next.js 16 session guard, X-Request-Id, Cache-Control: no-store
│   ├── app/
│   │   ├── (auth)/           # login, register, forgot/reset password, invitation
│   │   ├── (app)/            # board, projects, task detail, members, divisions, workspace, forbidden
│   │   └── api/              # auth, teams, invitations, projects, tasks, divisions, notifications, health
│   ├── components/           # shell, projects, board (Board), members, divisions, tasks (attachments, checklist, comments)
│   ├── domain/               # pure rules + *.test.ts (auth, teams, invitations, projects, project-file, divisions, tasks, checklist, comments)
│   ├── lib/                  # Argon2id password, safe-next, http-client
│   └── server/               # DB services, session, CSRF, rate limit, mailer, logger, API auth
├── prisma/
│   ├── schema.prisma         # User, Team, TeamMembership, TeamInvitation, Division, Project, ProjectFile, Task, TaskFile, ChecklistItem, Comment, Session, AuthAttempt, PasswordResetToken
│   ├── seed.ts
│   └── migrations/           # PostgreSQL migrations including 20270101020000_task_files and 20270102010000_divisions_task_deadlines
├── tests/
│   ├── e2e/                  # auth, projects, team, tasks, divisions/deadlines, isolation, flows, a11y, workspace, profile, ops + helpers
│   └── perf/board-200.spec.ts
├── scripts/                  # backup-db.sh, restore-drill.sh, preflight-prod.mjs
├── deploy/                   # env.production.example, nginx/, systemd/, certs/
├── docs/OPERATIONS.md        # observability, deployment, backup, restore drill, release gates
├── .github/workflows/ci.yml  # quality + e2e + container
├── Dockerfile / docker-compose.yml / docker-compose.prod.yml
└── design_system/            # design reference & documents (not imported; excluded from tsconfig/ESLint)
```

## Architecture & multi-team isolation

- **An active team is required** in all project/task APIs: `requireApiUser()` checks the session, `requireApiTeam()` checks membership in the active team (`pm_team`). Resources outside membership → **404**; actions without permission inside the team → **403**; mutations on an archived project → **409 `PROJECT_ARCHIVED`**. A `pm_team` cookie belonging to another team is rejected (404 `TEAM_NOT_FOUND`), not silently used as a fallback.
- **Membership/invitation/checklist mutations** use transactions + `pg_advisory_xact_lock` to prevent races (last ADMIN, duplicate active invitations, duplicate checklist positions).
- **Security**: Argon2id passwords, session/reset/invitation tokens stored as SHA-256 hashes, `Origin`-based CSRF for all non-GET mutations, JSON body limited to 16 KB, security headers in `next.config.ts` + `proxy.ts`, and logs without PII/tokens.
- **Consistent error contract**: `{ error: { code, message, fields? } }` with codes including `VALIDATION_ERROR` (422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CSRF_REJECTED` (403), `PROJECT_ARCHIVED` (409), `VERSION_CONFLICT` (409), `LAST_ADMIN` (409), `RATE_LIMITED` (429), `EMAIL_MISMATCH` (403), `INVITATION_USED`/`INVITATION_REVOKED` (409), `INVITATION_EXPIRED` (410).

### Endpoint summary

| Area | Endpoint |
| --- | --- |
| Auth | `POST /api/auth/register`, `login`, `logout`, `forgot-password`, `reset-password`; `GET /api/health` |
| Profile | `PATCH /api/profile`, `POST /api/profile/password` |
| Teams | `GET/POST/PATCH/DELETE /api/teams`, `POST /api/teams/active`, `POST /api/teams/leave`, `POST /api/teams/members`, `PATCH/DELETE /api/teams/members/[id]` |
| Invitations | `GET/POST /api/teams/invitations`, `POST .../[id]/revoke`, `.../[id]/resend`, `POST /api/invitations/lookup`, `POST /api/invitations/accept` (optional `divisionId` on invite/accept carry-through) |
| Projects | `GET/POST /api/projects`, `GET/PATCH /api/projects/[id]`, `POST .../[id]/archive`, `POST .../[id]/restore`, `GET/PUT/DELETE .../[id]/image` (`GET /api/projects?status=...&divisionId=...` filtering) |
| Tasks | `GET/POST /api/projects/[id]/tasks`, `PATCH/DELETE /api/tasks/[id]`, `POST /api/tasks/[id]/move` (optional `deadline`; responses include derived `delay` and `completedAt`) |
| Divisions | `GET/POST /api/divisions`, `PATCH/DELETE /api/divisions/[id]` |
| Task attachments | `GET/POST /api/tasks/[id]/files`, `GET/DELETE /api/tasks/[id]/files/[fileId]` (`?download=1` to download an image) |
| Checklist | `GET/POST /api/tasks/[id]/checklist`, `PATCH/DELETE .../[itemId]`, `POST .../reorder` |
| Comments | `GET/POST /api/tasks/[id]/comments`, `DELETE .../[commentId]` |
| Other | `GET /api/notifications` |

To upload attachments, send `multipart/form-data` with one `file` field per file. When creating or editing a task with attachments, include a `task` field containing the task JSON. The task and its attachments are saved in a single transaction. Without attachments, the task API still accepts plain JSON. The attachment list returns metadata only.

Detailed contracts per feature are in [`PRD Project Manager App.md`](PRD%20Project%20Manager%20App.md) and the commit history.

## Database

- Run `npm run db:deploy` to apply migrations, including `20270101030000_project_status` (`Project.status` column with default `ACTIVE` for existing projects), project files, task attachments, and `20270102010000_divisions_task_deadlines` (`Division` table plus nullable `divisionId`/`deadline`/`completedAt` columns).
- Custom constraints added manually in migrations: lowercase email CHECK, `position >= 0` CHECK, case-insensitive unique project name index per team (`Project_team_name_lower_key`), case-insensitive unique division name index per team (`Division_team_name_lower_key`), and a partial unique index for active invitations per team+email. Preserve these constraints when creating new migrations.
- Deleting a task deletes attachments, checklist items, and comments (`onDelete: Cascade`); deleting a member does not delete data they created (`createdBy` → `Restrict`).

## Testing & quality

- **Unit** — `npm test`: 184 Vitest tests without a database (domain, attachments, password, safe-next, mailer, `withApi` logging).
- **Permanent E2E** — `npm run test:e2e`: **45 tests** Playwright + axe on an automatic dev server (requires a live PostgreSQL; in CI uses Playwright Chromium):

  | File | Coverage | Tests |
  | --- | --- | --- |
  | `tests/e2e/auth.spec.ts` | F1–F2: register/login/logout, rate limit, forgot & reset via outbox, auth UI forms | 5 |
  | `tests/e2e/projects.spec.ts` | F3: CRUD/archive/restore, roles, progress, project status, archive dialog & filter, edit from detail + image upload/delete | 6 |
  | `tests/e2e/team.spec.ts` | F4: invitations, accept via link, resend/revoke, roles, remove, leave | 6 |
  | `tests/e2e/tasks.spec.ts` | F5–F6: validation, assignee, move/version/order, 409 conflict, cascade delete, Board UI, attachments & keyboard | 5 |
  | `tests/e2e/divisions-deadlines.spec.ts` | Divisions CRUD/uniqueness/permissions/isolation/assignment, task deadline validation, delay derivation, `completedAt` lifecycle, UI smoke | 4 |
  | `tests/e2e/isolation.spec.ts` | Cross-team API + UI isolation, 401/CSRF, archived projects, team/invitation/notification endpoints | 5 |
  | `tests/e2e/flows.spec.ts` | Project → Board → task → checklist flow, comments + XSS, 390 px mobile, member role | 4 |
  | `tests/e2e/a11y.spec.ts` | axe, text ≥12 px, touch targets ≥44 px, light/dark theme at 390 & 1280 px; navigation, Board and comment layout at 320–1440 px widths | 3 |
  | `tests/e2e/workspace.spec.ts` | Workspace rename/delete, permissions, cascade, UI dialogs | 4 |
  | `tests/e2e/profile.spec.ts` | Profile update and password change flows | 2 |
  | `tests/e2e/ops.spec.ts` | Health check `GET /api/health` | 1 |

- **Performance** — `npm run test:perf`: production build, Board with 200 tasks, 5 runs (threshold 2000 ms; latest result p50 419 ms, p95 467 ms on the development machine).
- **CI** — `.github/workflows/ci.yml` (push to `main`, PR, `workflow_dispatch`): `quality` job (lint, typecheck, unit, build), `e2e` (PostgreSQL 16, migrations, Playwright + axe, performance), and `container` (production compose validation, migrator/runner image build, migration, health/`/login`/CSRF smoke test).

## Production deployment

The full guide is in [`docs/OPERATIONS.md`](docs/OPERATIONS.md), section *Production deployment*.

```bash
cp deploy/env.production.example .env.production   # fill in real values, do not commit
# place TLS certificates at deploy/certs/fullchain.pem & privkey.pem
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl -fsS https://project-man.example.com/api/health
```

- `Dockerfile` provides the `runner` target (non-root, Next.js standalone, `HEALTHCHECK`, preflight at start) and `migrator` (`prisma migrate deploy`).
- `docker-compose.prod.yml` runs `db → migrate → app → nginx`; the application port is not exposed to the host.
- **Backup**: `npm run backup:db` (custom archive + `.sha256` + rotation) with systemd units in `deploy/systemd/` or cron.
- **Restore drill**: `npm run restore:drill:db` verifies the checksum, restores to an isolated `<db>_drill_<UTC>` database, checks 13 tables + migrations, without deleting anything automatically.
- **Observability**: every API route writes an `api.request` JSON log (`method`, `status`, `durationMs`, `requestId`); auth/error events are logged separately; health probe at `/api/health`.

## Documentation & license

- [`docs/OPERATIONS.md`](docs/OPERATIONS.md) — observability, deployment, backup, restore drill, release gates.
- [`PRD Project Manager App.md`](PRD%20Project%20Manager%20App.md) — final product specification.
- [`design_system/`](design_system) — [`PRD-UI-UX-REUSE.md`](design_system/PRD-UI-UX-REUSE.md) (v1.1), [`DESIGN-GUIDE.md`](design_system/DESIGN-GUIDE.md), [`QUICK-START.md`](design_system/QUICK-START.md), [`PROMPT-UI-UX.md`](design_system/PROMPT-UI-UX.md), [`AUDIT-UI-UX.md`](design_system/AUDIT-UI-UX.md), [`LICENSE-NOTES.md`](design_system/LICENSE-NOTES.md).
- [`AGENTS.md`](AGENTS.md) — Next.js Agent rules for this repo.
- **MIT** license (2026) — [`LICENSE.md`](LICENSE.md); design reference license copy at [`design_system/vkblue/LICENSE.md`](design_system/vkblue/LICENSE.md).

## Notes & risks

1. **HTTPS is required in production** — `pm_session` and `pm_team` cookies use `Secure` when `NODE_ENV=production`. Run behind a trusted reverse proxy (nginx overrides `X-Real-IP`/`X-Forwarded-For`); do not expose the application port directly.
2. **Production SMTP** — fill in `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM`. Sending is synchronous after commit with no queue/retry; on failure, invitations reply with `emailSent: false` and require **Resend**.
3. **`SESSION_SECRET`** — required for preflight, but session tokens are currently random and stored as hashes (not signed with the secret); prepare a random value of ≥32 bytes.
4. **Rate limit & sessions** — `AuthAttempt` is cleaned up when the register/reset quota is consumed; expired/revoked sessions are not deleted automatically so they can be audited.
5. **Docker image** — base images are not pinned to a digest yet; pin them for reproducible production builds.
6. **Migrations** — forward-only (no automatic rollback); code rollback uses the previous image, data rollback uses backup restore.
7. **Full production Compose stack** — `nginx` + real TLS has not been run end-to-end in the development environment; the CI `container` job validates compose, builds images, migrates, and smoke-tests the application.
