#!/usr/bin/env bash
set -euo pipefail
record=${1:?Usage: bash scripts/finish-mission.sh missions/AAAA-MM-JJ-nom.md}
[[ $record == missions/*.md && -f $record ]] || exit 2
python3 scripts/project-status.py
git add -- "$record" PROJECT_STATUS.md
