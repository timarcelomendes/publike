-- Função nova nasce fechada para visitante (02/12/2026; Marcelo, na lista de segurança: "Todos, exceto 1"). O Security
-- Advisor do Supabase mostrava 457 funções privilegiadas que o visitante (anon) pode chamar. Conferidas uma a uma,
-- chamadas como visitante num banco de teste:
--   * 333 são as do servidor do site (privado.exigir_servidor): o site no ar não guarda a chave secreta do Supabase;
--     chama com a chave pública e a chave do servidor, que o banco confere. Precisam continuar abertas;
--   * 115 são as das páginas abertas e dos links (a busca, a vaga, o perfil, o avaliar pelo link, os contadores);
--   * 4 são da equipe e conferiam por dentro: fecham para visitante.
-- Pode rodar de novo.
--
-- 1. as 4 funções da equipe, sem visitante (a equipe no site e o admin continuam)
-- 2. função nova no esquema public nasce sem visitante (anon) e sem PUBLIC; quem precisa ganha o grant na própria
--    migração. No privado nada muda: as políticas e os gatilhos chamam as de lá com o papel de quem está no site.
--    O CI confere as do servidor e a lista das do visitante (scripts/ci/verificar-migracoes.sh)
-- 3. as 2 funções sem search_path fixo (o Security Advisor)

-- 1. -------------------------------------------------------------------------------------------------------------------
revoke execute on function public.admin_alertas_do_sistema() from public, anon;
revoke execute on function public.admin_convite_do_pacote() from public, anon;
revoke execute on function public.admin_salvar_convite_do_pacote(boolean, integer) from public, anon;
revoke execute on function public.admin_uso_da_ia(integer) from public, anon;

-- 2. -------------------------------------------------------------------------------------------------------------------
-- o PUBLIC vem do padrão do Postgres (vale para todo esquema); o anon vem do padrão do Supabase no esquema public
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
-- o privado não aparece na API; lá o PUBLIC fazia as políticas (doc_pode_ver, na_conversa_dupla...), os gatilhos
-- (exigir_conta_ativa...) e a busca (pontos_do_anuncio) funcionarem com o papel de quem está no site: fica igual
alter default privileges for role postgres in schema privado grant execute on functions to anon, authenticated, service_role;

-- 3. -------------------------------------------------------------------------------------------------------------------
alter function privado.lado_da_grade() set search_path = '';
alter function privado.recusar_sem_cpf() set search_path = '';

select privado.migracao_aplicada('20271125120000_funcoes_fechadas');
