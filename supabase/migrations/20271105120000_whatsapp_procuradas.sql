-- "Procuraram e não acharam vaga" também pelo WhatsApp (30/11/2026; Marcelo, sobre o aviso que só saía no sino e no
-- e-mail: "Acho que vale"). O aviso 'procura_na_regiao' (migração 20270906120000) entra no gatilho do WhatsApp e sai
-- pelo modelo publike_procuraram_sem_vaga (marketing, cerca de US$ 0,06 cada), só para a conta que aceitou o WhatsApp
-- do Publike, como os outros avisos. A conta desliga em Preferências. Pode rodar de novo.

do $$
declare
  t text;
  d text;
  f text;
  antes text;
begin
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_whatsapp';
  if strpos(t, '''procura_na_regiao''') = 0 then
    if strpos(t, '''quem_contratou''::text]') = 0 then
      raise exception 'notificacoes_para_whatsapp mudou: %', t;
    end if;
    t := replace(t, '''quem_contratou''::text]', '''quem_contratou''::text, ''procura_na_regiao''::text]');
    drop trigger notificacoes_para_whatsapp on public.notificacoes;
    execute t;
  end if;

  -- as Preferências: dá para desligar o aviso no WhatsApp
  select pg_get_constraintdef(c.oid) into d from pg_constraint c
   where c.conrelid = 'privado.whatsapp_permissoes'::regclass and c.conname = 'whatsapp_permissoes_tipos_desligados_check';
  if d is not null and strpos(d, '''procura_na_regiao''') = 0 then
    if strpos(d, '''quem_contratou''::text]') = 0 then
      raise exception 'whatsapp_permissoes_tipos_desligados_check mudou: %', d;
    end if;
    d := replace(d, '''quem_contratou''::text]', '''quem_contratou''::text, ''procura_na_regiao''::text]');
    alter table privado.whatsapp_permissoes drop constraint whatsapp_permissoes_tipos_desligados_check;
    execute 'alter table privado.whatsapp_permissoes add constraint whatsapp_permissoes_tipos_desligados_check ' || d;
  end if;

  f := pg_get_functiondef('public.mudar_whatsapp_avisos(text[])'::regprocedure);
  if strpos(f, '''procura_na_regiao''') = 0 then
    antes := f;
    f := replace(f, '''convite'', ''quem_contratou'']::text[]', '''convite'', ''quem_contratou'', ''procura_na_regiao'']::text[]');
    if f = antes then
      raise exception 'public.mudar_whatsapp_avisos mudou: não achei a lista dos avisos';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271105120000_whatsapp_procuradas');
