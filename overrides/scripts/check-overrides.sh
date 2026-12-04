#!/usr/bin/env bash
# Fails when overrides/ and the working tree disagree.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

problems=0

while IFS= read -r -d '' file; do
  rel="${file#overrides/}"
  [ "$rel" = "DELETE.txt" ] && continue
  if ! grep -qxF "$rel" overrides/DELETE.txt 2>/dev/null; then
    if [ ! -e "$rel" ]; then
      echo "  missing in tree: $rel"; problems=$((problems+1))
    elif ! cmp -s "$file" "$rel"; then
      echo "  differs: $rel"; problems=$((problems+1))
    fi
  fi
done < <(find overrides -type f -print0)

if [ -f overrides/DELETE.txt ]; then
  while IFS= read -r line; do
    line="$(printf '%s' "$line" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
    case "$line" in ''|'#'*) continue ;; esac
    if [ -e "$line" ]; then
      echo "  should be deleted but exists: $line"; problems=$((problems+1))
    fi
  done < overrides/DELETE.txt
fi

if [ "$problems" -gt 0 ]; then
  echo "overrides/ is out of sync ($problems problem(s))" >&2
  exit 1
fi
echo "overrides/ matches the working tree"
