#!/bin/sh
set -eu

project_key="${POSTHOG_PROJECT_KEY:-}"
posthog_host="${POSTHOG_HOST:-https://us.i.posthog.com}"
runtime_config="${1:-/usr/share/nginx/html/runtime-config.js}"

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
