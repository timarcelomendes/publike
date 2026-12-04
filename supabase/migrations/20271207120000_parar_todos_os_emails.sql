-- O "parar de receber" claro em todo e-mail (04/12/2026; Marcelo: "eu preciso enviar no e-mail uma opção clara, se o
-- usuário deseja deixar de receber o e-mail, pois acho que estamos enviando muito e-mail e poluindo a caixa das
-- pessoas"). Pode rodar de novo.
--
-- 1. Todo e-mail que não é aviso da conta nem da moderação leva a chave do "parar de receber". Até aqui só os avisos
--    com grupo levavam: as boas-vindas, os convites e o resumo dos candidatos saíam só com "desmarque no seu perfil".
--    Sem grupo, o link vale para todos os e-mails.
-- 2. "Parar de receber e-mails" (todos) desliga também o "Receber avisos por e-mail" do perfil: antes desligava só os
--    grupos, e os e-mails sem grupo continuavam chegando. Os avisos da conta e da moderação chegam sempre.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.enfileirar_email(uuid, text, jsonb)'::regprocedure);
  if strpos(f, 'coalesce(v_grupo, ''todos'')') = 0 then
    antes := f;
    f := replace(f,
      '  if v_grupo is not null then' || chr(10)
      || '    begin' || chr(10)
      || '      v_sair := jsonb_build_object(''sair'', privado.chave_de_aviso(p_usuario), ''grupo_aviso'', v_grupo);',
      '  -- todo e-mail que não é da conta nem da moderação: sem grupo, o de todos os e-mails (migração 20271207120000)' || chr(10)
      || '  if v_grupo is not null or (not de_conta and p_modelo not in (''em_analise'', ''removido'', ''liberado'', ''mensagem_equipe'')' || chr(10)
      || '                             and p_modelo !~ ''^(conta_|aviso_)'') then' || chr(10)
      || '    begin' || chr(10)
      || '      v_sair := jsonb_build_object(''sair'', privado.chave_de_aviso(p_usuario), ''grupo_aviso'', coalesce(v_grupo, ''todos''));');
    if f = antes then
      raise exception 'privado.enfileirar_email mudou: não achei a chave do parar de receber';
    end if;
    execute f;
  end if;

  f := pg_get_functiondef('public.sair_dos_avisos(uuid, text)'::regprocedure);
  if strpos(f, 'receber_emails = false') = 0 then
    antes := f;
    f := replace(f,
      '    on conflict do nothing;' || chr(10) || '    return ''todos'';',
      '    on conflict do nothing;' || chr(10)
      || '    -- e os e-mails sem grupo: todos, menos os avisos da conta e da moderação (migração 20271207120000)' || chr(10)
      || '    update public.contatos x set receber_emails = false where x.perfil_id = conta;' || chr(10)
      || '    return ''todos'';');
    if f = antes then
      raise exception 'public.sair_dos_avisos mudou: não achei o todos';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271207120000_parar_todos_os_emails');
