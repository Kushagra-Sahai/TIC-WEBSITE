#!/bin/sh
set -eu
while true; do
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  target="/backups/$stamp"
  mkdir -p "$target"
  mongodump --host mongo --username "$MONGO_ROOT_USERNAME" --password "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --db "$MONGO_DATABASE" --archive="$target/mongodb.archive.gz" --gzip
  tar -czf "$target/uploads.tar.gz" -C /uploads .
  (cd /backups && sha256sum "$stamp"/* > "$stamp/SHA256SUMS")
  find /backups -mindepth 1 -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
  sleep 86400
done
