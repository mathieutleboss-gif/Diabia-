#!/usr/bin/env bash
# L’archive n’est publiée qu’après réussite de pg_dump et du chiffrement.
set -euo pipefail
umask 077
: "${PGSERVICE:?Service libpq requis}" "${BACKUP_DIR:?Répertoire privé requis}" "${AGE_RECIPIENT:?Clé publique age requise}"
[[ "$AGE_RECIPIENT" == age1* && -d "$BACKUP_DIR" ]]
exec 9>"$BACKUP_DIR/.backup.lock"
flock --nonblock 9
tmp=$(mktemp "$BACKUP_DIR/.incomplete.XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
pg_dump --no-password --format=custom | age --encrypt --recipient "$AGE_RECIPIENT" > "$tmp"
test -s "$tmp"
file="diabia-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*.}.dump.age"
# Même système de fichiers. Le lien atomique refuse tout écrasement.
ln -- "$tmp" "$BACKUP_DIR/$file"
printf '%s\n' "$file"
