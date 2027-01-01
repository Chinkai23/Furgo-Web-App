#!/bin/sh
# Creates and destroys a fresh Unix-socket-only PostgreSQL cluster. No hosted SQL.
set -eu
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGPASSFILE
availability_socket=$(mktemp -d /private/tmp/furgo-availability-pg.XXXXXX)
availability_running=false
cleanup() {
  if "$availability_running"; then pg_ctl -D "$availability_socket/data" -m fast stop >/dev/null; fi
  printf 'Local database test logs: %s\n' "$availability_socket"
}
trap cleanup EXIT
initdb --auth=trust --no-locale -D "$availability_socket/data" > "$availability_socket/init.log"
pg_ctl -D "$availability_socket/data" -l "$availability_socket/server.log" -o "-k $availability_socket -p 55492 -c listen_addresses=''" start >/dev/null
availability_running=true
createdb -h "$availability_socket" -p 55492 availability
if ! psql -X -v ON_ERROR_STOP=1 -h "$availability_socket" -p 55492 -d availability -f supabase/tests/service-availability/local.sql > "$availability_socket/tests.log" 2>&1; then
  tail -40 "$availability_socket/tests.log"
  exit 1
fi
rg 'PASS:|TESTS PASSED' "$availability_socket/tests.log"
