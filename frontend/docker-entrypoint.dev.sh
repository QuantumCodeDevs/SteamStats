#!/bin/sh
set -eu

frontend_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
runtime_config="$frontend_dir/public/runtime-config.js"
backup_config="$(mktemp)"
cp "$runtime_config" "$backup_config"

restore_runtime_config() {
  cp "$backup_config" "$runtime_config"
  rm -f "$backup_config"
}

stop_child() {
  kill -TERM "$child" 2>/dev/null || true
  wait "$child" || true
  exit 0
}

trap restore_runtime_config EXIT

project_key="${POSTHOG_PROJECT_KEY:-}"
posthog_host="${POSTHOG_HOST:-https://us.i.posthog.com}"

case "$project_key" in
  *[!a-zA-Z0-9_-]*)
    echo "POSTHOG_PROJECT_KEY contains unsupported characters" >&2
    exit 1
    ;;
esac

case "$posthog_host" in
  https://*) ;;
  *)
    echo "POSTHOG_HOST must use HTTPS" >&2
    exit 1
    ;;
esac

case "$posthog_host" in
  *[!a-zA-Z0-9._:/-]*)
    echo "POSTHOG_HOST contains unsupported characters" >&2
    exit 1
    ;;
esac

printf 'window.__STEAMSTATS_CONFIG__ = { posthogProjectKey: "%s", posthogHost: "%s" };\n' \
  "$project_key" "$posthog_host" > "$runtime_config"

"$@" &
child=$!
trap stop_child INT TERM
wait "$child"
