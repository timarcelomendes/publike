-- O lugar da vaga perguntado na conversa também para a vaga mais antiga (30/11/2026; Marcelo, sobre a vaga do convite
-- que pedia "Escolha o tipo de contratação… Escreva o bairro. Toque em Conferir e publicar": "o usuário digita na
-- conversa ou no site, deveria na conversa"). Pode rodar de novo.
--
-- A vaga preparada pela equipe (o convite com a vaga pronta) pode ter dias quando a empresa toca em "Publicar a vaga".
-- O tipo de contratação já era perguntado na conversa para a vaga de até 30 dias; o lugar só achava a vaga das
-- últimas 24 horas. Agora o lugar também acha a de até 30 dias, a que ainda está sem o bairro ou a cidade primeiro.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_whatsapp_lugar_das_vagas(text, text, text, text, text, boolean)'::regprocedure);
  if strpos(f, 'interval ''30 days''') = 0 then
    antes := f;
    f := replace(f,
      '   where x.conversa = p_conversa and x.publicada_em is null and x.criado_em > now() - interval ''24 hours''' || chr(10)
      || '   order by x.criado_em desc, x.ordem',
      '   where x.conversa = p_conversa and x.publicada_em is null and x.criado_em > now() - interval ''30 days''' || chr(10)
      || '   order by (coalesce(btrim(x.rascunho ->> ''bairro''), '''') = '''' or coalesce(btrim(x.rascunho ->> ''cidade''), '''') = '''') desc,'
      || chr(10) || '            x.criado_em desc, x.ordem');
    if f = antes then
      raise exception 'servidor_whatsapp_lugar_das_vagas mudou: não achei a escolha do anúncio';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271107120000_lugar_na_conversa');
