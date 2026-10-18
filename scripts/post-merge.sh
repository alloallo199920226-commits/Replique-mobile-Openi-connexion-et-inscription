#!/bin/bash
set -e
pnpm install --frozen-lockfile
UV_PROJECT_ENVIRONMENT=.pythonlibs uv sync --frozen --no-dev
# Python SQL migrations own this project's schema. Never push the empty
# template Drizzle schema over the account and financial tables.
(cd artifacts/api-server && python3 -m backend.migrate_dev)
