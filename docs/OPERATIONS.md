# Operations & MVP release

This document supplements PRD 11.3 (release preparation): minimal observability, daily backups,
and a monthly restore test procedure.

## Minimal observability

- **Health check**: `GET /api/health` runs `SELECT 1` against PostgreSQL and replies
  `200 {"status":"ok","database":"ok","timestamp":"..."}` or `503` without internal details.
  The response uses `Cache-Control: no-store`. Point monitoring/load balancer probes at
  this endpoint every 30–60 seconds; `503` means the application is alive but the database has a problem.
- **Structured logs**: the server writes one JSON line to stdout/stderr via
  `logEvent` (`src/server/logger.ts`) with `timestamp`, `level`, `event`, and contextual fields
  such as `requestId`. Sensitive keys (password, token, secret, email, cookie,
  authorization, name, ip) are filtered out automatically and string values are truncated to 160 characters.
  Example events: `api.request` (every API route using `withApi`, fields `method`,
  `status`, `durationMs`, `requestId`; level `info` for 2xx/3xx, `warn` for 4xx,
  `error` for 5xx), `api.unhandled_error`, `api.csrf_rejected`, `auth.login.failed`,
  `auth.login.success`, `health.database_failed`.
- **Basic metrics from logs**: compute latency (`durationMs` field on `api.request`, e.g. p50/p95
  per `method`+`status`), error rate (`status >= 500` or `api.unhandled_error` divided by
  total `api.request`), and login failures (`event: "auth.login.failed"` vs
  `"auth.login.success"`). All logs carry the same `requestId` as the `X-Request-Id`
  response header so they can be correlated with user reports.
- **Log collection**: in production, capture container/process manager stdout/stderr
  (e.g. `docker logs`, journald, or a sidecar) into centralized log storage. At minimum:
  14–30 day retention, alerts for `level: "error"`, spikes in `api.csrf_rejected`, and
  spikes in `auth.login.failed`.
- **Not yet present**: metrics/distributed tracing, automated alert dashboards, and
  time-series aggregation. For the MVP, health check + JSON logs + simple alerts are considered
  sufficient.

## Production deployment (Docker Compose + nginx)

Files: `Dockerfile` (`runner` and `migrator` targets), `docker-compose.prod.yml`,
`deploy/nginx/project-man.conf`, `deploy/env.production.example`,
`scripts/preflight-prod.mjs`, `deploy/systemd/project-man-backup.{service,timer}`.

- **Image**: multi-stage `node:22-bookworm-slim` + OpenSSL. `deps` runs
  `npm ci --ignore-scripts`; `builder` runs `npm run build` (Next.js
  `output: 'standalone'`); `runner` runs as the non-root `nextjs` user (uid 1001),
  containing only the standalone build + `.next/static` + `scripts/preflight-prod.mjs`, with
  `HEALTHCHECK` to `/api/health`. `migrator` contains the Prisma CLI + schema/migrations and
  runs `prisma migrate deploy` once (`node` user).
- **Start order**: `db` (`pg_isready` healthcheck) → `migrate` (finishes with exit 0) → `app`
  (healthcheck) → `nginx` (80/443). The application port is not published to the host; the only
  entry point is nginx. PostgreSQL data lives in the `pgdata` volume.
- **Preflight**: `node scripts/preflight-prod.mjs` runs before `node server.js`
  (and is available via `npm run preflight:prod`). It checks `NODE_ENV=production`,
  `DATABASE_URL`, `SESSION_SECRET` (≥32 random characters, not a placeholder), `APP_URL`
  (`https://`, no trailing slash), `SMTP_HOST`/`MAIL_FROM`, and `PORT`; it never
  prints secret values. Overrides `PREFLIGHT_ALLOW_HTTP=1`,
  `PREFLIGHT_SKIP_SMTP=1`, `PREFLIGHT_ALLOW_INSECURE_DB=1` are only for local/CI tests.
- **nginx**: TLS + HSTS, proxy headers (`X-Real-IP`, `X-Forwarded-For`,
  `X-Forwarded-Proto`), `limit_req` for auth and API endpoints, internal `/healthz`.
  Certificates at `deploy/certs/fullchain.pem` and `privkey.pem` (gitignored).
- **Release steps**:

```bash
cp deploy/env.production.example .env.production   # fill in real values, do not commit
# place TLS certificates at deploy/certs/
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
curl -fsS https://project-man.example.com/api/health
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app
```

- **Creating an administrator account**: the application does not use a global admin; ADMIN is
  a per-team role. Locally, run
  `npm run create:admin -- --email admin@project-man.local` (optional `--name`,
  `--team`, `--team-slug`, `--password`). This command is idempotent: it creates/updates
  the user, hashes the password with Argon2id, and ensures ADMIN membership in that team.
  Without `--password`, a random 24-character password is shown once in the terminal (not
  stored in the repo). In production, run it through the `migrator` image which already contains
  this script:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml run --rm \
  migrate npx tsx scripts/create-admin.ts --email admin@your-domain.id --team "Team Name"
