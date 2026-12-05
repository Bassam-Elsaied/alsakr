#!/bin/sh
set -eu
cd /app/apps/api
mkdir -p /data/media/public
if [ ! -f /data/media/.content-seeded ]; then
  node /app/apps/api/node_modules/tsx/dist/cli.mjs prisma/seed.ts
  touch /data/media/.content-seeded
fi
node /app/apps/api/node_modules/tsx/dist/cli.mjs src/scripts/bootstrap-admin.ts
