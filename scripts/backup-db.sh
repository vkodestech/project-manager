#!/usr/bin/env bash
# Backup harian PostgreSQL (format custom, dapat di-restore dengan pg_restore).
# Pemakaian:
#   npm run backup:db
#   BACKUP_DIR=/mnt/backup bash scripts/backup-db.sh
#   BACKUP_KEEP=14 BACKUP_DIR=/mnt/backup bash scripts/backup-db.sh
# Script ini membaca database (pg_dump) dan hanya menghapus arsip lama bila
# BACKUP_KEEP diisi angka > 0 (menyimpan N arsip terbaru, menghapus sisanya).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "${DATABASE_URL:-}" && -f "$ROOT/.env" ]]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT/.env" | head -n 1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
fi
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL wajib diisi (environment atau .env)" >&2
  exit 1
fi

# Prisma memakai parameter `?schema=public` yang tidak dikenal pg_dump.
PG_URL="$(DATABASE_URL="$DATABASE_URL" node -e 'const u = new URL(process.env.DATABASE_URL); u.searchParams.delete("schema"); process.stdout.write(u.toString());')"

BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
BACKUP_KEEP="${BACKUP_KEEP:-0}"
if ! [[ "$BACKUP_KEEP" =~ ^[0-9]+$ ]]; then
  echo "BACKUP_KEEP harus bilangan bulat >= 0" >&2
  exit 1
fi
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR" 2>/dev/null || true

umask 077
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/project_manager_${STAMP}.dump"
TMP="$FILE.tmp"
trap 'rm -f "$TMP" "$FILE" "${FILE}.sha256"' ERR

pg_dump "$PG_URL" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --compress=6 \
  --file="$TMP"

# Pastikan arsip dapat dibaca pg_restore sebelum dinyatakan berhasil.
pg_restore --list "$TMP" >/dev/null
mv "$TMP" "$FILE"
trap - ERR

if command -v sha256sum >/dev/null 2>&1; then
  BASE="$(basename "$FILE")"
  (cd "$BACKUP_DIR" && sha256sum "$BASE" > "${BASE}.sha256")
fi

# Rotasi opsional: hanya aktif bila BACKUP_KEEP > 0.
if (( BACKUP_KEEP > 0 )); then
  mapfile -t ARCHIVES < <(
    find "$BACKUP_DIR" -maxdepth 1 -type f -name 'project_manager_*.dump' -printf '%T@ %p\n' \
      | sort -k1,1nr -k2,2r \
      | cut -d' ' -f2-
  )
  if (( ${#ARCHIVES[@]} > BACKUP_KEEP )); then
    for OLD in "${ARCHIVES[@]:$BACKUP_KEEP}"; do
      rm -f -- "$OLD" "${OLD}.sha256"
      echo "Rotasi: hapus $(basename "$OLD")"
    done
  fi
fi

echo "Backup OK: $FILE"
