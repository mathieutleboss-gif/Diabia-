#!/usr/bin/env bash
# Compteur de recette isolé, sans port publié et sans identifiant externe.
set -euo pipefail
cd "$(dirname "$0")/.."
db=$(docker run --rm -d --network none redis:7-alpine)
trap 'docker stop "$db" >/dev/null' EXIT
for attempt in {1..30}; do
  if docker exec "$db" redis-cli ping | grep -qx PONG; then break; fi
  sleep 1
done
node -p "require('./lib/ia/politique.json').quota" |
  docker exec -i "$db" sh -c 'cat > /tmp/quota.lua'
reserve() {
  docker exec "$db" redis-cli --raw --eval /tmp/quota.lua \
    global:minute global:jour "$1:minute" "$1:jour" , 3 3 2 2 "$2"
}
check() {
  local result
  result=$(reserve "$2" "$3")
  [[ ${result%%$'\n'*} = "$1" ]]
}
check 1 alice 1
check 1 alice 2
check 0 alice 3
check 1 bob 4
check 0 charlie 5
echo 'Plafonds de compte et global vérifiés avec Redis isolé.'
