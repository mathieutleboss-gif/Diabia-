#!/usr/bin/env bash
set -euo pipefail
rules=$(mktemp -d)
report=$(mktemp)
trap 'rm -rf -- "$rules"; rm -f -- "$report"' EXIT
git -C "$rules" init -q
git -C "$rules" fetch -q --depth=1 https://github.com/semgrep/semgrep-rules a5ad1714f00c9f7fde980cab0ea1d6dc6d414fd2
git -C "$rules" checkout -q --detach FETCH_HEAD
configs=()
for language in javascript typescript python bash yaml generic html json; do
  configs+=(--config "$rules/$language")
done
semgrep scan --metrics=off "${configs[@]}" --json-output="$report" --jobs 2 --quiet .
if [[ -n "${DIABIA_SEMGREP_REPORT:-}" ]]; then cp "$report" "$DIABIA_SEMGREP_REPORT"; fi
python scripts/review-semgrep.py "$report" docs/securite/semgrep-b57b5c7.json
