#!/usr/bin/env bash
# Exécute les migrations dans un PostgreSQL neuf, avec des identités fictives.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
restore_db=''
cleanup() {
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
docker exec "$db" pg_dump -Fc -U postgres postgres |
  docker exec -i "$restore_db" pg_restore --exit-on-error -U postgres -d diabia_restore
restored=$(docker exec "$restore_db" psql -XAt -v ON_ERROR_STOP=1 -U postgres -d diabia_restore   -c "select count(*) from public.diabia_snapshots where payload = '{\"fictif\":true}'")
test "$restored" = 1
docker exec -i "$restore_db" psql -X -v ON_ERROR_STOP=1 -U postgres -d diabia_restore >/dev/null <<'SQL'
set role authenticated;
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
