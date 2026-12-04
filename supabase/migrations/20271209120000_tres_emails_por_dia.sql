-- No máximo 3 e-mails por dia para cada pessoa (04/12/2026; Marcelo: "Ok, pode ser 3"). Nos 7 dias até 04/12 saíram
-- 3.500 e-mails para 562 pessoas (6 em média, 13 no p90, e 49 a 78 para algumas empresas); o limite era 30 por dia.
-- Pode rodar de novo.
--
-- 1. privado.parametros_email.por_dia: 30 → 3 (Admin › E-mails continua mudando o número).
-- 2. O que a pessoa precisa saber na hora passa sempre e não fica para amanhã: o match, a entrevista, a mensagem, a
--    proposta, o currículo recebido, os documentos da admissão, o acesso à conta e os avisos da equipe do Publike.
--    Eles contam para o limite (depois deles, os outros e-mails do dia esperam), mas o limite não os segura. Os avisos
--    da conta e da moderação já passavam.

update privado.parametros_email set por_dia = 3, atualizado_em = now() where id and por_dia <> 3;

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.enfileirar_email(uuid, text, jsonb)'::regprocedure);
  if strpos(f, 'migração 20271209120000') = 0 then
    antes := f;
    f := replace(f,
      '  if not de_conta and p_modelo not in (''em_analise'', ''removido'', ''liberado'') and (',
      '  -- o que precisa chegar na hora passa sempre (migração 20271209120000)' || chr(10)
      || '  if not de_conta and p_modelo not in (''em_analise'', ''removido'', ''liberado'', ''match'', ''match_empresa'','
      || ' ''curriculo_recebido'',' || chr(10)
      || '        ''entrevista'', ''entrevista_lembrete'', ''entrevista_resposta'', ''mensagem'', ''mensagem_equipe'','
      || ' ''proposta'',' || chr(10)
      || '        ''proposta_resposta'', ''documentos_admissao'', ''confirmar_email'', ''conta_acesso'','
      || ' ''conta_acesso_link'')' || chr(10)
      || '     and p_modelo not like ''aviso\_%'' and (');
    if f = antes then
      raise exception 'privado.enfileirar_email mudou: não achei o limite por dia';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271209120000_tres_emails_por_dia');
