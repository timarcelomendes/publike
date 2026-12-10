-- O banco mais leve (09/12/2026; Marcelo, depois da lentidão das 20h16 às 20h26, quando as mensagens do Admin pararam
-- de carregar: "Necessário" e "Com segurança e teste com garantia de qualidade e disponibilidade"). Nenhum resultado
-- muda, só o caminho até ele: cada troca foi comparada com a de antes, linha a linha, nos dados de verdade.
--
-- 1. privado.empresa_deu_retorno (a empresa deu retorno à pessoa?): as duas mensagens que contam, a da conversa da vaga
--    e a da conversa entre a empresa e a pessoa, estavam num "ou" só, e o banco lia todas as mensagens a cada pergunta
--    (0,8 ms cada; 1,2 s para as 1.509 candidaturas). Separadas, cada uma usa o seu índice.
-- 2. public.responde_devagar: a conta de quem espera o retorno rodava em toda vaga da busca; agora só na que está
--    marcada como "responde devagar" (54 das 250).
-- 3. public.buscar_anuncios: a conta do item 2 rodava duas vezes por vaga, uma para ordenar e outra para a coluna;
--    agora uma (só isso já levava a busca de 541 para 280 ms).
-- 4. A conta do número de WhatsApp (privado.conta_do_numero_whatsapp, na lista de conversas do Admin): um índice pela
--    chave do número, no lugar de ler todos os contatos para cada uma das 100 conversas (1,15 s dos 1,17 s da lista).

-- 1. A empresa deu retorno a esta pessoa nesta vaga? (a regra da migração 20271009120000, igual) ---------------------

create or replace function privado.empresa_deu_retorno(p_anuncio uuid, p_autor uuid, p_perfil uuid, p_desde timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- a mensagem que não é da pessoa nem automática: na conversa da vaga...
  select exists (select 1 from public.mensagens m
                  where m.anuncio_id = p_anuncio and m.perfil_id = p_perfil
                    and m.autor_id <> p_perfil and not m.automatica)
      -- ... ou na conversa entre a empresa e a pessoa, desde a candidatura
      or exists (select 1 from public.conversas cv
                   join public.mensagens m on m.conversa_id = cv.id
                  where ((cv.conta_a = p_autor and cv.conta_b = p_perfil)
                         or (cv.conta_b = p_autor and cv.conta_a = p_perfil))
                    and m.criado_em >= p_desde and m.autor_id <> p_perfil and not m.automatica)
      or exists (select 1 from privado.historico_etapas h
                  where h.anuncio_id = p_anuncio and h.perfil_id = p_perfil and h.o_que like 'contato:%')
      or exists (select 1 from public.entrevistas e where e.anuncio_id = p_anuncio and e.perfil_id = p_perfil)
      or exists (select 1 from public.etapas_candidatos ec
                  where ec.anuncio_id = p_anuncio and ec.perfil_id = p_perfil
                    and ec.etapa in ('entrevista', 'contratado', 'nao_seguiu'))
$$;

revoke execute on function privado.empresa_deu_retorno(uuid, uuid, uuid, timestamptz) from public, anon, authenticated;

-- 2. A vaga responde devagar? Primeiro a marca (uma linha, pela chave); a conta de quem espera, só na vaga marcada ----

create or replace function public.responde_devagar(p_anuncio uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when exists (select 1 from privado.vagas_demora d
                         where d.anuncio_id = p_anuncio and d.devagar_em is not null and d.resolvida_em is null
                           and d.religada_em is null)
             then coalesce(privado.esperando_demais(p_anuncio) > 0, false)
           else false
         end
$$;

revoke all on function public.responde_devagar(uuid) from public;
grant execute on function public.responde_devagar(uuid) to anon, authenticated, service_role;

-- 3. A busca: cada conta uma vez por anúncio (a função da migração 20271231120000, com "medidos" materializada) ----

CREATE OR REPLACE FUNCTION public.buscar_anuncios(p_lat double precision DEFAULT '-16.6806'::numeric, p_lng double precision DEFAULT '-49.2563'::numeric, p_raio_km double precision DEFAULT 25, p_tipo text DEFAULT NULL::text, p_categoria text DEFAULT NULL::text, p_regime text DEFAULT NULL::text, p_texto text DEFAULT NULL::text, p_ordem text DEFAULT 'perto'::text, p_limite integer DEFAULT 60, p_cidade text DEFAULT NULL::text, p_bairro text DEFAULT NULL::text, p_bairros_regiao text[] DEFAULT NULL::text[], p_regiao text DEFAULT NULL::text, p_por_distancia boolean DEFAULT false)
 RETURNS TABLE(id uuid, tipo text, titulo text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, cidade text, bairro text, lat double precision, lng double precision, distancia_km double precision, criado_em timestamp with time zone, autor_id uuid, autor_nome text, autor_tipo text, autor_verificado boolean, minha_curtida text, prioridade integer, oficio text, foto text, autor_nota numeric, autor_avaliacoes integer, pagamento_ate numeric, comissao boolean, candidatura text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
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
               a.oficio, a.fotos, a.busca, a.atende, a.candidatura, a.contratante_confidencial,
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
           a.criado_em,
           case when a.contratante_confidencial and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, a.p_tipo) then null else a.autor_id end as autor_id,
           case when a.contratante_confidencial and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, a.p_tipo) then 'Empresa confidencial'
                when a.contratante_confidencial then a.p_nome || privado.aviso_da_confidencial(a.tipo, a.contratante_confidencial, a.autor_id, a.p_tipo)
                else a.p_nome end as autor_nome,
           a.p_tipo as autor_tipo,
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
  -- só nas ordens que precisam: a hora que vale (publicação ou última curtida, só de vaga) e os pontos;
  -- materializada, cada conta roda uma vez por anúncio (sem isso, a do "responde devagar" rodava duas: para
  -- ordenar e para a coluna)
  medidos as materialized (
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
$function$;

-- 4. O contato pela chave do número de WhatsApp (privado.chave_do_numero): a conta da conversa no Admin, a empresa do
--    número e o "parar" dos avisos acham o contato sem ler todos -----------------------------------------------------

create index if not exists contatos_chave_whatsapp_idx on public.contatos (privado.chave_do_numero(whatsapp));
analyze public.contatos;

select privado.migracao_aplicada('20280102120000_banco_mais_leve');
