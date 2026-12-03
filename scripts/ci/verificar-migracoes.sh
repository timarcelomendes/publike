#!/usr/bin/env bash
# Confere as migrações num banco novo, como no Supabase: o que o Supabase traz pronto
# (banco-supabase.sql), o esquema auth criado pelo próprio Auth do Supabase ("auth migrate") e
# depois todas as migrações de supabase/migrations, em ordem. Para no primeiro erro.
# No fim, chama as funções que o site usa a cada visita, para pegar erro que só aparece rodando.
#
# Precisa: psql (PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE) e o binário do Auth em $AUTH_BIN.
set -euo pipefail
cd "$(dirname "$0")/../.."
# só os avisos que importam (os "não existe, pulando" das migrações ficam de fora)
export PGOPTIONS="-c client_min_messages=warning"

psql -X -q -v ON_ERROR_STOP=1 -f scripts/ci/banco-supabase.sql

# o esquema auth (users, identities, sessions...) do jeito que o Supabase cria
# (search_path=auth: as migrações do Auth criam os tipos e as tabelas sem dizer o esquema)
DATABASE_URL="postgres://${PGUSER}:${PGPASSWORD:-}@${PGHOST}:${PGPORT}/${PGDATABASE}?sslmode=disable&search_path=auth" \
  GOTRUE_DB_DRIVER=postgres GOTRUE_DB_NAMESPACE=auth API_EXTERNAL_URL=http://localhost:9999 \
  GOTRUE_DB_MIGRATIONS_PATH="$(dirname "$AUTH_BIN")/migrations" \
  GOTRUE_SITE_URL=http://localhost:3000 GOTRUE_JWT_SECRET=segredo-so-para-conferir-as-migracoes-123456 \
  "$AUTH_BIN" migrate
psql -X -q -v ON_ERROR_STOP=1 -c "grant execute on all functions in schema auth to anon, authenticated, service_role;"

for arquivo in supabase/migrations/*.sql; do
  echo "→ $(basename "$arquivo")"
  psql -X -q -v ON_ERROR_STOP=1 -f "$arquivo" > /dev/null
done

# as funções da busca, como o site chama (sem conta e com texto)
psql -X -q -v ON_ERROR_STOP=1 > /dev/null <<'SQL'
set role anon;
select count(*) from public.buscar_anuncios(-16.6806, -49.2563, 25, null, null, null, 'mecânico', 'perto', 60);
select count(*) from public.buscar_anuncios(-16.6806, -49.2563, 25, 'vaga', null, null, null, 'recentes', 60);
select count(*) from public.curtidas_das_vagas(array[]::uuid[]);
reset role;
SQL
# as funções do servidor nunca STABLE nem IMMUTABLE: a conferência da chave (privado.exigir_servidor) grava, e o
# PostgREST roda essas numa transação só de leitura, até no POST (migração 20270510120000)
ruins=$(psql -X -At -v ON_ERROR_STOP=1 -c "select string_agg(p.proname, ', ' order by p.proname) from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.provolatile in ('s', 'i') and p.prosrc ilike '%exigir_servidor%'")
if [ -n "$ruins" ]; then
  echo "::error title=Função do servidor STABLE::$ruins chama privado.exigir_servidor (que grava) e está STABLE ou IMMUTABLE: pelo PostgREST, ela sempre dá erro. Tire o stable."
  exit 1
fi
# função nova nasce fechada para o visitante (migração 20271125120000): as do servidor (privado.exigir_servidor) o site
# no ar chama com a chave pública, então precisam do grant para anon na própria migração
fechadas=$(psql -X -At -v ON_ERROR_STOP=1 -c "select string_agg(p.proname, ', ' order by p.proname) from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosrc ilike '%exigir_servidor%' and not has_function_privilege('anon', p.oid, 'EXECUTE')")
if [ -n "$fechadas" ]; then
  echo "::error title=Função do servidor fechada::$fechadas chama privado.exigir_servidor, mas o anon não pode chamar: o site no ar chama com a chave pública. Ponha na migração: grant execute on function ... to anon."
  exit 1
fi
# as outras que o visitante chama, só as da lista: drop function + create perde o grant (obter_anuncio já foi recriada
# 12 vezes), e função nova nasce fechada
tmp="${RUNNER_TEMP:-/tmp}"
psql -X -At -v ON_ERROR_STOP=1 -c "select p.proname || '(' || oidvectortypes(p.proargtypes) || ')' from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosrc not ilike '%exigir_servidor%' and has_function_privilege('anon', p.oid, 'EXECUTE')
   and p.prorettype <> 'trigger'::regtype
   and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')" \
  | LC_ALL=C sort > "$tmp/visitante-banco.txt"
{ grep -v -e '^#' -e '^$' scripts/ci/funcoes-do-visitante.txt || true; } | LC_ALL=C sort > "$tmp/visitante-lista.txt"
juntar() { awk 'BEGIN { ORS = "" } { print (NR > 1 ? "; " : "") $0 }'; }
perdeu=$(LC_ALL=C comm -23 "$tmp/visitante-lista.txt" "$tmp/visitante-banco.txt" | juntar)
abriu=$(LC_ALL=C comm -13 "$tmp/visitante-lista.txt" "$tmp/visitante-banco.txt" | juntar)
if [ -n "$perdeu" ]; then
  echo "::error title=Função do visitante fechada::$perdeu: quem não entrou chamava e agora não pode (drop function + create perde o grant). Ponha na migração: grant execute on function public.<nome>(<tipos>) to anon. Se fechou de propósito, tire de scripts/ci/funcoes-do-visitante.txt."
fi
if [ -n "$abriu" ]; then
  echo "::error title=Função aberta ao visitante::$abriu: quem não entrou pode chamar e ela não está em scripts/ci/funcoes-do-visitante.txt. Se é de propósito, ponha na lista; se não, revoke execute on function ... from anon."
fi
[ -z "$perdeu$abriu" ] || exit 1
# cada migração se registra (select privado.migracao_aplicada('<nome>'); no fim): é assim que /api/banco sabe qual
# não rodou em produção (migração 20270629110000)
sem_registro=$(ls supabase/migrations/*.sql | xargs -n1 basename | sed 's/\.sql$//' | sort \
  | comm -23 - <(psql -X -At -v ON_ERROR_STOP=1 -c "select nome from privado.migracoes_aplicadas order by nome" | sort))
if [ -n "$sem_registro" ]; then
  for m in $sem_registro; do
    echo "::error file=supabase/migrations/$m.sql,title=Migração sem registro::Termine a migração com: select privado.migracao_aplicada('$m');"
  done
  exit 1
fi
# a impressão esperada do banco (o que /api/banco compara com produção) em dia com as migrações
psql -X -At -v ON_ERROR_STOP=1 -c "select privado.impressao_do_banco()::text" \
  | node scripts/banco/gravar-impressao.mjs > "${RUNNER_TEMP:-/tmp}/banco-esperado.json"
if ! diff -u src/lib/gerado/banco-esperado.json "${RUNNER_TEMP:-/tmp}/banco-esperado.json" > "${RUNNER_TEMP:-/tmp}/banco-esperado.diff"; then
  head -40 "${RUNNER_TEMP:-/tmp}/banco-esperado.diff"
  echo "::error file=src/lib/gerado/banco-esperado.json,title=Impressão do banco desatualizada::Rode bash scripts/banco/impressao.sh num banco novo com todas as migrações e faça o commit do arquivo."
  exit 1
fi
echo "migrações conferidas: $(ls supabase/migrations/*.sql | wc -l)"
