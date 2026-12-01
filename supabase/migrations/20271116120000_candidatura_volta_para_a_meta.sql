-- A candidatura de quem veio do anúncio volta para a Meta, e o lembrete do currículo na conversa (01/12/2026; Marcelo:
-- "Dá pra melhorar a conversao das campanhas?", "1 a 3"). Pode rodar de novo.
--
-- 1. A API de Conversões (migração 20270824120000) contava só a vaga publicada. Agora conta também a candidatura de quem
--    chegou por um anúncio de clique para o WhatsApp nos últimos 7 dias: a campanha de quem procura vaga passa a saber
--    qual clique virou candidato, e não só quem mandou mensagem. Um aviso por clique, como antes.
-- 2. Quem se candidatou pela conversa e não mandou o currículo recebe, de 2 a 20 horas depois, um lembrete só (de
--    graça, dentro das 24 horas da última mensagem dela), com os botões "Fazer meu currículo" e "Enviar meu currículo".
--    Das 8h às 20h, sem interromper conversa que andou na última hora, nunca para quem disse PARAR ou fala com a
--    equipe. Desliga em Admin › WhatsApp › Parâmetros ("lembrete_curriculo").

-- 1. A conversão da candidatura -------------------------------------------------------------------------------------

create or replace function public.servidor_meta_conversao_da_candidatura(p_chave text, p_anuncio uuid,
                                                                         p_perfil uuid default null,
                                                                         p_conversa text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
begin
  perform privado.exigir_servidor(p_chave);
  if not exists (select 1 from public.anuncios a where a.id = p_anuncio and a.tipo = 'vaga') then
    return null;
  end if;
  select cv.chave, cv.origem->>'clique' as clique
    into c
    from privado.whatsapp_conversas cv
   where cv.origem ? 'clique'
     and cv.origem_em > now() - interval '7 days'
     and cv.chave in (
       select p_conversa where p_conversa is not null
       union
       select w.conversa from privado.whatsapp_candidaturas w
        where w.anuncio_id = p_anuncio and p_perfil is not null and w.conta_id = p_perfil
       union
       select privado.chave_do_numero(ct.whatsapp) from public.contatos ct
        where p_perfil is not null and ct.perfil_id = p_perfil and ct.whatsapp is not null
       union
       select privado.chave_do_numero(u.phone) from auth.users u
        where p_perfil is not null and u.id = p_perfil and coalesce(u.phone, '') <> '')
     and not exists (select 1 from privado.meta_conversoes m where m.clique = cv.origem->>'clique')
   order by cv.origem_em desc
   limit 1;
  if c.clique is null or char_length(c.clique) not between 8 and 300 then
    return null;
  end if;
  insert into privado.meta_conversoes (clique, conversa, anuncio_id, evento)
  values (c.clique, c.chave, p_anuncio, 'LeadSubmitted')
  on conflict (clique) do nothing;
  if not found then
    return null;
  end if;
  return jsonb_build_object('clique', c.clique);
end
$$;
revoke execute on function public.servidor_meta_conversao_da_candidatura(text, uuid, uuid, text) from public;
grant execute on function public.servidor_meta_conversao_da_candidatura(text, uuid, uuid, text)
  to anon, authenticated, service_role;

-- 2. O lembrete do currículo ----------------------------------------------------------------------------------------

-- um por conversa, para sempre: a reserva (criado_em) e o resultado (mandado_em ou falhou)
create table if not exists privado.lembretes_de_curriculo (
  conversa text primary key,
  conta_id uuid,
  anuncio_id uuid references public.anuncios (id) on delete set null,
  criado_em timestamptz not null default now(),
  mandado_em timestamptz,
  falhou text check (falhou is null or char_length(falhou) <= 300)
);
alter table privado.lembretes_de_curriculo enable row level security;
revoke all on privado.lembretes_de_curriculo from public, anon, authenticated;

create or replace function public.servidor_lembretes_de_curriculo(p_chave text, p_limite integer default 20,
                                                                  p_agora boolean default false)
returns table (conversa text, numero text, nome text, anuncio_id uuid, titulo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  cfg privado.config_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_whatsapp c where c.id;
  if not found or not cfg.ativo or 'lembrete_curriculo' = any (cfg.tipos_desligados) then
    return;
  end if;
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return;
  end if;
  return query
  with paradas as materialized (
    select distinct privado.chave_do_numero(w.numero) as chave
      from privado.whatsapp_permissoes w where w.cancelado_em is not null
  ),
  -- a candidatura mais nova de cada conversa, feita de 2 a 20 horas atrás, de conta ainda sem currículo
  feitas as materialized (
    select distinct on (w.conversa) w.conversa, w.conta_id, w.anuncio_id
      from privado.whatsapp_candidaturas w
     where w.situacao = 'feita'
       and w.conta_id is not null
       and w.feita_em between now() - interval '20 hours' and now() - interval '2 hours'
       and not exists (select 1 from public.curriculos x where x.perfil_id = w.conta_id)
     order by w.conversa, w.feita_em desc
  ),
  escolhidas as materialized (
    select f.conversa, cv.numero, cv.nome, f.conta_id, f.anuncio_id, a.titulo
      from feitas f
      join privado.whatsapp_conversas cv on cv.chave = f.conversa
      left join public.anuncios a on a.id = f.anuncio_id
     where cv.avisos_parados_em is null
       and cv.situacao = 'robo'
       and cv.perfil is distinct from 'contratar'
       -- de graça: a janela de 24 horas da última mensagem da pessoa (com folga de 1 hora)
       and cv.ultima_da_pessoa_em > now() - interval '23 hours'
       -- a conversa que andou há pouco não é interrompida
       and cv.ultima_em < now() - interval '1 hour'
       and (cfg.para_todos or privado.chave_do_numero(cv.numero) = any (
              select privado.chave_do_numero(t) from unnest(cfg.numeros_teste) t))
       and not exists (select 1 from paradas pa where pa.chave = cv.chave)
       and not exists (select 1 from privado.lembretes_de_curriculo l where l.conversa = f.conversa)
     limit greatest(1, least(coalesce(p_limite, 20), 50))
  ),
  reservadas as (
    insert into privado.lembretes_de_curriculo (conversa, conta_id, anuncio_id)
    select e.conversa, e.conta_id, e.anuncio_id from escolhidas e
    on conflict do nothing
    returning privado.lembretes_de_curriculo.conversa
  )
  select e.conversa, e.numero, e.nome, e.anuncio_id, e.titulo
    from escolhidas e
    join reservadas r on r.conversa = e.conversa;
end
$$;

create or replace function public.servidor_lembrete_de_curriculo_mandado(p_chave text, p_conversa text, p_falhou text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  update privado.lembretes_de_curriculo l
     set mandado_em = case when nullif(btrim(coalesce(p_falhou, '')), '') is null then now() end,
         falhou = left(nullif(btrim(coalesce(p_falhou, '')), ''), 300)
   where l.conversa = p_conversa;
end
$$;

revoke execute on function public.servidor_lembretes_de_curriculo(text, integer, boolean),
  public.servidor_lembrete_de_curriculo_mandado(text, text, text) from public;
grant execute on function public.servidor_lembretes_de_curriculo(text, integer, boolean),
  public.servidor_lembrete_de_curriculo_mandado(text, text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271116120000_candidatura_volta_para_a_meta');
