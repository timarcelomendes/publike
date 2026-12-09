-- A equipe vê a vaga confidencial marcada (09/12/2026; Marcelo, ao ver a vaga da Real4U com o nome: "sim" para
-- "Real4U Contabilidade · confidencial (só a equipe vê o nome)", que ficou "Real4U Contabilidade (confidencial: só a
-- equipe vê o nome)": o " · " já separa o responsável da conta, e as iniciais saíam do aviso). As duas contas da
-- moderação (a dele e a do Publike)
-- veem o nome real nas telas públicas, de propósito, e por isso a vaga parecia vazar. Agora, para a moderação (que não
-- é quem publicou), o nome vem com o aviso; quem procura vaga continua vendo "Empresa confidencial", e quem publicou,
-- o nome dela, como antes.
--
-- E a máscara (migração 20271230120000) só é calculada nas vagas marcadas: antes, as duas chamadas por linha custavam
-- uns 23 ms na busca (178 vagas no ar); com o "a.contratante_confidencial and" na frente, a vaga comum não chama nada.

-- o aviso depois do nome, para a moderação que vê a vaga confidencial de outra conta ('' nos outros casos)
create or replace function privado.aviso_da_confidencial(p_tipo text, p_confidencial boolean, p_autor uuid,
                                                          p_autor_tipo text)
returns text
language sql
stable
set search_path = ''
as $$
  select case
           when privado.vaga_confidencial(p_tipo, p_confidencial, p_autor_tipo)
                and p_autor is distinct from (select public.conta_atual())
                and coalesce((select public.eh_moderador()), false)
             then ' (confidencial: só a equipe vê o nome)'
           else ''
         end
$$;

grant execute on function privado.aviso_da_confidencial(text, boolean, uuid, text) to anon, authenticated, service_role;

-- a vaga: a máscara só nas marcadas, e o aviso para a moderação
CREATE OR REPLACE FUNCTION public.obter_anuncio(p_id uuid)
 RETURNS TABLE(id uuid, autor_id uuid, tipo text, titulo text, descricao text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text, bairro text, lat double precision, lng double precision, status text, criado_em timestamp with time zone, atualizado_em timestamp with time zone, expira_em timestamp with time zone, autor_nome text, autor_tipo text, autor_foto text, autor_verificado boolean, autor_desde timestamp with time zone, minha_curtida text, minha_mensagem text, oficio text, fotos text[], atende text[], pede_curriculo boolean, contratante text, contratante_confidencial boolean, autor_cnpj text, cep text, endereco text, local_exato boolean, pagamento_ate numeric, comissao boolean, beneficios_lista text[], escolaridade_minima text, experiencia text, cnh text, jornada text, modelo text, pcd text, perguntas jsonb, beneficios_extras text[], horario_detalhe jsonb, minhas_respostas jsonb, contato_direto boolean, preenchida_em timestamp with time zone, prazo_dias smallint, ganhos_extras jsonb, candidatura text, link_candidatura text, estagio jsonb, afirmativa text, natureza_da_atividade text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
  select a.id, case when a.contratante_confidencial and coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else a.autor_id end, a.tipo, a.titulo, a.descricao, a.categoria, a.regime,
         a.pagamento_valor, a.pagamento_unidade, a.beneficios, a.horario, a.vagas,
         a.cidade, a.bairro,
         round(st_y(a.local::geometry)::numeric, 5)::double precision,
         round(st_x(a.local::geometry)::numeric, 5)::double precision,
         a.status, a.criado_em, a.atualizado_em, a.expira_em,
         case when a.contratante_confidencial and coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then 'Empresa confidencial'
              when a.contratante_confidencial then p.nome || privado.aviso_da_confidencial(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo)
              else p.nome end, p.tipo,
         case when a.contratante_confidencial and coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else p.foto end, p.verificado, p.criado_em,
         c.status, c.mensagem,
         a.oficio, a.fotos, a.atende, a.pede_curriculo,
         a.contratante, a.contratante_confidencial, case when a.contratante_confidencial and coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else p.cnpj end,
         a.cep, a.endereco, a.local_exato,
         a.pagamento_ate, a.comissao, a.beneficios_lista, a.escolaridade_minima, a.experiencia, a.cnh,
         a.jornada, a.modelo, a.pcd,
         a.perguntas, a.beneficios_extras, a.horario_detalhe, c.respostas, a.contato_direto,
         a.preenchida_em, a.prazo_dias, a.ganhos_extras, a.candidatura, a.link_candidatura, a.estagio,
         a.afirmativa, a.natureza_da_atividade
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
    left join public.curtidas c on c.anuncio_id = a.id and c.perfil_id = auth.uid()
   where a.id = p_id
$function$;

-- as listas e o mapa: idem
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
$function$;

-- o Descobrir: idem
CREATE OR REPLACE FUNCTION public.vagas_para_descobrir(p_limite integer DEFAULT 300)
 RETURNS TABLE(id uuid, titulo text, descricao text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text, bairro text, lat double precision, lng double precision, criado_em timestamp with time zone, autor_id uuid, autor_nome text, autor_tipo text, autor_verificado boolean, contratante text, contratante_confidencial boolean, pede_curriculo boolean, curtidas_7d integer, salvas_7d integer, minha_curtida text, salva boolean, dispensada boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.id, a.titulo, left(a.descricao, 600), a.categoria, a.regime, a.pagamento_valor, a.pagamento_unidade,
         a.beneficios, a.horario, a.vagas, a.cidade, a.bairro,
         round(extensions.st_y(a.local::extensions.geometry)::numeric, 5)::double precision,
         round(extensions.st_x(a.local::extensions.geometry)::numeric, 5)::double precision,
         a.criado_em, case when a.contratante_confidencial and privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p.tipo) then null else a.autor_id end,
         case when a.contratante_confidencial and privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p.tipo) then 'Empresa confidencial'
              when p.tipo = 'pessoa' then split_part(p.nome, ' ', 1)
              when a.contratante_confidencial then p.nome || privado.aviso_da_confidencial('vaga', a.contratante_confidencial, a.autor_id, p.tipo)
              else p.nome end,
         p.tipo, p.verificado, a.contratante, a.contratante_confidencial, a.pede_curriculo,
         (select count(*) from public.curtidas c where c.anuncio_id = a.id and c.criado_em > now() - interval '7 days')::integer,
         (select count(*) from public.salvas s where s.anuncio_id = a.id and s.criado_em > now() - interval '7 days')::integer,
         (select c.status from public.curtidas c where c.anuncio_id = a.id and c.perfil_id = (select auth.uid())),
         exists (select 1 from public.salvas s where s.anuncio_id = a.id and s.perfil_id = (select auth.uid())),
         exists (select 1 from public.dispensas d where d.anuncio_id = a.id and d.perfil_id = (select auth.uid())
                    and d.criado_em > now() - interval '30 days')
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
   where a.tipo = 'vaga'
     and a.status = 'ativo'
     and a.candidatura = 'publike'
     and a.expira_em > now()
     and (p.suspenso_ate is null or p.suspenso_ate <= now())
     and a.autor_id is distinct from (select auth.uid())
     and ((select auth.uid()) is null or not privado.ha_bloqueio((select auth.uid()), a.autor_id))
   order by a.criado_em desc
   limit least(greatest(coalesce(p_limite, 300), 1), 500)
$function$;

select privado.migracao_aplicada('20271231120000_confidencial_para_a_equipe');
