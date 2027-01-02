#!/usr/bin/env bash
# /usr/local/sbin/project-man-backup.sh
# chmod 700, owner root. Dipanggil oleh cron aaPanel.
set -euo pipefail
set -a
. /etc/project-man/backup.env
set +a
exec bash /www/wwwroot/project-man/scripts/backup-db.sh
