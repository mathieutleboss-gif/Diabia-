#!/usr/bin/env bash
# Exécute les migrations dans un PostgreSQL neuf, avec des identités fictives.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
trap 'docker stop "$db" >/dev/null' EXIT
for attempt in {1..60}; do
  if docker exec "$db" pg_isready -h localhost -U postgres >/dev/null; then break; fi
  sleep 1
done
cat tests/sql/auth-fictif.sql supabase/migrations/*.sql tests/sql/isolation.sql |
  docker exec -i "$db" psql -X -v ON_ERROR_STOP=1 -U postgres >/dev/null
echo 'Isolation, révocation et privilèges PostgreSQL validés.'
# Recette de restauration vers une base neuve, dans le même conteneur isolé.
docker exec "$db" createdb -U postgres diabia_restore
docker exec "$db" pg_dump -Fc -U postgres postgres |
  docker exec -i "$db" pg_restore --exit-on-error -U postgres -d diabia_restore
restored=$(docker exec "$db" psql -XAt -v ON_ERROR_STOP=1 -U postgres -d diabia_restore   -c "select count(*) from public.diabia_snapshots where payload = '{\"fictif\":true}'")
test "$restored" = 1
docker exec -i "$db" psql -X -v ON_ERROR_STOP=1 -U postgres -d diabia_restore >/dev/null <<'SQL'
set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-8000-000000000001"}';
do $$ begin
 assert not exists(select from public.diabia_snapshots), 'Lecture après restauration d’une session révoquée';
end $$;
SQL
echo 'Sauvegarde et restauration PostgreSQL fictives validées.'
