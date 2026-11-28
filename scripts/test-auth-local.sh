#!/usr/bin/env bash
# Compte jetable sur un réseau Docker interne, sans port publié ni envoi d'e-mail.
set -euo pipefail
cd "$(dirname "$0")/.."
network=$(docker network create --internal "diabia-auth-test-$$")
db=''
auth=''
cleanup() {
  if [[ -n "$auth" ]]; then docker rm -fv "$auth" >/dev/null; fi
  if [[ -n "$db" ]]; then docker rm -fv "$db" >/dev/null; fi
  docker network rm "$network" >/dev/null
}
trap cleanup EXIT
db=$(docker run -d --network "$network" --network-alias db -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine)
for attempt in {1..60}; do
  if docker exec "$db" pg_isready -h localhost -U postgres >/dev/null; then break; fi
  sleep 1
done
docker exec "$db" psql -U postgres -v ON_ERROR_STOP=1 -c 'create schema auth; alter role postgres set search_path=auth,public;' >/dev/null
export GOTRUE_JWT_SECRET
GOTRUE_JWT_SECRET=$(openssl rand -hex 32)
auth=$(docker run -d --network "$network" --network-alias auth \
  -e GOTRUE_JWT_SECRET -e GOTRUE_JWT_ADMIN_ROLES=service_role \
  -e GOTRUE_DB_DRIVER=postgres -e DATABASE_URL=postgres://postgres@db/postgres \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 \
  -e GOTRUE_SITE_URL=https://diabia.example.test -e API_EXTERNAL_URL=https://auth.example.test \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true supabase/gotrue:v2.177.0)
docker run --rm --network "$network" -e GOTRUE_JWT_SECRET -v "$PWD:/source:ro" -w /source node:22-alpine node scripts/check-auth-local.mjs
