#!/bin/sh
set -eu

OUT=${1:-./backups}
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$OUT"

echo "Writing PostgreSQL custom-format dump"
docker compose exec -T postgres pg_dump -U alsakr -d alsakr -Fc > "$OUT/alsakr-$STAMP.dump"

echo "Writing media archive"
docker compose exec -T api tar -C /data/media -czf - . > "$OUT/alsakr-media-$STAMP.tar.gz"

echo "Backup written to $OUT"
echo "alsakr-$STAMP.dump"
echo "alsakr-media-$STAMP.tar.gz"
