#!/bin/sh
set -eu
. docker/database-env.sh
./node_modules/.bin/prisma migrate deploy
exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0 --port 3000
