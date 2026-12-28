#!/usr/bin/env bash
# Runs the real backup-prune.sh on empty files in a temp directory.
set -euo pipefail

SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../vps" && pwd)/backup-prune.sh"
T="$(mktemp -d)"
trap 'rm -rf -- "$T"' EXIT

# make <days old> <file name>
make() { touch -t "$(date -u -d "-$1 days" +%Y%m%d%H%M 2>/dev/null || date -u -v "-$1d" +%Y%m%d%H%M)" "$T/$2"; }
expect() {
  TZ=UTC BACKUP_DIR="$T" bash "$SCRIPT"
  got="$(cd "$T" && find . -type f | sort | tr '\n' ' ')"
  [ "$got" = "$2" ] || { echo "FAIL: $1: got '$got', expected '$2'"; exit 1; }
  echo "ok: $1"
}
export TZ=UTC

expect "no backups" ""
make 200 postiz-a.dump
expect "a single old backup is kept" "./postiz-a.dump "
make 91 postiz-b.dump
make 120 other.dump
expect "the newest is kept even when old, other files are not touched" "./other.dump ./postiz-b.dump "
make 89 postiz-c.dump
make 1 postiz-d.dump
expect "only backups older than 90 days are deleted" "./other.dump ./postiz-c.dump ./postiz-d.dump "
