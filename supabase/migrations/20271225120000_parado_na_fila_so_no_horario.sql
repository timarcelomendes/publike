-- "Parado na fila" conta só o horário em que o WhatsApp manda (08/12/2026, com o e-mail à equipe "WhatsApp: 1 aviso
-- importante não chegou aos candidatos" à 1h09: o match entrou na fila às 22h08 e esperava as 8h, como deve). Pode
-- rodar de novo.
--
-- A fila do WhatsApp só manda no horário do Admin › WhatsApp › Parâmetros (das 8h às 21h, se ninguém mudou; hora de
-- Goiânia), mas o e-mail dos avisos críticos (20271113120000) contava as 3 horas no relógio, com a noite junto: todo
-- aviso crítico que entrava de noite virava alarme falso de madrugada. O SMS da entrevista (20271115120000) tinha o
-- mesmo defeito com 1 hora: o da entrevista marcada de noite saía às 8h, junto com o WhatsApp. Agora os dois contam só
-- o tempo dentro do horário (privado.whatsapp_tempo_no_horario): o aviso das 22h08 só vira e-mail às 11h, se ainda não
-- saiu, e o SMS, às 9h. As funções são as daquelas migrações, com só esta mudança.

-- o tempo em que a fila podia mandar entre dois momentos: só o horário do Admin, na hora de Goiânia (como em
-- public.servidor_whatsapp_pegar, que manda das hora_inicio às hora_fim)
create or replace function privado.whatsapp_tempo_no_horario(p_de timestamptz, p_ate timestamptz)
returns interval
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(greatest(least(p_ate, d.dia + make_interval(hours => h.fim))
                               - greatest(p_de, d.dia + make_interval(hours => h.inicio)), interval '0')),
                  interval '0')
    from (select coalesce(max(c.hora_inicio), 8) as inicio, coalesce(max(c.hora_fim), 21) as fim
            from privado.config_whatsapp c where c.id) h
   cross join generate_series(date_trunc('day', p_de at time zone 'America/Sao_Paulo'),
                              date_trunc('day', p_ate at time zone 'America/Sao_Paulo'), interval '1 day') g(dia_local)
   cross join lateral (select g.dia_local at time zone 'America/Sao_Paulo' as dia) d
   where p_ate > p_de
$$;

revoke execute on function privado.whatsapp_tempo_no_horario(timestamptz, timestamptz) from public, anon, authenticated;

-- o e-mail à equipe: parado na fila há 3 horas do horário (antes, 3 horas no relógio)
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
          or (f.situacao = 'pendente' and f.criado_em < now() - interval '3 hours'
              and privado.whatsapp_tempo_no_horario(f.criado_em, now()) >= interval '3 hours'));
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

update public.modelos_email
   set descricao = 'Para a equipe, quando um aviso de entrevista, lembrete de entrevista, match ou convite para a vaga '
                   || 'não sai pelo WhatsApp do Publike (modo de teste, limite, falha na Meta ou parado na fila por 3 '
                   || 'horas do horário de envio). Um e-mail com a lista, no máximo a cada 30 minutos.'
 where chave = 'aviso_whatsapp_critico';

-- o SMS da entrevista: o WhatsApp parado na fila há 1 hora do horário (antes, 1 hora no relógio)
create or replace function public.servidor_sms_da_entrevista(p_chave text, p_limite integer default 10)
returns table (id bigint, numero text, empresa text, quando timestamptz, link text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
begin
  perform privado.exigir_servidor(p_chave);
  if hora < 8 or hora >= 21 then
    return;
  end if;
  return query
  with candidatos as (
    select distinct on (f.conta_id, f.anuncio_id) f.id, f.numero, f.conta_id, f.anuncio_id, f.notificacao_id
      from privado.fila_whatsapp f
     where f.tipo in ('entrevista', 'entrevista_lembrete')
       and f.criado_em > now() - interval '1 day'
       and f.sms_em is null
       and coalesce(f.numero, '') <> ''
       and (f.situacao = 'falhou'
            or (f.situacao = 'descartada'
                and coalesce(f.motivo, '') not in ('entrevista cancelada', 'o lembrete é só para o candidato',
                                                   'já viu no Publike'))
            or (f.situacao = 'pendente' and f.criado_em < now() - interval '1 hour'
                and privado.whatsapp_tempo_no_horario(f.criado_em, now()) >= interval '1 hour'))
       -- um SMS por entrevista
       and not exists (select 1 from privado.fila_whatsapp g
                        where g.conta_id = f.conta_id and g.anuncio_id = f.anuncio_id and g.sms_em is not null)
     order by f.conta_id, f.anuncio_id, f.criado_em desc
  ),
  com_entrevista as (
    select c.*, e.quando, a.autor_id,
           (select n.link from public.notificacoes n where n.id = c.notificacao_id) as link_aviso
      from candidatos c
      join public.anuncios a on a.id = c.anuncio_id
      left join lateral (select x.quando, x.situacao from public.entrevistas x
                          where x.anuncio_id = c.anuncio_id and x.perfil_id = c.conta_id
                          order by x.atualizado_em desc nulls last limit 1) e on true
     where coalesce(e.situacao, '') <> 'cancelada'
       and (e.quando is null or e.quando > now())
     limit greatest(1, least(coalesce(p_limite, 10), 50))
  ),
  marcadas as (
    update privado.fila_whatsapp f set sms_em = now()
      from com_entrevista c where f.id = c.id
    returning f.id
  )
  select c.id, c.numero, coalesce(nullif(btrim(p.nome), ''), 'a empresa'), c.quando,
         coalesce(nullif(c.link_aviso, ''), '/anuncio/' || c.anuncio_id)
    from com_entrevista c
    join marcadas m on m.id = c.id
    left join public.perfis p on p.id = c.autor_id;
end
$$;
revoke execute on function public.servidor_sms_da_entrevista(text, integer) from public;
grant execute on function public.servidor_sms_da_entrevista(text, integer) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271225120000_parado_na_fila_so_no_horario');
