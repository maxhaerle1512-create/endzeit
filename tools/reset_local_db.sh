#!/bin/sh
# Setzt die lokale Test-Datenbank zurück und spielt Shim + alle Migrationen ein.
set -e
P="psql -h ${PGHOST:-/tmp} -p ${PGPORT:-54329} -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists ${PGDB:-endzeit}" -c "create database ${PGDB:-endzeit}"
cd "$(dirname "$0")/.."
$P -d ${PGDB:-endzeit} -f tools/supabase_shim.sql 2>/dev/null
for f in supabase/migrations/*.sql; do $P -d ${PGDB:-endzeit} -f "$f"; done
echo "Datenbank bereit."
