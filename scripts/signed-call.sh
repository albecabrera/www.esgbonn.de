#!/usr/bin/env bash
# Send an HMAC-signed control call to esg-failover.php.
# Usage: ESG_FAILOVER_SECRET=... signed-call.sh <endpoint-url> <activate|deactivate|status> [reason]
# The secret is read from the environment only (never from argv, never printed).
set -euo pipefail
URL="${1:?endpoint url}"; ACTION="${2:?action}"; REASON="${3:-watchdog}"
: "${ESG_FAILOVER_SECRET:?ESG_FAILOVER_SECRET not set}"
PATH_ONLY="/${URL#*://*/}"; PATH_ONLY="${PATH_ONLY%%\?*}"
TS="$(date +%s)"
NONCE="$(openssl rand -hex 16)"
BODY="action=${ACTION}&reason=$(printf '%s' "$REASON" | tr -c 'A-Za-z0-9_.:-' '_')"
SIG="$(printf '%s\n%s\nPOST\n%s\n%s' "$TS" "$NONCE" "$PATH_ONLY" "$BODY" \
  | openssl dgst -sha256 -hmac "$ESG_FAILOVER_SECRET" -r | cut -d' ' -f1)"
RESP="$(curl -sS -m 20 -w '\nHTTP %{http_code}' -X POST "$URL" \
  -H "X-ESG-Ts: $TS" -H "X-ESG-Nonce: $NONCE" -H "X-ESG-Sig: $SIG" \
  --data "$BODY")"
printf '%s\n' "$RESP"
case "$RESP" in *"HTTP 200") ;; *) echo "Control call failed" >&2; exit 1 ;; esac
