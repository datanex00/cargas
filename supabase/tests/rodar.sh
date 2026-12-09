#!/usr/bin/env bash
# Testa a migração num Postgres local (sem Supabase). Uso: supabase/tests/rodar.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
PSQL="${PSQL:-sudo -u postgres psql}"
$PSQL -q -c 'drop database if exists cargas_teste' -c 'create database cargas_teste'
$PSQL -q -v ON_ERROR_STOP=1 -d cargas_teste -f supabase/tests/stub_supabase.sql -f supabase/migrations/0001_inicial.sql
$PSQL -v ON_ERROR_STOP=1 -d cargas_teste -f supabase/tests/fluxos.sql 2>&1 | grep -E "ok|FALHA|PASSARAM|ERROR|totais|usuarios|piso_visitante" -A2
