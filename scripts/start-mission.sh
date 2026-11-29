#!/usr/bin/env bash
set -euo pipefail
branch=${1:?Usage: bash scripts/start-mission.sh mission/nom}
[[ $branch == mission/* ]] && git check-ref-format --branch "$branch" >/dev/null || exit 2
[[ -z $(git status --porcelain) ]] || { echo "Enregistrer le travail en cours." >&2; exit 1; }
[[ $(git symbolic-ref --short HEAD) == main ]] || { echo "Revenir sur main." >&2; exit 1; }
git fetch origin +refs/heads/main:refs/remotes/origin/main
[[ $(git ls-remote --symref origin HEAD | head -1) == $'ref: refs/heads/main\tHEAD' ]] || exit 1
git log --oneline --decorate -8 origin/main
[[ $(git rev-parse HEAD) == $(git rev-parse origin/main) ]] || { echo "Base obsolète ou divergente. Examiner git log --left-right HEAD...origin/main." >&2; exit 1; }
git switch --no-track -c "$branch" origin/main
