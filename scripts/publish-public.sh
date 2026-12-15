#!/usr/bin/env bash
# Legger en ferdig build fra det private repoet ut i det offentlige ai2025no/dagplan-releases
# (Dagplan.apk + version.json som appen leser). Bruk: scripts/publish-public.sh 10
set -euo pipefail
N="$1"; SRC=ai2025no/elegant-todo-app; DST=/home/claude/dagplan-releases
REL=$(gh api repos/$SRC/releases/tags/build-$N)
asset() { echo "$REL" | jq -r '.assets[] | select(.name=="'"$1"'") | .id'; }
gh api -H "Accept: application/octet-stream" repos/$SRC/releases/assets/$(asset "Dagplan-$N.apk") > "$DST/Dagplan.apk"
INFO='{}'
BI=$(asset build-info.json)
if [ -n "$BI" ]; then INFO=$(gh api -H "Accept: application/octet-stream" repos/$SRC/releases/assets/$BI); fi
echo "$REL" | jq --argjson n "$N" --argjson info "$INFO" '{build:$n, date:(.published_at[0:10]),
  apk:("https://github.com/ai2025no/dagplan-releases/raw/main/Dagplan.apk?v=" + ($n|tostring)),
  runtime:($info.runtime // null), ota:(($info.otaPublished // false) == true),
  notes:[.body | split("\n---")[0] | split("\n")[] | select(test("^\\s*[-*]\\s+")) | sub("^\\s*[-*]\\s+";"")][0:12]}' > "$DST/version.json"
cat "$DST/version.json"
# Nettsidene (PC-versjon og booking-side) bygges på nytt fra samme kode
ESBUILD="${ESBUILD:-/opt/npm-tools/node_modules/.bin/esbuild}" "$(dirname "$0")/build-web.sh" "$DST" || echo "(nettsider ikke bygget)"
cd "$DST"
git add -A
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "Dagplan build $N"
git -c push.negotiate=true push -q origin main
echo "✓ build $N publisert"
