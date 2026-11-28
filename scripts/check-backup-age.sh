#!/usr/bin/env bash
# Contrôle à brancher sur la supervision du dépôt d’archives.
set -euo pipefail
: "${BACKUP_DIR:?Répertoire requis}"
max_minutes=${BACKUP_MAX_MINUTES:-1560}
[[ "$max_minutes" =~ ^[1-9][0-9]*$ ]]
recent=$(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'diabia-*.dump.age' -size +0c \
  -newermt "$max_minutes minutes ago" ! -newermt now -print -quit)
if [[ -z "$recent" ]]; then
  echo 'Aucune sauvegarde complète récente dans le dépôt.' >&2
  exit 1
fi
