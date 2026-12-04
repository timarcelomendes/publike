-- Responde devagar (03/12/2026; Marcelo: "reduziram muitas vagas, está difícil aumentar as vagas"). Pode rodar de novo.
--
-- Em 9 dias, a suspensão por falta de resposta (migração 20271008120000) tirou 54 vagas do ar e só 1 voltou: metade das
-- vagas que podiam estar no ar estava parada. Marcelo escolheu a regra mais branda:
--
-- 1. Vencido o prazo do alerta com gente esperando o retorno, a vaga NÃO sai do ar: continua na busca, mais abaixo, e
--    com o aviso "Responde devagar" para quem vê. Dado o retorno a quem espera, o aviso sai sozinho (na hora: a conta é
--    feita na leitura, em public.responde_devagar).
-- 2. Quem se candidatou e espera o retorno há 10 dias ou mais numa vaga que responde devagar recebe, uma vez, o aviso
--    honesto: a empresa ainda não respondeu, a candidatura segue lá, e as vagas parecidas.
-- 3. As vagas suspensas agora voltam ao ar nessa condição (as que não venceram nem foram preenchidas), e quem publicou
--    recebe o aviso da regra nova.
--
-- O alerta dos 5 dias e o prazo de 3 dias continuam iguais.

alter table privado.vagas_demora add column if not exists devagar_em timestamptz;

comment on column privado.vagas_demora.devagar_em is
  'Responde devagar (migração 20271205120000): o prazo do alerta venceu com gente esperando; a vaga segue no ar, mais abaixo e com o aviso.';

create table if not exists privado.avisos_devagar (
  anuncio_id uuid not null references public.anuncios (id) on delete cascade,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (anuncio_id, perfil_id)
);
alter table privado.avisos_devagar enable row level security;
revoke all on privado.avisos_devagar from public, anon, authenticated;

comment on table privado.avisos_devagar is
  'Responde devagar (migração 20271205120000): quem já recebeu o aviso dos 10 dias sem retorno, uma vez por vaga.';

-- 1. A vaga responde devagar? (o aviso na vaga e a ordem da busca) ---------------------------------------------------

create or replace function public.responde_devagar(p_anuncio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from privado.vagas_demora d
     where d.anuncio_id = p_anuncio and d.devagar_em is not null and d.resolvida_em is null and d.religada_em is null
       and privado.esperando_demais(p_anuncio) > 0
  )
$$;

revoke all on function public.responde_devagar(uuid) from public;
grant execute on function public.responde_devagar(uuid) to anon, authenticated, service_role;

