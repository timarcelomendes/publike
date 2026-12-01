-- Os avisos críticos do WhatsApp não somem calados (01/12/2026). Pode rodar de novo.
--
-- De 16 a 23/11, com o número em modo de teste, 50 avisos de entrevista, lembrete de entrevista, match e convite foram
-- descartados sem ninguém saber, e os candidatos da JS3 não souberam da entrevista (Marcelo: "isso queima a plataforma
-- grandão"). Agora, o aviso crítico que não sai pelo WhatsApp por um motivo que não é da regra (descartado pelo modo de
-- teste ou pelo limite, falhou na Meta, ou parado na fila há 3 horas) vira um e-mail para a equipe, uma vez, com a
-- lista (public.servidor_alertar_avisos_criticos, pelo robô das filas).

alter table privado.fila_whatsapp add column if not exists alerta_em timestamptz;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('aviso_whatsapp_critico', 'equipe', 63, 'Aviso importante que não saiu pelo WhatsApp',
     'Para a equipe, quando um aviso de entrevista, lembrete de entrevista, match ou convite para a vaga não sai pelo '
       || 'WhatsApp do Publike (modo de teste, limite, falha na Meta ou parado na fila há 3 horas). Um e-mail com a '
       || 'lista, no máximo a cada 30 minutos.',
     array['quantos', 'lista'],
     'WhatsApp: {{quantos}} aos candidatos',
     E'Estes avisos não saíram pelo WhatsApp do Publike:\n\n{{lista}}\n\nO candidato recebeu pelo sino do site e, se '
       || E'tem e-mail, por e-mail. Para avisar pelo WhatsApp, chame a pessoa direto ou peça para a empresa refazer.\n\n'
       || 'Os detalhes ficam em Admin › WhatsApp › Erros.',
     null::text)
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do update
  set nome = excluded.nome, descricao = excluded.descricao, variaveis = excluded.variaveis,
      assunto = case when modelos_email.assunto = modelos_email.assunto_padrao then excluded.assunto
                     else modelos_email.assunto end,
      corpo = case when modelos_email.corpo = modelos_email.corpo_padrao then excluded.corpo
                   else modelos_email.corpo end,
      assunto_padrao = excluded.assunto_padrao, corpo_padrao = excluded.corpo_padrao;

create or replace function public.servidor_alertar_avisos_criticos(p_chave text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_lista text;
  n integer;
begin
  perform privado.exigir_servidor(p_chave);
  select array_agg(f.id order by f.criado_em) into v_ids
    from privado.fila_whatsapp f
   where f.tipo in ('entrevista', 'entrevista_lembrete', 'match', 'convite')
     and f.criado_em > now() - interval '2 days'
     and f.alerta_em is null
     and (f.situacao = 'falhou'
          or (f.situacao = 'descartada'
              and coalesce(f.motivo, '') not in ('entrevista cancelada', 'o lembrete é só para o candidato',
                                                 'já viu no Publike'))
          or (f.situacao = 'pendente' and f.criado_em < now() - interval '3 hours'));
  n := coalesce(cardinality(v_ids), 0);
  if n = 0 then
    return 0;
  end if;
  update privado.fila_whatsapp f set alerta_em = now() where f.id = any (v_ids);
  select left(string_agg(
           case f.tipo when 'entrevista' then 'Entrevista' when 'entrevista_lembrete' then 'Lembrete de entrevista'
                       when 'match' then 'Match' else 'Convite para a vaga' end
           || ': ' || coalesce(split_part(btrim(pp.nome), ' ', 1), 'candidato') || ' (final ' || right(f.numero, 4) || ')'
           || coalesce(', vaga ' || a.titulo, '') || coalesce(', de ' || pa.nome, '')
           || ', ' || to_char(f.criado_em at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')
           || '. ' || case f.situacao when 'pendente' then 'parado na fila' else coalesce(f.motivo, f.situacao) end,
           E'\n' order by f.criado_em), 3800)
    into v_lista
    from privado.fila_whatsapp f
    left join public.perfis pp on pp.id = f.conta_id
    left join public.anuncios a on a.id = f.anuncio_id
    left join public.perfis pa on pa.id = f.ator_id
   where f.id = any (v_ids);
  perform privado.avisar_equipe('aviso_whatsapp_critico', jsonb_build_object(
    'quantos', case when n = 1 then '1 aviso importante não chegou' else n || ' avisos importantes não chegaram' end,
    'lista', coalesce(v_lista, ''),
    'caminho', '/admin/whatsapp?aba=erros'));
  return n;
end
$$;

revoke execute on function public.servidor_alertar_avisos_criticos(text) from public;
grant execute on function public.servidor_alertar_avisos_criticos(text) to anon, authenticated, service_role;

-- os de antes já foram vistos (a conferência de 01/12): não entram no primeiro e-mail
update privado.fila_whatsapp f set alerta_em = now()
 where f.alerta_em is null and f.criado_em < now() - interval '1 hour'
   and f.tipo in ('entrevista', 'entrevista_lembrete', 'match', 'convite');

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271113120000_avisos_criticos_sem_silencio');
