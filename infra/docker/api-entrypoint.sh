#!/bin/sh
set -eu
mkdir -p /data/media/public
if [ "$(id -u)" = "0" ]; then
  chown -R alsakr:alsakr /data/media
  exec runuser -u alsakr -- "$@"
fi
exec "$@"
