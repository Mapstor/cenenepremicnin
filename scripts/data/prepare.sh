#!/usr/bin/env bash
# Runs before `next build` (package.json). Makes sure the sales data matches data-version.json:
# - same export as the data in the repo: nothing to do (local builds, code-only deploys);
# - a newer GURS export: restore it from the Vercel build cache, or download it from GURS and
#   rebuild (build_etn, build_dots, build_addr), then check it with gate.py. If anything fails
#   the build fails and the site that is live now stays live.
set -euo pipefail
cd "$(dirname "$0")/../.."

want=$(node -p "require('./data-version.json').export")
have=$(node -p "require('./src/data/etn/meta.json').export_date")
echo "ETN data: repo has $have, data-version.json wants $want"
if [[ "$want" == "$have" ]]; then exit 0; fi

CACHE=.next/cache/etn-data
mkdir -p "$CACHE"
if [[ -f "$CACHE/$want.tar" ]]; then
  tar -xf "$CACHE/$want.tar"
  echo "restored export $want from the build cache"
  exit 0
fi

python3 --version
python3 -m venv /tmp/etn-venv
/tmp/etn-venv/bin/pip install --quiet --disable-pip-version-check pyproj shapely
PY=/tmp/etn-venv/bin/python

cp src/data/etn/meta.json /tmp/etn-meta-before.json
rm -rf /tmp/etn-raw
"$PY" scripts/etn/fetch_gurs.py /tmp/etn-raw
"$PY" scripts/etn/build_etn.py /tmp/etn-raw src/data/etn scripts/build-regions.ts
"$PY" scripts/etn/gate.py /tmp/etn-meta-before.json src/data/etn/meta.json
"$PY" scripts/etn/build_dots.py
"$PY" scripts/etn/build_addr.py

got=$(node -p "require('./src/data/etn/meta.json').export_date")
tar -cf "$CACHE/$got.tar" src/data/etn src/data/addr public/data/map
# Keep the cache small: only the newest two exports.
ls -1t "$CACHE"/*.tar | tail -n +3 | xargs -r rm -f
echo "built export $got"
