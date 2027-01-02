#!/usr/bin/env bash
# Monthly restore drill to an isolated database (drill).
#
# Usage:
#   npm run restore:drill:db
#   BACKUP_DIR=/mnt/backup/project-man bash scripts/restore-drill.sh
#   bash scripts/restore-drill.sh backups/project_manager_<stamp>.dump
#
# This script does NOT touch the application database: it creates a new
# database named <db>_drill_<UTC> on the same PostgreSQL server (or DRILL_SERVER_URL),
# restores the archive there, verifies the core tables, then stops. The drill
# database is NOT deleted automatically; the operator verifies it and then deletes
# it manually (cleanup command is printed at the end). Do not run against
# production without operator approval.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${DATABASE_URL:-}" && -f "$ROOT/.env" ]]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT/.env" | head -n 1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
fi
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required (environment or .env)" >&2
  exit 1
fi

for cmd in pg_restore psql sha256sum; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Command '$cmd' not found in PATH" >&2
    exit 1
  fi
done

BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"

if [[ $# -ge 1 ]]; then
  DUMP="$1"
else
  DUMP="$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'project_manager_*.dump' -printf '%T@ %p\n' \
    | sort -k1,1nr -k2,2r | head -n 1 | cut -d' ' -f2-)"
fi
if [[ -z "${DUMP:-}" || ! -f "$DUMP" ]]; then
  echo "Backup archive not found (BACKUP_DIR=$BACKUP_DIR)" >&2
  exit 1
fi

DUMP_DIR="$(cd "$(dirname "$DUMP")" && pwd)"
DUMP_BASE="$(basename "$DUMP")"

# 1) Verify checksum if available.
if [[ -f "$DUMP_DIR/${DUMP_BASE}.sha256" ]]; then
  (cd "$DUMP_DIR" && sha256sum -c "${DUMP_BASE}.sha256")
elif [[ "${ALLOW_NO_CHECKSUM:-0}" == "1" ]]; then
  echo "WARNING: checksum is missing; skipped because ALLOW_NO_CHECKSUM=1" >&2
else
  echo "Checksum ${DUMP_DIR}/${DUMP_BASE}.sha256 not found" >&2
  exit 1
fi

# 2) Ensure the archive can be read by pg_restore.
pg_restore --list "$DUMP" >/dev/null

# 3) Derive the admin URL (maintenance database) from DATABASE_URL without printing secrets.
readarray -t URL_PARTS < <(DATABASE_URL="$DATABASE_URL" node -e '
  const u = new URL(process.env.DATABASE_URL);
  u.searchParams.delete("schema");
  const db = decodeURIComponent(u.pathname.replace(/^\//, ""));
  const adminDb = process.env.DRILL_ADMIN_DB || "postgres";
  const mk = (name) => { const c = new URL(u.toString()); c.pathname = "/" + encodeURIComponent(name); return c.toString(); };
  process.stdout.write(db + "\n" + mk(adminDb) + "\n" + mk("__DRILL__") + "\n");
')
PROD_DB="${URL_PARTS[0]}"
ADMIN_URL="${URL_PARTS[1]}"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE_SAFE="$(printf '%s' "${PROD_DB:-project_manager}" | tr '[:upper:]-' '[:lower:]_' | tr -cd 'a-z0-9_')"
DRILL_DB="${DRILL_DB:-${BASE_SAFE}_drill_${STAMP}}"
if [[ ! "$DRILL_DB" =~ ^[a-zA-Z0-9_]+_drill_[0-9]{8}T[0-9]{6}Z$ ]]; then
  echo "Unsafe drill database name: $DRILL_DB (must end with _drill_<UTC>)" >&2
  exit 1
fi
if [[ "$DRILL_DB" == "$PROD_DB" ]]; then
  echo "The drill database must not be the same as the application database" >&2
  exit 1
fi
DRILL_URL="${URL_PARTS[2]/__DRILL__/$DRILL_DB}"

echo "Drill restore: $DUMP_BASE -> database $DRILL_DB"

# 4) Create a new drill database (fails if it already exists; never deletes anything).
psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -q \
  -c "CREATE DATABASE \"$DRILL_DB\"" 

# 5) Full restore with timing.
START_MS="$(date +%s%3N)"
if ! pg_restore --no-owner --no-privileges --exit-on-error --dbname "$DRILL_URL" "$DUMP"; then
  echo "RESTORE FAILED into database $DRILL_DB (left in place for investigation)." >&2
  echo "Cleanup: psql \"<ADMIN_URL>\" -c 'DROP DATABASE \"$DRILL_DB\"'" >&2
  exit 1
fi
END_MS="$(date +%s%3N)"
RESTORE_MS=$(( END_MS - START_MS ))

# 6) Verify core tables & migrations.
TABLES=(User Team TeamMembership TeamInvitation Project ProjectFile Task TaskFile ChecklistItem Comment Session PasswordResetToken AuthAttempt _prisma_migrations)
for table in "${TABLES[@]}"; do
  exists="$(psql "$DRILL_URL" -At -v ON_ERROR_STOP=1 -c "SELECT to_regclass('public.\"$table\"') IS NOT NULL")"
  if [[ "$exists" != "t" ]]; then
    echo "VERIFICATION FAILED: table $table is missing from drill database $DRILL_DB" >&2
    echo "Cleanup: psql \"<ADMIN_URL>\" -c 'DROP DATABASE \"$DRILL_DB\"'" >&2
    exit 1
  fi
done

PENDING_MIGRATIONS="$(psql "$DRILL_URL" -At -v ON_ERROR_STOP=1 \
  -c 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL')"
if [[ "$PENDING_MIGRATIONS" != "0" ]]; then
  echo "VERIFICATION FAILED: $PENDING_MIGRATIONS migrations are unfinished/rolled back" >&2
  exit 1
fi

echo "Core table verification (row counts):"
for table in "${TABLES[@]}"; do
  count="$(psql "$DRILL_URL" -At -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM \"$table\"")"
  echo "  - $table: $count"
done

echo "DRILL OK: $DRILL_DB from $DUMP_BASE in ${RESTORE_MS} ms"
echo "Next steps (operator): point the staging app at the drill database for a smoke test of /api/health + login, then delete it:"
echo "  psql \"<ADMIN_URL>\" -c 'DROP DATABASE \"$DRILL_DB\"'"
