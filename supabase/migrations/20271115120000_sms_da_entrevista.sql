-- O SMS da entrevista quando o WhatsApp não chega (01/12/2026; Marcelo: "faz sms"). Pode rodar de novo.
--
-- O convite ou o lembrete de entrevista que não sai pelo WhatsApp do Publike (descartado fora da regra, falhou na Meta
-- ou parado na fila há 1 hora) vira um SMS para o candidato, pela SendPulse: a empresa, o dia, a hora e o link. Um SMS
-- por entrevista, das 8h às 21h, só para a entrevista que ainda não passou nem foi cancelada. O site manda e devolve
-- o resultado (public.servidor_sms_resultado).

alter table privado.fila_whatsapp add column if not exists sms_em timestamptz;
alter table privado.fila_whatsapp add column if not exists sms_erro text check (sms_erro is null or char_length(sms_erro) <= 300);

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
            or (f.situacao = 'pendente' and f.criado_em < now() - interval '1 hour'))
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

-- O resultado do envio: sem erro, fica o sms_em; com erro, o motivo (e não tenta de novo).
create or replace function public.servidor_sms_resultado(p_chave text, p_id bigint, p_erro text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  update privado.fila_whatsapp f set sms_erro = left(nullif(btrim(coalesce(p_erro, '')), ''), 300) where f.id = p_id;
end
$$;

revoke execute on function public.servidor_sms_da_entrevista(text, integer), public.servidor_sms_resultado(text, bigint, text)
  from public;
grant execute on function public.servidor_sms_da_entrevista(text, integer), public.servidor_sms_resultado(text, bigint, text)
  to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271115120000_sms_da_entrevista');
