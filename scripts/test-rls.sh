#!/usr/bin/env bash
# Exécute les migrations dans un PostgreSQL neuf, avec des identités fictives.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
test_dir=$(mktemp -d)
restore_db=''
cleanup() {
  rm -rf -- "$test_dir"
  docker stop "$db" >/dev/null
  if [[ -n "$restore_db" ]]; then docker stop "$restore_db" >/dev/null; fi
}
trap cleanup EXIT
wait_ready() {
for attempt in {1..60}; do
  if docker exec "$1" pg_isready -h localhost -U postgres >/dev/null; then return 0; fi
  sleep 1
done
return 1
}
wait_ready "$db"
cat tests/sql/auth-fictif.sql supabase/migrations/*.sql tests/sql/isolation.sql |
  docker exec -i "$db" psql -X -v ON_ERROR_STOP=1 -U postgres >/dev/null
echo 'Isolation, révocation et privilèges PostgreSQL validés.'
# Une instance neuve ne possède pas les rôles globaux référencés par pg_dump.
restore_db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
wait_ready "$restore_db"
docker exec "$restore_db" psql -X -v ON_ERROR_STOP=1 -U postgres -c 'create role anon; create role authenticated;' >/dev/null
docker exec "$restore_db" createdb -U postgres diabia_restore
# Exercer le même producteur que le minuteur, avec un pg_dump exécuté dans le cluster fictif.
export FIXTURE_DB="$db" PGSERVICE=fixture BACKUP_DIR="$test_dir/archives"
mkdir -m 700 "$BACKUP_DIR" "$test_dir/bin"
cat > "$test_dir/bin/pg_dump" <<'DUMP'
#!/bin/sh
exec docker exec "$FIXTURE_DB" pg_dump -U postgres "$@" postgres
DUMP
chmod 700 "$test_dir/bin/pg_dump"
export PATH="$test_dir/bin:$PATH"
age-keygen -o "$test_dir/key" 2>/dev/null
AGE_RECIPIENT=$(age-keygen -y "$test_dir/key")
export AGE_RECIPIENT
if bash scripts/check-backup-age.sh; then exit 1; fi
archive=$(bash scripts/backup-postgres.sh)
bash scripts/check-backup-age.sh
test "$(stat -c %a "$BACKUP_DIR/$archive")" = 600
age --decrypt -i "$test_dir/key" "$BACKUP_DIR/$archive" |
  docker exec -i "$restore_db" pg_restore --exit-on-error -U postgres -d diabia_restore
# Un export interrompu et une seconde exécution concurrente ne publient aucune archive.
if FIXTURE_DB=fixture-absente bash scripts/backup-postgres.sh; then exit 1; fi
if flock "$BACKUP_DIR/.backup.lock" bash scripts/backup-postgres.sh; then exit 1; fi
test "$(find "$BACKUP_DIR" -name '*.dump.age' | wc -l)" -eq 1
test -z "$(find "$BACKUP_DIR" -name '.incomplete.*' -print -quit)"
# Une archive tronquée doit échouer à l’authentification. Aucune restauration partielle.
head -c -1 "$BACKUP_DIR/$archive" > "$test_dir/tronquee.age"
if age --decrypt -i "$test_dir/key" "$test_dir/tronquee.age" >/dev/null; then exit 1; fi
touch -d '2 days ago' "$BACKUP_DIR/$archive"
if bash scripts/check-backup-age.sh; then exit 1; fi
restored=$(docker exec "$restore_db" psql -XAt -v ON_ERROR_STOP=1 -U postgres -d diabia_restore   -c "select count(*) from public.diabia_snapshots where payload = '{\"fictif\":true}'")
test "$restored" = 1
docker exec -i "$restore_db" psql -X -v ON_ERROR_STOP=1 -U postgres -d diabia_restore >/dev/null <<'SQL'
set role authenticated;
set request.headers='{"x-diabia-data-key":"fixture-only"}';
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-000000000001"}';
do $$ begin
 assert not exists(select from public.diabia_snapshots), 'Lecture après restauration d’une session révoquée';
end $$;
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","session_id":"00000000-0000-4000-8000-000000000002"}';
do $$ begin
 assert diabia_session_active(), 'Session fictive active perdue';
 assert not exists(select from public.diabia_snapshots), 'Lecture intercompte après restauration';
end $$;
set role anon;
do $$ begin
 assert not has_table_privilege(current_user,'public.diabia_snapshots','SELECT');
end $$;
SQL
echo 'Sauvegarde et restauration PostgreSQL fictives validées.'
