#!/usr/bin/env bash
# Une synchronisation et une relecture par compte sur un PostgreSQL jetable sans réseau.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
trap 'docker stop "$db" >/dev/null' EXIT
for attempt in {1..60}; do
  if docker exec "$db" pg_isready -h localhost -U postgres >/dev/null; then break; fi
  sleep 1
done
sql() { docker exec -i "$db" psql -Xq -v ON_ERROR_STOP=1 -U postgres "$@"; }
cat tests/sql/auth-fictif.sql supabase/migrations/*.sql | sql
sql <<'SQL'
insert into diabia_private.gateway_key values (true,sha256(convert_to('fixture-only','UTF8')));
create sequence bench_user;
insert into auth.users select md5('load-' || i)::uuid from generate_series(1,11110) i;
insert into auth.sessions(id,user_id) select id,id from auth.users on conflict do nothing;
SQL
docker exec -i "$db" sh -c 'cat > /tmp/parcours.sql' <<'SQL'
begin;
select set_config('bench.id', md5('load-' || nextval('bench_user'))::uuid::text, true);
set local role authenticated;
set local request.headers='{"x-diabia-data-key":"fixture-only"}';
select set_config('request.jwt.claims', json_build_object('sub', current_setting('bench.id'),'session_id', current_setting('bench.id'))::text, true);
select diabia_sync_write(0,jsonb_build_object('fictif',true,'compte', current_setting('bench.id')));
do $$begin
 assert (select count(*)=1 and bool_and(payload->>'compte'=auth.uid()::text) from public.diabia_snapshots);
end$$;
commit;
SQL
for users in 10 100 1000 10000; do
  clients=25
  if (( users < clients )); then clients=$users; fi
  echo "$users comptes fictifs, $clients connexions"
  docker exec "$db" pgbench -U postgres -n -M simple -f /tmp/parcours.sql -c "$clients" -j 2 -t "$((users / clients))" postgres
done
