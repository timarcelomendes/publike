-- "Notícias do dia" e "Desafio da semana" só no sino (claude/plano-engajamento.md, 16/12/2026; Marcelo: "sim").
-- Nos 7 dias até 16/12, o celular recebeu mais "Notícias do dia" (99) do que vaga nova (27), e o "Desafio da semana"
-- foi avisado 1.067 vezes para 10 pessoas jogarem. O celular fica para o que muda a vida da pessoa: vaga nova perto,
-- resposta da empresa e entrevista. As notícias já não iam por e-mail; o Desafio da semana deixa de ir. O sino continua
-- com os dois, e o resultado do Desafio (para quem jogou) continua no celular e no e-mail.
-- Rode depois de 20280117120000_corrigir_a_vaga_preparada.sql. Pode rodar de novo.

do $$
declare
  t text;
  antes text;
begin
  -- o celular: tira os dois tipos da lista do gatilho
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if t is null then
    raise exception 'sem o gatilho notificacoes_para_celular';
  end if;
  antes := t;
  t := replace(replace(t, ', ''noticias_do_dia''::text', ''), '''noticias_do_dia''::text, ', '');
  t := replace(replace(t, ', ''desafio_semana''::text', ''), '''desafio_semana''::text, ', '');
  if t <> antes then
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;

  -- o e-mail: o Desafio da semana entra na lista do que não vai (as notícias já estão nela)
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_por_email';
  if t is null then
    raise exception 'sem o gatilho notificacoes_por_email';
  end if;
  if strpos(t, '''desafio_semana''') = 0 then
    if strpos(t, 'new.tipo <> ALL (ARRAY[') = 0 then
      raise exception 'notificacoes_por_email mudou: %', t;
    end if;
    t := replace(t, 'new.tipo <> ALL (ARRAY[', 'new.tipo <> ALL (ARRAY[''desafio_semana''::text, ');
    drop trigger notificacoes_por_email on public.notificacoes;
    execute t;
  end if;
end
$$;

select privado.migracao_aplicada('20280118120000_noticias_e_desafio_so_no_sino');
