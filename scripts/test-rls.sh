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