```

- **Rollback**: images are tagged; to roll back code, run the previous `runner` image
  again. Prisma migrations are forward-only — do not delete already-applied migrations;
  create a corrective migration or restore from backup if needed.
- **Scheduled backup**: the `project-man-backup.timer` systemd unit (daily) calls
  `scripts/backup-db.sh` with `EnvironmentFile=/etc/project-man/backup.env` (example in
  `deploy/systemd/backup.env.example`). A cron alternative is in the next section.

## Daily backup

Script: `scripts/backup-db.sh` (npm: `npm run backup:db`).

- Reads `DATABASE_URL` from the environment or `.env` (the Prisma parameter `?schema=public`
  is removed automatically for `pg_dump`).
- Writes a custom archive `backups/project_manager_<UTC>.dump` (mode `0600`, folder `0700`),
  verifies the archive with `pg_restore --list`, then creates a `.sha256`.
- Optional rotation: `BACKUP_KEEP=<N>` (default `0` = no deletion) keeps the `N` newest
  archives and deletes older `.dump` + `.sha256` files in the same `BACKUP_DIR`.
  Non-numeric values are rejected before the backup runs. The `backups/` folder is gitignored.
- In production, point `BACKUP_DIR` to storage separate from the database and encrypt
  archives (e.g. `age`/`gpg`) before copying to an offsite location. Restrict access to operators.

Example daily cron (02:00 server time, 14 daily copy retention):

```cron
0 2 * * * cd /srv/project-man && BACKUP_KEEP=14 BACKUP_DIR=/mnt/backup/project-man npm run backup:db >> /var/log/project-man-backup.log 2>&1
```

The PRD minimum retention is 7 daily copies; `BACKUP_KEEP=14` provides an extra week of
margin. For long retention (4 weekly, 3 monthly), copy weekly/monthly archives to a
separate directory/storage before the daily rotation deletes them. Check
`sha256sum -c <file>.sha256` before restoring.

## Monthly restore test

A full restore is destructive if pointed at an active database. **Do not** run a
restore against the production database without approval and a fresh backup. The safe drill procedure
is already automated in `scripts/restore-drill.sh` (npm: `npm run restore:drill:db`):

```bash
BACKUP_DIR=/mnt/backup/project-man npm run restore:drill:db
# or point to a specific archive:
bash scripts/restore-drill.sh backups/project_manager_<stamp>.dump
```

The script verifies the `.sha256` checksum (required, unless `ALLOW_NO_CHECKSUM=1`), checks
`pg_restore --list`, creates a new database `<db>_drill_<UTC>` on the same server
(or `DRILL_SERVER_URL`/`DRILL_ADMIN_DB`), restores with `--no-owner --no-privileges
--exit-on-error`, then verifies 13 core tables + no pending migrations. The drill database is
**not** deleted automatically; the operator runs a smoke test and then deletes it manually
using the printed command. The script rejects unsafe drill database names or names equal
to the application database.

Manual procedure (if not using the script):

1. Take the latest archive and verify the checksum: `sha256sum -c project_manager_<stamp>.dump.sha256`.
2. Create an isolated database (example: `createdb -h 127.0.0.1 -p 5433 -U project_manager project_manager_restore_drill`).
3. Restore into the isolated database:
   `pg_restore --no-owner --no-privileges --dbname "postgresql://project_manager:project_manager@127.0.0.1:5433/project_manager_restore_drill" backups/project_manager_<stamp>.dump`.
4. Verify: count of core tables (`User`, `Team`, `Project`, `Task`, `ChecklistItem`,
   `Comment`), the `_prisma_migrations` table, then run the application with `DATABASE_URL`
   pointed at the drill database and check `/api/health` + login smoke test.
5. Record the result in the table below. Delete the drill database only after the operator confirms.

### Restore test notes

| Date (UTC) | Archive | Checksum | `pg_restore --list` | Full restore to isolated DB | Operator |
| --- | --- | --- | --- | --- | --- |
| 2027-01-01 | `project_manager_20270101T053007Z.dump` (local test via `BACKUP_DIR=/tmp/opencode/backups-test`) | OK (`sha256sum -c`) | OK — all `TABLE DATA` tables readable | Not yet run at the time of the initial test | Release automation |
| 2027-01-01 | `project_manager_20270101T053642Z.dump` (fresh backup before the drill) | OK (`sha256sum -c`) | OK | **Yes** — temporary PostgreSQL 16 cluster (`initdb`, port 5544) + `project_manager_restore_drill` database, `pg_restore --no-owner --no-privileges --exit-on-error` **79 ms**; verified 9 core tables (User 33, Team 16, TeamMembership 17, Project 35, Task 55, ChecklistItem 0, Comment 0, Session 101, `_prisma_migrations` 2, unfinished migrations 0); production build app pointed at the drill DB: `/api/health` 200, seed login 200, wrong login 401; cluster stopped and temporary data removed | Release automation |
| 2027-01-01 | `project_manager_20270101T065258Z.dump` (`scripts/restore-drill.sh` test) | OK (automatic `sha256sum -c`) | OK | **Yes** — `restore-drill.sh` script against a temporary PostgreSQL 16 cluster (port 55433) + `project_manager_drill_20270101T065310Z` DB, **76 ms**, verified 12 tables (User 33, Team 16, TeamMembership 17, TeamInvitation 0, Project 35, Task 55, ChecklistItem 0, Comment 0, Session 101, PasswordResetToken 9, AuthAttempt 439, `_prisma_migrations` 2) and 0 pending migrations; temporary cluster stopped & removed | Release automation |

Drill note 2027-01-01: the active database (port 5433) was untouched. The drill was performed on a
temporary cluster in `/tmp/opencode` that was stopped and deleted after verification; archives
and logs are stored in `/tmp/opencode/backups-test` and `/tmp/opencode/pg-drill-*.log`.
`BACKUP_KEEP=2` rotation was also tested on a temporary directory: the two oldest archives were deleted, the two
newest were kept; `BACKUP_KEEP=abc` was rejected with exit 1 before the backup.

## Release gate status (PRD 11.3)

| Criterion | Status |
| --- | --- |
| F1–F8 pass | Yes — 138 unit tests + permanent E2E suite of 27 tests (`auth` 5, `projects` 3, `team` 4, `tasks` 3, `isolation` 5, `flows` 4, `a11y` 2, `ops` 1) |
| Required API + UI Playwright isolation tests | Yes — `tests/e2e/isolation.spec.ts` (5 tests, including team/invitation/notification endpoints) + `flows.spec.ts` UI flow (4 tests) |
| axe 0 violations, 44 px targets, text ≥12 px | Yes — `tests/e2e/a11y.spec.ts` (2 tests, light/dark theme, 390 & 1280 px, app & auth pages) |
| Board 200 tasks p95 < 2 seconds (production build, 5 runs) | Yes — `npm run test:perf`; latest result p50 419 ms, p95 467 ms (runs 467/443/405/419/404 ms) |
| Daily backup | Script + cron + systemd timer unit + `BACKUP_KEEP` rotation available; archive & checksum verified locally |
| Monthly restore test recorded | Yes — full restore drill to an isolated cluster & database 2027-01-01 (79 ms; 9 tables + health/login 200) and `scripts/restore-drill.sh` test (76 ms; 12 tables + 0 pending migrations) |
| Production deployment | Multi-stage Dockerfile (non-root `runner` + `migrator`), `docker-compose.prod.yml`, nginx TLS/rate-limit, env preflight, systemd backup unit; image build + container smoke test verified locally (health 200, `/login` 200, static assets 200, login without foreign Origin 403 `CSRF_REJECTED`, migrator exit 0) |
| Minimal observability | `/api/health` + JSON logs (`api.request` latency/status, `auth.login.failed`, `api.unhandled_error`) + `requestId`; production probes/alerts must be configured by the operator |
| Manual review of axe `incomplete` findings | Yes — 2027-01-01: 2 non-contrast findings fixed (checklist badge `aria-prohibited-attr`, theme switch label `label-content-name-mismatch`); remaining 10 `color-contrast` findings (390px dock & role select) manually verified: ratio 6.22–19.43:1 (AA pass) |
| CI | `.github/workflows/ci.yml` — `quality` job (lint, typecheck, unit, build), `e2e` (PostgreSQL 16, migrations, Playwright+axe, performance), and `container` (production compose validation, migrator+runner image build, migrate, health/`/login`/CSRF smoke test); not yet run on GitHub Actions |
| Repo & documentation | Yes — MIT 2026 `LICENSE.md` (copy at `design_system/vkblue/LICENSE.md`), final PRD + `design_system/PRD-UI-UX-REUSE.md` v1.1 + synced design documents, `.env.example` safe placeholders without secrets, `.gitignore` covers `.env`/`.next`/`node_modules`/backups/certificates/outbox, `package-lock.json` available |

## Documentation & license

- **License**: MIT 2026 — [`LICENSE.md`](../LICENSE.md); design reference license copy at
  [`design_system/vkblue/LICENSE.md`](../design_system/vkblue/LICENSE.md) and compliance notes at
  [`design_system/LICENSE-NOTES.md`](../design_system/LICENSE-NOTES.md).
- **Product & design**: [`PRD Project Manager App.md`](../PRD%20Project%20Manager%20App.md),
  [`design_system/PRD-UI-UX-REUSE.md`](../design_system/PRD-UI-UX-REUSE.md),
  [`design_system/DESIGN-GUIDE.md`](../design_system/DESIGN-GUIDE.md),
  [`design_system/QUICK-START.md`](../design_system/QUICK-START.md),
  [`design_system/PROMPT-UI-UX.md`](../design_system/PROMPT-UI-UX.md),
  [`design_system/AUDIT-UI-UX.md`](../design_system/AUDIT-UI-UX.md).
- **Repo summary & how to run**: [`README.md`](../README.md).
- **Agent rules**: [`AGENTS.md`](../AGENTS.md).
