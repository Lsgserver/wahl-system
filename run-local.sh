#!/usr/bin/env bash
# Startet die Wahl-Website lokal.
# usage: ./run-local.sh   (optional: PORT=8080 ./run-local.sh)
# Beim ersten Start wird ein Standard-Admin angelegt (Default: admin / wahl-admin),
# konfigurierbar über ADMIN_USERNAME und ADMIN_PASSWORD.
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-3000}"

if [ ! -d node_modules ]; then
  echo ">> Installiere Abhängigkeiten (npm install) ..."
  npm install --no-audit --no-fund
fi

echo ">> Baue Projekt (tsc + esbuild) ..."
npm run build

echo ">> Starte Server auf http://localhost:${PORT} ..."
echo ">> Erster Start: Standard-Admin = ${ADMIN_USERNAME:-admin} / ${ADMIN_PASSWORD:-wahl-admin}"
echo ">> Beenden mit Strg+C"
PORT="$PORT" DATA_DIR="${DATA_DIR:-./data}" SESSION_SECRET="${SESSION_SECRET:-dev-secret}" npm start
