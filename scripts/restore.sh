#!/bin/sh
set -eu

DUMP=${1:-}
MEDIA=${2:-}
CONFIRM=${3:-}

if [ "$CONFIRM" != "--confirm" ] || [ -z "$DUMP" ] || [ -z "$MEDIA" ]; then
  echo "Refusing to restore a live database without confirmation."
  echo "Usage: scripts/restore.sh <dump> <media-archive> --confirm"
  exit 1
fi

if [ ! -f "$DUMP" ] || [ ! -f "$MEDIA" ]; then
  echo "Dump and media archive must both exist."
  exit 1
fi

echo "Restoring PostgreSQL from $DUMP"
docker compose exec -T postgres pg_restore -U alsakr -d alsakr --clean --if-exists < "$DUMP"

echo "Restoring media from $MEDIA"
docker compose exec -T api sh -c 'rm -rf /data/media/public /data/media/quarantine && mkdir -p /data/media'
docker compose exec -T api tar -C /data/media -xzf - < "$MEDIA"
echo "Restore finished. Restart api and web before serving traffic."
