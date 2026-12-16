#!/bin/sh
# Ser till att datamappen tillhör användaren "node" (Docker skapar den ofta som root),
# och startar sedan appen som "node" i stället för root.
set -e
mkdir -p /app/data
if [ "$(id -u)" = "0" ]; then
  chown -R node:node /app/data
  exec su-exec node "$@"
fi
exec "$@"
