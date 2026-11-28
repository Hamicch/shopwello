#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [[ ! -f .env ]]; then
  echo "Create ./.env (see .env.example) then rerun." >&2
  exit 1
fi

exec docker compose up --build "$@"