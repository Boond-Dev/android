#!/usr/bin/env bash
# Apply the Boond overlay onto a fresh upstream raindropio/android checkout.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [ ! -d overrides ]; then
  echo "overrides/ not found" >&2
  exit 1
fi

# overrides/ can only add files: DELETEd paths are listed in overrides/DELETE.txt
for entry in overrides/*; do
  [ "$(basename "$entry")" = "DELETE.txt" ] && continue
  cp -R "$entry" .
done

if [ -f overrides/DELETE.txt ]; then
  while IFS= read -r line; do
    line="$(printf '%s' "$line" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
    case "$line" in ''|'#'*) continue ;; esac
    if [ -e "$line" ]; then
      rm -rf "$line"
      echo "removed $line"
    fi
  done < overrides/DELETE.txt
fi

echo "Applied Boond Android overrides to $ROOT"
