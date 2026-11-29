#!/usr/bin/env bash
# Vérifie migrations, RLS et restauration sur PostgreSQL éphémère avec Auth simulé.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine -c max_connections=120)
tmp=$(mktemp -d)
trap 'docker stop "$db" >/dev/null; rm -rf "$tmp"' EXIT
for i in {1..60}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done
sql() { docker exec -i "$db" psql -X -v ON_ERROR_STOP=1 -U postgres "$@"; }
sql <<'SQL'
create role anon;
create role authenticated;
create schema auth;
grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('test.claims',true)::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
SQL
for migration in supabase/migrations/*.sql; do sql < "$migration"; done
sql <<'SQL'
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into auth.sessions select id,id,null from auth.users;
set role authenticated;
set test.claims='{"sub":"00000000-0000-0000-0000-000000000001","session_id":"00000000-0000-0000-0000-000000000001"}';
select public.diabia_sync_write(0,'{"synthetic":true}',false);
SQL
# La sauvegarde et la clé de test ne quittent pas la machine.
openssl rand -hex 32 > "$tmp/key"
docker exec "$db" pg_dump -U postgres -Fc postgres | openssl enc -aes-256-cbc -salt -pbkdf2 -pass file:"$tmp/key" -out "$tmp/backup"
docker exec "$db" createdb -U postgres restored
openssl enc -d -aes-256-cbc -pbkdf2 -pass file:"$tmp/key" -in "$tmp/backup" | docker exec -i "$db" pg_restore --exit-on-error -U postgres -d restored
sql -d restored <<'SQL'
set role authenticated;
set test.claims='{"sub":"00000000-0000-0000-0000-000000000001","session_id":"00000000-0000-0000-0000-000000000001"}';
do $$begin
 if (select count(*) from public.diabia_snapshots where revision=1 and payload='{"synthetic":true}')<>1 then raise exception 'snapshot absent'; end if;
 if public.diabia_sync_write(0,'{}',false)->>'conflict' is distinct from 'true' then raise exception 'revision'; end if;
end$$;
set test.claims='{"sub":"00000000-0000-0000-0000-000000000002","session_id":"00000000-0000-0000-0000-000000000002"}';
do $$begin if exists(select from public.diabia_snapshots) then raise exception 'isolation'; end if; end$$;
SQL
if [[ ${1:-} == --bench ]]; then
  # Lecture avec RLS dans la base restaurée, sur le socket privé du conteneur.
  docker exec -i "$db" sh -c 'cat > /tmp/read.sql' <<'SQL'
begin;
set local role authenticated;
set local test.claims='{"sub":"00000000-0000-0000-0000-000000000001","session_id":"00000000-0000-0000-0000-000000000001"}';
select revision,payload from public.diabia_snapshots where user_id=auth.uid();
commit;
SQL
  for clients in 10 100; do
    docker exec "$db" pgbench -U postgres -n -c "$clients" -j 2 -T 10 -f /tmp/read.sql restored &
    benchmark=$!
    sleep 3
    sql -d restored -Atc "select count(*) as connexions_pgbench from pg_stat_activity where application_name='pgbench'"
    wait "$benchmark"
  done
fi