-- as de uma lista (os cartões da busca, a página da vaga)
create or replace function public.vagas_que_respondem_devagar(p_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.anuncio_id
    from privado.vagas_demora d
   where d.anuncio_id = any ((coalesce(p_ids, '{}'::uuid[]))[1:200])
     and d.devagar_em is not null and d.resolvida_em is null and d.religada_em is null
     and privado.esperando_demais(d.anuncio_id) > 0
$$;

revoke all on function public.vagas_que_respondem_devagar(uuid[]) from public;
grant execute on function public.vagas_que_respondem_devagar(uuid[]) to anon, authenticated, service_role;

-- 2. A busca: a vaga que responde devagar desce, logo depois do que a busca pediu --------------------------------------

CREATE OR REPLACE FUNCTION public.buscar_anuncios(p_lat double precision DEFAULT '-16.6806'::numeric, p_lng double precision DEFAULT '-49.2563'::numeric, p_raio_km double precision DEFAULT 25, p_tipo text DEFAULT NULL::text, p_categoria text DEFAULT NULL::text, p_regime text DEFAULT NULL::text, p_texto text DEFAULT NULL::text, p_ordem text DEFAULT 'perto'::text, p_limite integer DEFAULT 60, p_cidade text DEFAULT NULL::text, p_bairro text DEFAULT NULL::text, p_bairros_regiao text[] DEFAULT NULL::text[], p_regiao text DEFAULT NULL::text, p_por_distancia boolean DEFAULT false)
 RETURNS TABLE(id uuid, tipo text, titulo text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, cidade text, bairro text, lat double precision, lng double precision, distancia_km double precision, criado_em timestamp with time zone, autor_id uuid, autor_nome text, autor_tipo text, autor_verificado boolean, minha_curtida text, prioridade integer, oficio text, foto text, autor_nota numeric, autor_avaliacoes integer, pagamento_ate numeric, comissao boolean, candidatura text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $$
  with ref as (
    -- o raio em graus, para a caixa em volta do ponto (cortar antes de calcular a distância)
    select least(greatest(p_raio_km, 1), 100) * 1000 as raio_m,
           least(greatest(p_raio_km, 1), 100) / 111.0 as dlat,
           least(greatest(p_raio_km, 1), 100) / (111.0 * greatest(cos(radians(p_lat)), 0.2)) as dlng
  ),
  termo as (
    select nullif(btrim(coalesce(p_texto, '')), '') as texto
  ),
  -- uma linha só, calculada uma vez (materialized: sem repetir a consulta para cada anúncio)
  consulta as materialized (
    -- só palavras vazias ("de"): sem consulta de texto (fica o trecho no título)
    select c.texto, c.norma, case when numnode(c.tsq) > 0 then c.tsq end as tsq,
           -- erro de digitação: só numa palavra sozinha, de 4 letras ou mais ("mecanio")
           c.norma is not null and length(c.norma) >= 4 and position(' ' in c.norma) = 0 as parecido
      from (
        select t.texto,
               case when t.texto is null then null else lower(public.sem_acento(t.texto)) end as norma,
               case when t.texto is null then null else public.consulta_da_busca(t.texto) end as tsq
          from termo t
      ) c
  ),
  casa as (
    select nullif(btrim(coalesce(p_cidade, '')), '') as cidade,
           nullif(public.chave_bairro(coalesce(p_bairro, '')), '') as bairro,
           coalesce(p_bairros_regiao, '{}') as regiao,
           case when btrim(coalesce(p_cidade, '')) = 'Goiânia' and nullif(btrim(coalesce(p_regiao, '')), '') is not null
                then 'Goiânia: ' || btrim(p_regiao) end as area
  ),
  candidatos as (
    select d.*
      from (
        select a.id, a.tipo, a.titulo, a.categoria, a.regime, a.pagamento_valor, a.pagamento_unidade, a.beneficios,
               a.pagamento_ate, a.comissao, a.cidade, a.bairro, a.geo_lat, a.geo_lng, a.criado_em, a.autor_id,
               a.oficio, a.fotos, a.busca, a.atende, a.candidatura,
               p.nome as p_nome, p.tipo as p_tipo, p.verificado as p_verificado,
               -- a distância em metros no elipsoide WGS84 (os raios de curvatura na latitude do meio): até 100 km,
               -- a mesma do PostGIS, com diferença de metros
               sqrt(power(6335439.327 / power(1 - 0.00669437999014 * power(sin(radians((a.geo_lat + p_lat) / 2)), 2), 1.5)
                          * radians(a.geo_lat - p_lat), 2)
                    + power(6378137.0 / sqrt(1 - 0.00669437999014 * power(sin(radians((a.geo_lat + p_lat) / 2)), 2))
                            * cos(radians((a.geo_lat + p_lat) / 2)) * radians(a.geo_lng - p_lng), 2))
                 as distancia_m,
               lower(public.sem_acento(a.titulo)) as titulo_norma,
               ref.raio_m,
               (a.geo_lat between p_lat - ref.dlat and p_lat + ref.dlat
                and a.geo_lng between p_lng - ref.dlng and p_lng + ref.dlng) as na_caixa
          from public.anuncios a
          cross join ref
          join public.perfis p on p.id = a.autor_id
         where a.status = 'ativo'
           and a.expira_em > now()
           and (p.suspenso_ate is null or p.suspenso_ate <= now())
           and (p_tipo is null or a.tipo = p_tipo)
           and (p_categoria is null or a.categoria = p_categoria)
           and (p_regime is null or a.regime = p_regime)
      ) d
      cross join casa h
     where ((d.na_caixa and d.distancia_m <= d.raio_m)
            or (d.tipo = 'servico' and h.cidade is not null
                and (h.cidade = any (d.atende) or h.area = any (d.atende))))
  ),
  achados as (
    select a.id, a.tipo, a.titulo, a.categoria, a.regime,
           a.pagamento_valor, a.pagamento_unidade, a.beneficios, a.pagamento_ate, a.comissao,
           a.cidade, a.bairro,
           round(a.geo_lat::numeric, 5)::double precision as lat,
           round(a.geo_lng::numeric, 5)::double precision as lng,
           a.distancia_m,
           a.criado_em, a.autor_id, a.p_nome as autor_nome, a.p_tipo as autor_tipo,
           a.p_verificado as autor_verificado,
           c.status as minha_curtida,
           case
             when p_por_distancia then 2
             when h.cidade is null then 3
             when a.cidade = h.cidade and h.bairro is not null and public.chave_bairro(a.bairro) = h.bairro then 0
             when a.cidade = h.cidade and public.chave_bairro(a.bairro) = any (h.regiao) then 1
             when a.tipo = 'servico' and h.area is not null and h.area = any (a.atende) then 1
             when a.cidade = h.cidade then 2
             when a.tipo = 'servico' and h.cidade = any (a.atende) then 2
             else 3
           end as prioridade,
           case
             when q.texto is null then 0
             when strpos(a.titulo_norma, q.norma) > 0 then 3
             when to_tsvector('portuguese'::regconfig, public.sem_acento(a.titulo)) @@ q.tsq then 2
             when q.parecido and word_similarity(q.norma, a.titulo_norma) >= 0.6 then 2
             else 1
           end as relevancia,
           a.oficio,
           a.fotos[1] as foto,
           a.candidatura
      from candidatos a
      cross join consulta q
      cross join casa h
      left join public.curtidas c on c.anuncio_id = a.id and c.perfil_id = auth.uid()
     where q.texto is null
        or a.busca @@ q.tsq
        or strpos(a.titulo_norma, q.norma) > 0
        or (q.parecido and word_similarity(q.norma, a.titulo_norma) >= 0.6)
  ),
  -- só nas ordens que precisam: a hora que vale (publicação ou última curtida, só de vaga) e os pontos
  medidos as (
    select x.*,
           case when p_ordem = 'ultimas' and x.tipo = 'vaga'
                then greatest(x.criado_em, coalesce(privado.ultima_curtida(x.id), x.criado_em))
                else x.criado_em end as atividade,
           -- Relevantes: a vaga do site da empresa vale a metade dos pontos (não tira candidato de quem recebe pelo
           -- Publike); sem curtidas, ela já não ganha os pontos delas
           case when p_ordem = 'relevantes'
                then privado.pontos_do_anuncio(x.id) / case when x.candidatura = 'site' then 2 else 1 end
                else 0 end as pontos,
           -- a vaga que responde devagar (migração 20271205120000) desce na lista, logo depois do que a busca pediu
           x.tipo = 'vaga' and public.responde_devagar(x.id) as devagar
      from achados x
  ),
  escolhidos as (
    select * from medidos x
     order by
       case when p_ordem in ('recentes', 'ultimas') then 0 else x.relevancia end desc,
       case when x.devagar then 1 else 0 end,
       x.pontos desc,
       case when p_ordem = 'ultimas' then x.atividade end desc nulls last,
       case when p_ordem = 'recentes' then x.criado_em end desc nulls last,
       x.prioridade,
       case when p_ordem = 'recentes' then x.criado_em end desc nulls last,
       -- Relevantes: no mesmo lugar, a vaga do site depois das que recebem pelo Publike
       case when p_ordem = 'relevantes' and x.candidatura = 'site' then 1 else 0 end,
       x.distancia_m,
       x.criado_em desc
     limit least(greatest(p_limite, 1), 200)
  )
  select x.id, x.tipo, x.titulo, x.categoria, x.regime,
         x.pagamento_valor, x.pagamento_unidade, x.beneficios,
         x.cidade, x.bairro, x.lat, x.lng,
         round((x.distancia_m / 1000)::numeric, 1)::double precision,
         x.criado_em, x.autor_id, x.autor_nome, x.autor_tipo, x.autor_verificado,
         x.minha_curtida, x.prioridade, x.oficio, x.foto,
         n.media, coalesce(n.total, 0), x.pagamento_ate, x.comissao, x.candidatura
    from escolhidos x
    left join lateral (
      select * from public.nota_do_profissional(x.autor_id) where x.tipo = 'servico'
    ) n on true
   order by
     case when p_ordem in ('recentes', 'ultimas') then 0 else x.relevancia end desc,
     case when x.devagar then 1 else 0 end,
     x.pontos desc,
     case when p_ordem = 'ultimas' then x.atividade end desc nulls last,
     case when p_ordem = 'recentes' then x.criado_em end desc nulls last,
     x.prioridade,
     case when p_ordem = 'recentes' then x.criado_em end desc nulls last,
     case when p_ordem = 'relevantes' and x.candidatura = 'site' then 1 else 0 end,
     x.distancia_m,
     x.criado_em desc
$$;

-- 3. O robô: vencido o prazo, "responde devagar" (em vez de suspender); o aviso dos 10 dias para quem espera ----------

create or replace function public.servidor_respostas_no_prazo(p_chave text, p_limite integer default 50,
                                                               p_agora boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  r record;
  v_alertas integer := 0;
  v_devagar integer := 0;
  v_resolvidas integer := 0;
  v_religadas integer := 0;
  v_avisados integer := 0;
  v_quem text;
  v_n integer;
  v_prazo timestamptz;
  v_limite integer := least(greatest(coalesce(p_limite, 50), 1), 200);
begin
  perform privado.exigir_servidor(p_chave);

  -- o ciclo aberto (com ou sem "responde devagar") que já não tem quem espere demais, ou a vaga saiu do ar: fecha
  for r in
    update privado.vagas_demora d set resolvida_em = now()
      from public.anuncios a
     where a.id = d.anuncio_id and d.alertada_em is not null and d.suspensa_em is null and d.resolvida_em is null
       and (privado.esperando_demais(a.id) = 0 or a.status <> 'ativo' or a.preenchida_em is not null
            or a.expira_em <= now())
    returning a.id, a.titulo, a.autor_id, a.status, d.devagar_em
  loop
    v_resolvidas := v_resolvidas + 1;
    -- deu o retorno a quem esperava: o aviso sai da vaga e quem publicou fica sabendo
    if r.devagar_em is not null and r.status = 'ativo' then
      delete from public.notificacoes nt
       where nt.destinatario_id = r.autor_id and nt.anuncio_id = r.id and nt.tipo in ('demora_alerta', 'demora_suspensa');
      insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
      values (r.autor_id, 'demora_religada', r.id,
              left('Pronto! A vaga “' || r.titulo || '” voltou ao normal na busca, sem o aviso “Responde devagar”. '
                   || 'Obrigado por dar o retorno a quem esperava.', 300),
              '/painel/anuncio/' || r.id || '/quadro');
    end if;
  end loop;

  -- a suspensa de antes da regra nova que voltou ao ar por outro caminho ou saiu de vez: fecha
  update privado.vagas_demora d set resolvida_em = now()
    from public.anuncios a
   where a.id = d.anuncio_id and d.suspensa_em is not null and d.religada_em is null and d.resolvida_em is null
     and (a.status not in ('pausado') or a.expira_em <= now() or a.preenchida_em is not null);

  -- a suspensa de antes que já não tem quem espere demais: volta ao ar
  for r in select d.anuncio_id from privado.vagas_demora d
            where d.suspensa_em is not null and d.religada_em is null and d.resolvida_em is null
              and privado.esperando_demais(d.anuncio_id) = 0
  loop
    if privado.religar_vaga_demora(r.anuncio_id) then
      v_religadas := v_religadas + 1;
    end if;
  end loop;

  -- os avisos saem das 8h às 20h
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return jsonb_build_object('alertas', 0, 'devagar', 0, 'suspensas', 0, 'resolvidas', v_resolvidas,
                              'religadas', v_religadas, 'avisados', 0);
  end if;

  -- o prazo venceu com gente esperando o retorno: a vaga segue no ar, mais abaixo e com o aviso "Responde devagar"
  for r in
    select a.id, a.titulo, a.autor_id
      from privado.vagas_demora d
      join public.anuncios a on a.id = d.anuncio_id
     where d.alertada_em is not null and d.suspensa_em is null and d.devagar_em is null and d.resolvida_em is null
       and d.prazo_ate <= now()
       and a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
       and privado.esperando_demais(a.id) > 0
     order by d.prazo_ate
     limit v_limite
  loop
    v_n := privado.esperando_demais(r.id);
    update privado.vagas_demora x set devagar_em = now() where x.anuncio_id = r.id;
    delete from public.notificacoes nt
     where nt.destinatario_id = r.autor_id and nt.anuncio_id = r.id and nt.tipo = 'demora_alerta';
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
    values (r.autor_id, 'demora_suspensa', r.id,
            left('O prazo da vaga “' || r.titulo || '” passou e '
                 || case when v_n = 1 then '1 pessoa ainda espera' else v_n || ' pessoas ainda esperam' end
                 || ' o seu retorno. A vaga continua no ar, mas mais abaixo na busca e com o aviso “Responde devagar”. '
                 || 'Dispense quem não serve ou fale com quem aceitou, e o aviso sai sozinho.', 300),
            '/painel/anuncio/' || r.id || '/quadro');
    perform privado.registrar('vaga_responde_devagar', 'anuncio', r.id::text, r.titulo,
                              jsonb_build_object('esperando', v_n));
    v_devagar := v_devagar + 1;
  end loop;

  -- quem espera o retorno há 10 dias ou mais numa vaga que responde devagar: o aviso honesto, uma vez por vaga
  for r in
    select a.id, a.titulo, e.perfil_id
      from privado.vagas_demora d
      join public.anuncios a on a.id = d.anuncio_id
      cross join lateral privado.esperando_retorno(a.id) e
     where d.devagar_em is not null and d.resolvida_em is null and d.religada_em is null
       and a.tipo = 'vaga' and a.status = 'ativo'
       and e.desde < now() - interval '10 days'
       and not exists (select 1 from privado.avisos_devagar x where x.anuncio_id = a.id and x.perfil_id = e.perfil_id)
     limit v_limite * 10
  loop
    insert into privado.avisos_devagar (anuncio_id, perfil_id) values (r.id, r.perfil_id) on conflict do nothing;
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
    values (r.perfil_id, 'vaga_suspensa', r.id,
            left('Quem publicou a vaga “' || r.titulo || '” ainda não respondeu a sua candidatura, de mais de 10 dias. '
                 || 'Ela continua lá: se a resposta vier, você fica sabendo. Enquanto isso, veja vagas parecidas perto '
                 || 'de você.', 300),
            '/anuncio/' || r.id || '/parecidas');
    v_avisados := v_avisados + 1;
  end loop;

  -- o alerta: gente esperando o retorno há 5 dias ou mais, sem ciclo aberto e sem alerta nos últimos 3 dias
  for r in
    select a.id, a.titulo, a.autor_id
      from public.anuncios a
      join public.perfis pf on pf.id = a.autor_id
      left join privado.vagas_demora d on d.anuncio_id = a.id
     where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
       and (pf.suspenso_ate is null or pf.suspenso_ate <= now())
       and (d.anuncio_id is null or d.resolvida_em is not null or d.religada_em is not null)
       and coalesce(d.alertada_em, '-infinity') < now() - interval '3 days'
       and privado.esperando_demais(a.id) > 0
     order by a.criado_em
     limit v_limite
  loop
    v_n := privado.esperando_demais(r.id);
    v_quem := privado.quem_espera_demais(r.id);
    v_prazo := now() + interval '3 days';
    insert into privado.vagas_demora (anuncio_id, alertada_em, prazo_ate, esperando)
    values (r.id, now(), v_prazo, v_n)
    on conflict (anuncio_id) do update
      set alertada_em = now(), prazo_ate = v_prazo, esperando = v_n, suspensa_em = null, religada_em = null,
          resolvida_em = null, devagar_em = null;
    -- um alerta por vaga no sino: o novo tira o anterior
    delete from public.notificacoes nt
     where nt.destinatario_id = r.autor_id and nt.anuncio_id = r.id and nt.tipo = 'demora_alerta';
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
    values (r.autor_id, 'demora_alerta', r.id,
            left(coalesce(v_quem, 'Uma pessoa') || case when v_n = 1 then ' espera' else ' esperam' end
                 || ' o seu retorno na vaga “' || r.titulo || '” há mais de 5 dias. Até '
                 || to_char(v_prazo at time zone 'America/Sao_Paulo', 'DD/MM')
                 || ', dispense quem não serve ou fale com quem aceitou (mensagem, ligação ou entrevista): sem retorno, '
                 || 'a vaga desce na busca e ganha o aviso “Responde devagar”.', 300),
            '/painel/anuncio/' || r.id || '/quadro');
    v_alertas := v_alertas + 1;
  end loop;

  -- "suspensas" fica (0) para quem lê o resultado de antes
  return jsonb_build_object('alertas', v_alertas, 'devagar', v_devagar, 'suspensas', 0, 'resolvidas', v_resolvidas,
                            'religadas', v_religadas, 'avisados', v_avisados);
end
$$;

-- 4. O painel: "devagar" no lugar de "suspensa" (a suspensa de antes ainda aparece como suspensa) -------------------

create or replace function public.minhas_vagas_no_prazo()
returns table (anuncio_id uuid, titulo text, estado text, prazo_ate timestamptz, esperando integer)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.titulo,
         case when d.suspensa_em is not null then 'suspensa' when d.devagar_em is not null then 'devagar'
              else 'alerta' end,
         d.prazo_ate,
         privado.esperando_demais(a.id)
    from privado.vagas_demora d
    join public.anuncios a on a.id = d.anuncio_id
   where a.autor_id = (select public.conta_atual())
     and d.alertada_em is not null and d.resolvida_em is null and d.religada_em is null
     and privado.esperando_demais(a.id) > 0
     and (d.suspensa_em is not null or a.status = 'ativo')
   order by d.suspensa_em desc nulls last, d.devagar_em desc nulls last, d.prazo_ate
$$;

-- 4b. O selo (migração 20271123120000): "responde devagar" conta como contava a suspensão (guardada em
--     privado.demoras_suspensas, com a hora do "devagar"; a suspensa de antes que vira "devagar" já está lá e não repete)

create or replace function privado.guardar_demora_devagar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conta uuid;
  v_titulo text;
  v_antes integer;
  v_nova bigint;
begin
  select a.autor_id, a.titulo into v_conta, v_titulo from public.anuncios a where a.id = new.anuncio_id;
  if v_conta is null then
    return null;
  end if;
  select count(*) into v_antes
    from privado.demoras_suspensas d
   where d.conta_id = v_conta
     and not d.antes_da_regra
     and d.suspensa_em > new.devagar_em - interval '90 days'
     and d.suspensa_em < new.devagar_em;
  insert into privado.demoras_suspensas (anuncio_id, conta_id, suspensa_em, esperando)
  values (new.anuncio_id, v_conta, new.devagar_em, new.esperando)
  on conflict (anuncio_id, suspensa_em) do nothing
  returning id into v_nova;
  -- a primeira em 90 dias de quem tem o selo: o aviso de que a próxima pode tirar o selo (a segunda vai para o Admin)
  if v_nova is not null and v_antes = 0
     and exists (select 1 from public.perfis p where p.id = v_conta and p.verificado) then
    perform privado.mensagem_do_selo(
      v_conta, 'O selo de verificado e os candidatos sem resposta',
      'A vaga “' || left(v_titulo, 80) || '” passou a mostrar “Responde devagar” porque havia candidatos esperando o '
        || 'seu retorno. Sua conta tem o selo de verificado: se outra vaga (ou esta de novo) passar o prazo sem retorno '
        || 'nos próximos 90 dias, a equipe do Publike pode tirar o selo.' || E'\n\n'
        || 'O aviso sai da vaga quando você der o retorno a quem está esperando.',
      '/painel/anuncio/' || new.anuncio_id || '/quadro', false);
  end if;
  return null;
exception
  when others then
    -- nunca trava o robô da resposta no prazo
    raise warning 'Publike: não deu para guardar a vaga que responde devagar %: %', new.anuncio_id, sqlerrm;
    return null;
end
$$;
revoke all on function privado.guardar_demora_devagar() from public, anon, authenticated;

drop trigger if exists vagas_demora_devagar on privado.vagas_demora;
create trigger vagas_demora_devagar
  after update of devagar_em on privado.vagas_demora
  for each row
  when (new.devagar_em is not null and new.devagar_em is distinct from old.devagar_em)
  execute function privado.guardar_demora_devagar();

-- 5. As vagas suspensas agora: de volta ao ar, com o aviso; quem publicou recebe a regra nova ----------------------

do $$
declare
  r record;
  v_n integer;
begin
  for r in
    select d.anuncio_id, d.suspensa_em, a.titulo, a.autor_id,
           (a.status = 'pausado' and a.preenchida_em is null and a.expira_em > now()) as volta
      from privado.vagas_demora d
      join public.anuncios a on a.id = d.anuncio_id
     where d.suspensa_em is not null and d.religada_em is null and d.resolvida_em is null
  loop
    if r.volta and privado.esperando_demais(r.anuncio_id) > 0 then
      -- primeiro o ciclo (o gatilho vaga_suspensa_nao_religa barra a volta da suspensa), depois a vaga
      update privado.vagas_demora x set devagar_em = r.suspensa_em, suspensa_em = null where x.anuncio_id = r.anuncio_id;
      update public.anuncios x set status = 'ativo' where x.id = r.anuncio_id;
      delete from public.notificacoes nt
       where nt.destinatario_id = r.autor_id and nt.anuncio_id = r.anuncio_id
         and nt.tipo in ('demora_alerta', 'demora_suspensa');
      -- o aviso do "devagar" (assunto e botão de "dar o retorno"), não o de "voltou ao normal": a empresa não pode ler
      -- que está tudo resolvido (03/12/2026, Marcelo: "pode confundir as empresas?")
      v_n := privado.esperando_demais(r.anuncio_id);
      insert into public.notificacoes (destinatario_id, tipo, anuncio_id, texto, link)
      values (r.autor_id, 'demora_suspensa', r.anuncio_id,
              left('Mudamos a regra: a vaga “' || r.titulo || '” voltou ao ar, mas aparece mais abaixo na busca e com o '
                   || 'aviso “Responde devagar”, porque '
                   || case when v_n = 1 then '1 pessoa ainda espera' else v_n || ' pessoas ainda esperam' end
                   || ' o seu retorno. Dispense quem não serve ou fale com quem aceitou, e o aviso sai sozinho.', 300),
              '/painel/anuncio/' || r.anuncio_id || '/quadro');
      perform privado.registrar('vaga_responde_devagar', 'anuncio', r.anuncio_id::text, r.titulo,
                                jsonb_build_object('de_suspensa', true));
    elsif r.volta then
      -- ninguém espera mais: volta ao ar normal
      perform privado.religar_vaga_demora(r.anuncio_id);
    else
      -- venceu ou foi preenchida: o vencimento cuida dela
      update privado.vagas_demora x set resolvida_em = now() where x.anuncio_id = r.anuncio_id;
    end if;
  end loop;
end
$$;

-- 6. Os textos dos e-mails (só os que o admin não mudou) -----------------------------------------------------------

update public.modelos_email m
   set nome = v.nome, descricao = v.descricao,
       assunto = case when m.assunto = m.assunto_padrao then v.assunto else m.assunto end,
       corpo = case when m.corpo = m.corpo_padrao then v.corpo else m.corpo end,
       botao = case when m.botao = m.botao_padrao then v.botao else m.botao end,
       assunto_padrao = v.assunto, corpo_padrao = v.corpo, botao_padrao = v.botao
  from (values
    ('demora_alerta', 'Candidatos esperando: responda no prazo',
     'Para quem publicou (migrações 20271008120000 e 20271205120000): gente esperando o retorno há 5 dias ou mais numa vaga no ar. O prazo de 3 dias; sem retorno, a vaga desce na busca e ganha o aviso "Responde devagar". Sai mesmo com os avisos desligados.',
     'Dê o retorno a quem espera na vaga “{{titulo}}”',
     E'Oi, {{nome}}.\n\n{{motivo}}\n\nDar o retorno leva um toque: dispense quem não serve (a pessoa recebe um retorno gentil e segue procurando) ou fale com quem você aceitou.\n\nPor que isso importa: quem procura emprego conta com a resposta. Candidato sem retorno tira a confiança na sua empresa e no Publike. Por isso, quando o prazo passa com gente esperando, a vaga desce na busca e mostra o aviso “Responde devagar” até o retorno.',
     'Dar o retorno'),
    ('demora_suspensa', 'Vaga com o aviso "Responde devagar"',
     'Para quem publicou (migração 20271205120000): o prazo de 3 dias do alerta venceu com gente esperando o retorno. A vaga segue no ar, mais abaixo na busca e com o aviso "Responde devagar", até o retorno. Sai mesmo com os avisos desligados.',
     'A vaga “{{titulo}}” agora mostra “Responde devagar”',
     E'Oi, {{nome}}.\n\n{{motivo}}\n\nO aviso sai sozinho assim que você der o retorno a quem espera. Os candidatos que a vaga já tem continuam lá.',
     'Dar o retorno'),
    ('demora_religada', 'Vaga de volta ao normal',
     'Para quem publicou (migrações 20271008120000 e 20271205120000): deu o retorno a quem esperava e a vaga saiu do "Responde devagar" (ou a suspensa de antes voltou ao ar).',
     'A vaga “{{titulo}}” voltou ao normal',
     E'Oi, {{nome}}.\n\n{{motivo}}',
     'Ver os candidatos'),
    ('vaga_suspensa', 'A empresa ainda não respondeu',
     'Para quem se candidatou (migração 20271205120000): espera o retorno há 10 dias ou mais numa vaga que responde devagar. Uma vez por vaga; a candidatura continua lá.',
     'Ainda sem resposta da vaga “{{titulo}}”',
     E'Oi, {{nome}}.\n\n{{motivo}}',
     'Ver vagas parecidas')
  ) as v(chave, nome, descricao, assunto, corpo, botao)
 where m.chave = v.chave;

select privado.migracao_aplicada('20271205120000_responde_devagar');
