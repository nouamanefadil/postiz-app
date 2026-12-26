#!/usr/bin/env bash
# Runs the real deploy.sh against a fake `docker` and checks which images its
# cleanup removes. Needs no Docker and touches nothing outside a temp directory.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/../vps" && pwd)/deploy.sh"
REPO=ghcr.io/nouamanefadil/tayra-social
OFFICIAL=ghcr.io/gitroomhq/postiz-app
T="$(mktemp -d)"
export T   # read by the fake commands below
trap 'rm -rf -- "$T"' EXIT
mkdir -p "$T/bin" "$T/vps" "$T/postiz"
cp "$SRC" "$T/vps/"
printf '#!/bin/sh\necho /fake.dump\n' > "$T/vps/backup.sh"
printf '#!/bin/sh\n. "%s/health"\n' "$T" > "$T/vps/health-check.sh"

# images: "repo|tag|id|created". IDs are "sha256:<tag>".
cat > "$T/bin/docker" <<'FAKE'
#!/usr/bin/env bash
set -euo pipefail
img() { awk '$1 == "image:" {print $2}' "$T/postiz/docker-compose.image.yml"; }
row() { awk -F'|' -v r="$1" '$1":"$2 == r || $1"@"$3 == r || $3 == r' "$T/images" | grep .; }
case "$1 ${2:-}" in
  "compose "*) case "$*" in *"--format json"*) printf '{"services":{"postiz":{"image":"%s"}}}\n' "$(img)" ;; *" up "*) img > "$T/running" ;; esac ;;
  "inspect -f") case "$3" in *Config.Image*) cat "$T/running" ;; *) row "$(cat "$T/running")" | cut -d'|' -f3 ;; esac ;;
  "image inspect")
    fmt=""; ref="$3"; if [ "$3" = -f ]; then fmt="$4"; ref="$5"; fi
    r="$(row "$ref")"
    IFS='|' read -r repo tag id _ <<< "$r"
    case "$fmt" in
      *RepoDigests*) echo "$repo@$id" ;;
      *revision*) echo "${tag#sha-}" ;;
      *.Id*) echo "$id" ;;
    esac ;;
  "image ls") awk -F'|' -v r="$3" '$1 == r {print $4"|"$2}' "$T/images" ;;
  "image rm")
    [ ! -e "$T/rm-fails" ] || { echo "fake: refused" >&2; exit 1; }
    echo "${3##*/}" >> "$T/removed"
    awk -F'|' -v r="$3" '$1":"$2 != r' "$T/images" > "$T/images.new" && mv "$T/images.new" "$T/images" ;;
  "logs "*) ;;
  *) echo "fake docker: unexpected: $*" >&2; exit 99 ;;
esac
FAKE
chmod +x "$T/bin/docker" "$T"/vps/*.sh

tag() { printf 'sha-%040d' "$1"; }
setup() { # running image; images 1 (oldest) to 6 (newest), plus images that are not ours to remove
  rm -f "$T/removed" "$T/rm-fails"
  echo "exit 0" > "$T/health"
  local n
  for n in 3 1 6 2 5 4; do echo "$REPO|$(tag $n)|sha256:$(tag $n)|2026-01-0$n 10:00:00 +0000 UTC"; done > "$T/images"
  {
    echo "$REPO|latest|sha256:latest|2025-01-01 10:00:00 +0000 UTC"
    echo "$OFFICIAL|latest|sha256:official|2025-01-01 10:00:00 +0000 UTC"
    echo "tayra-app|latest|sha256:app|2025-01-01 10:00:00 +0000 UTC"
  } >> "$T/images"
  echo "$1" > "$T/running"
  printf 'services:\n  postiz:\n    image: %s\n' "$1" > "$T/postiz/docker-compose.image.yml"
}
check() { # name, expected exit code, expected removed image numbers, tag number to deploy
  local rc=0 want="" got="" n
  PATH="$T/bin:$PATH" POSTIZ_DIR="$T/postiz" LOG_DIR="$T/log" STATE_DIR="$T/state" LOCK_FILE="$T/lock" \
    "$T/vps/deploy.sh" "$(tag "$4")" > "$T/out" 2>&1 || rc=$?
  for n in $3; do want="$want tayra-social:$(tag "$n")"; done
  [ ! -e "$T/removed" ] || got=" $(sort "$T/removed" | paste -sd' ' -)"
  if [ "$rc" != "$2" ] || [ "$want" != "$got" ]; then
    echo "FAIL: $1 (exit $rc, wanted $2)"; echo " wanted:$want"; echo " got:   $got"; cat "$T/out"; exit 1
  fi
  echo "ok: $1"
}

setup "$REPO:$(tag 5)"
check "keeps the live image, the rollback target and one more" 0 "1 2 3" 6
check "nothing is removed when the same version is deployed again" 0 "1 2 3" 6 # still the first run's removals

setup "$REPO:$(tag 6)"
check "going back to an old version keeps it and its rollback target" 0 "2 3 4" 1

setup "$OFFICIAL:latest"
check "a rollback target from another repository is kept as well" 0 "1 2 3" 6

setup "$REPO:$(tag 5)"; touch "$T/rm-fails"
check "a failed removal does not fail the deploy" 0 "" 6
grep -q "cleanup could not remove" "$T/out"
if grep -q "ROLLING BACK" "$T/out"; then echo "FAIL: cleanup error caused a rollback"; exit 1; fi

setup "$REPO:$(tag 5)"; echo "exit 1" > "$T/health"
check "an unhealthy deploy removes nothing" 2 "" 6
