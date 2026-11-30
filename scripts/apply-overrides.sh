#!/usr/bin/env bash
# Apply the Boond overlay onto a fresh upstream raindropio/android checkout.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [ ! -d overrides ]; then
  echo "overrides/ not found" >&2
  exit 1
fi
cp -R overrides/. .
echo "Applied Boond Android overrides to $ROOT"
