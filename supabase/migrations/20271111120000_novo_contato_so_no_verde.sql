-- O novo contato só com a nota verde do número do Publike na Meta (30/11/2026).
--
-- O novo contato (migração 20271110120000) volta a empresas que não responderam o convite. Se a nota do número sai do
-- verde (gente bloqueando ou denunciando), ele para sozinho, como o aviso de vaga nova (migração 20271006120000) e o
-- reenvio do convite (20271108120000), para proteger os avisos de candidatura e o atendimento; volta sozinho quando a
-- nota volta ao verde. Os convites novos não mudam.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.convites_whatsapp_elegiveis()'::regprocedure);
  if strpos(f, 'cfg.novo_contato and coalesce(v_verde, false)') = 0 then
    antes := f;
    f := replace(f, 'when cfg.novo_contato and b.status = ''enviada''',
                 'when cfg.novo_contato and coalesce(v_verde, false) and b.status = ''enviada''');
    if f = antes then
      raise exception 'privado.convites_whatsapp_elegiveis mudou: não achei o novo contato';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271111120000_novo_contato_so_no_verde');
