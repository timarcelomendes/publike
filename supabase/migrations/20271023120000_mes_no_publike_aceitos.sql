-- O mês no Publike (migração 20271019120000): "você aceitou N" conta só as vagas sem contato direto. Na vaga com contato
-- direto, o match é automático, e a conta que recebeu 62 candidatos lia "você aceitou 61" sem ter aceitado ninguém.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.mes_no_publike_destinatarios(date)'::regprocedure);
  if strpos(f, 'not a.contato_direto') = 0 then
    antes := f;
    f := replace(f, 'where a.autor_id = c.id and k.status = ''match''',
                 'where a.autor_id = c.id and k.status = ''match'' and not a.contato_direto');
    if f = antes then
      raise exception 'privado.mes_no_publike_destinatarios mudou: não achei a contagem dos aceitos';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271023120000_mes_no_publike_aceitos');
