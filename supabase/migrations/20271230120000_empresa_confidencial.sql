-- A vaga confidencial também para empresa e comércio (09/12/2026; Marcelo: "quero", depois da conversa com uma
-- consultoria que perguntou por "vaga sigilosa": a vaga de substituição, em que o funcionário só sai quando entra
-- outro, e o nome da empresa não pode aparecer). Até aqui, "Empresa confidencial" era só da agência (o cliente
-- escondido, a agência à mostra). Na vaga confidencial da empresa, quem procura vaga não fica sabendo quem contrata:
--
-- * na página da vaga, nas listas, no Descobrir, nos comentários e nas respostas: "Empresa confidencial", sem o logo,
--   sem o CNPJ e sem o identificador da conta (o autor_id volta nulo, para nada levar ao perfil);
-- * na candidatura, até o match: o mesmo (o nome aparece só para quem a empresa aceitar);
-- * quem segue a empresa não recebe o aviso da vaga (o aviso "Vaga nova no bairro" continua, sem quem publicou);
-- * a mensagem automática da candidatura troca {empresa} por "a empresa";
-- * a vaga não tem contato direto (o WhatsApp mostraria a empresa) nem candidatura no site da empresa;
-- * o lugar é só a região (já era assim: anuncios_endereco).
--
-- Quem publicou, a equipe dela e a moderação continuam vendo tudo.

-- a vaga confidencial de empresa ou comércio (na de agência, quem fica escondido é o cliente, não quem publicou)
create or replace function privado.vaga_confidencial(p_tipo text, p_confidencial boolean, p_autor_tipo text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_confidencial, false) and p_tipo = 'vaga' and coalesce(p_autor_tipo, 'agencia') not in ('agencia', 'pessoa')
$$;

-- para quem está vendo: a empresa fica escondida (não é quem publicou, a equipe dela nem a moderação)
create or replace function privado.empresa_oculta(p_tipo text, p_confidencial boolean, p_autor uuid, p_autor_tipo text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select privado.vaga_confidencial(p_tipo, p_confidencial, p_autor_tipo)
     and p_autor is distinct from (select public.conta_atual())
     and not coalesce((select public.eh_moderador()), false)
$$;

grant execute on function privado.vaga_confidencial(text, boolean, text) to anon, authenticated, service_role;
grant execute on function privado.empresa_oculta(text, boolean, uuid, text) to anon, authenticated, service_role;

-- empresa e comércio também marcam "Empresa confidencial" (sem contato direto e sem o site da vaga)
CREATE OR REPLACE FUNCTION public.anuncios_contratante()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  tipo_autor text;
begin
  new.contratante := nullif(btrim(regexp_replace(coalesce(new.contratante, ''), '\s+', ' ', 'g')), '');
  new.contratante_confidencial := coalesce(new.contratante_confidencial, false);
  select p.tipo into tipo_autor from public.perfis p where p.id = new.autor_id;
  if new.tipo <> 'vaga' or tipo_autor is null or tipo_autor = 'pessoa' then
    new.contratante := null;
    new.contratante_confidencial := false;
    return new;
  end if;
  -- empresa e comércio: quem contrata é quem publicou; o "Empresa confidencial" esconde o nome dela
  if tipo_autor <> 'agencia' then
    new.contratante := null;
    if new.contratante_confidencial then
      if new.candidatura = 'site' then
        raise exception 'Na vaga confidencial, a candidatura é pelo Publike: o site da vaga mostraria o nome da empresa.'
          using errcode = 'P0001', hint = 'link_candidatura';
      end if;
      -- o contato direto mostraria o WhatsApp da empresa antes de ela escolher
      new.contato_direto := false;
    end if;
    return new;
  end if;
  if new.contratante_confidencial then
    new.contratante := null;
  end if;
  if tg_op = 'INSERT' or new.contratante is distinct from old.contratante
     or new.contratante_confidencial is distinct from old.contratante_confidencial then
    if new.contratante is null and not new.contratante_confidencial then
      raise exception 'Diga para qual empresa é a vaga ou marque “Empresa confidencial”.'
        using errcode = 'P0001', hint = 'contratante';
    end if;
    if public.tem_contato(new.contratante) then
      raise exception 'Tire o telefone, e-mail ou link do nome da empresa.' using errcode = 'P0001', hint = 'contato_no_texto';
    end if;
  end if;
  return new;
end
$function$;

-- a vaga: sem o nome, o logo, o CNPJ e a conta de quem publicou (quem deu match já conhece a empresa)
CREATE OR REPLACE FUNCTION public.obter_anuncio(p_id uuid)
 RETURNS TABLE(id uuid, autor_id uuid, tipo text, titulo text, descricao text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, horario text, vagas smallint, cidade text, bairro text, lat double precision, lng double precision, status text, criado_em timestamp with time zone, atualizado_em timestamp with time zone, expira_em timestamp with time zone, autor_nome text, autor_tipo text, autor_foto text, autor_verificado boolean, autor_desde timestamp with time zone, minha_curtida text, minha_mensagem text, oficio text, fotos text[], atende text[], pede_curriculo boolean, contratante text, contratante_confidencial boolean, autor_cnpj text, cep text, endereco text, local_exato boolean, pagamento_ate numeric, comissao boolean, beneficios_lista text[], escolaridade_minima text, experiencia text, cnh text, jornada text, modelo text, pcd text, perguntas jsonb, beneficios_extras text[], horario_detalhe jsonb, minhas_respostas jsonb, contato_direto boolean, preenchida_em timestamp with time zone, prazo_dias smallint, ganhos_extras jsonb, candidatura text, link_candidatura text, estagio jsonb, afirmativa text, natureza_da_atividade text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
  select a.id, case when coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else a.autor_id end, a.tipo, a.titulo, a.descricao, a.categoria, a.regime,
         a.pagamento_valor, a.pagamento_unidade, a.beneficios, a.horario, a.vagas,
         a.cidade, a.bairro,
         round(st_y(a.local::geometry)::numeric, 5)::double precision,
         round(st_x(a.local::geometry)::numeric, 5)::double precision,
         a.status, a.criado_em, a.atualizado_em, a.expira_em,
         case when coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then 'Empresa confidencial' else p.nome end, p.tipo,
         case when coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else p.foto end, p.verificado, p.criado_em,
         c.status, c.mensagem,
         a.oficio, a.fotos, a.atende, a.pede_curriculo,
         a.contratante, a.contratante_confidencial, case when coalesce(c.status, '') not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo) then null else p.cnpj end,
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
           case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, a.p_tipo) then null else a.autor_id end as autor_id,
           case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, a.p_tipo) then 'Empresa confidencial' else a.p_nome end as autor_nome,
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
         a.criado_em, case when privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p.tipo) then null else a.autor_id end,
         case when privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p.tipo) then 'Empresa confidencial'
              when p.tipo = 'pessoa' then split_part(p.nome, ' ', 1) else p.nome end,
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

-- os comentários da vaga: a empresa responde como "Empresa confidencial"
CREATE OR REPLACE FUNCTION public.comentarios_da_vaga(p_anuncio uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  eu uuid := (select public.conta_atual());
  a record;
  v_itens jsonb;
begin
  select an.id, an.autor_id, an.tipo, an.status, an.preenchida_em, an.comentarios_ligados,
         privado.empresa_oculta(an.tipo, an.contratante_confidencial, an.autor_id, pa.tipo) as oculta
    into a from public.anuncios an join public.perfis pa on pa.id = an.autor_id where an.id = p_anuncio;
  if not found or a.tipo <> 'vaga' then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id,
           'resposta_a', c.resposta_a,
           'texto', c.texto,
           'status', c.status,
           'motivo', case when c.autor_id = eu then c.motivo end,
           'criado_em', c.criado_em,
           'editado_em', c.editado_em,
           'autor_id', case when a.oculta and c.autor_id = a.autor_id then null else c.autor_id end,
           'nome', case when a.oculta and c.autor_id = a.autor_id then 'Empresa confidencial'
                        else coalesce(privado.nome_no_comentario(c.autor_id), 'Conta do Publike') end,
           'tipo', p.tipo,
           'foto', case when a.oculta and c.autor_id = a.autor_id then null else p.foto end,
           'de_quem_publicou', c.autor_id = a.autor_id,
           'meu', eu is not null and c.autor_id = eu)
         order by c.criado_em), '[]'::jsonb)
    into v_itens
    from (select * from public.comentarios x
           where x.anuncio_id = p_anuncio
             and (x.status = 'no_ar'
                  or (eu is not null and x.autor_id = eu and x.status in ('revisao', 'retido', 'escondido'))
                  or (eu is not null and eu = a.autor_id and x.status = 'escondido'))
           order by x.criado_em
           limit 300) c
    join public.perfis p on p.id = c.autor_id;
  return jsonb_build_object(
    'ligados', a.comentarios_ligados,
    'aberta', a.status = 'ativo' and a.preenchida_em is null,
    'dono', eu is not null and eu = a.autor_id,
    'logado', eu is not null,
    'itens', v_itens);
end
$function$;

CREATE OR REPLACE FUNCTION public.comentarios_das_vagas(p_ids uuid[])
 RETURNS TABLE(anuncio_id uuid, comentarios bigint, ligados boolean, ultimo_nome text, ultimo_texto text, ultimo_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select an.id, c.total, an.comentarios_ligados, u.nome, u.texto, u.criado_em
    from public.anuncios an
    cross join lateral (
      select count(*) as total
        from public.comentarios x
       where x.anuncio_id = an.id and x.status = 'no_ar'
    ) c
    left join lateral (
      select case when y.autor_id = an.autor_id
                       and privado.empresa_oculta(an.tipo, an.contratante_confidencial, an.autor_id,
                                                  (select pa.tipo from public.perfis pa where pa.id = an.autor_id))
                  then 'Empresa confidencial'
                  else coalesce(privado.nome_no_comentario(y.autor_id), 'Conta do Publike') end as nome,
             left(regexp_replace(y.texto, '\s+', ' ', 'g'), 140) as texto,
             y.criado_em
        from public.comentarios y
       where y.anuncio_id = an.id and y.status = 'no_ar'
       order by y.criado_em desc
       limit 1
    ) u on true
   where an.id = any (p_ids[1:200]) and an.tipo = 'vaga'
$function$;

CREATE OR REPLACE FUNCTION public.respostas_recentes_das_vagas(p_ids uuid[])
 RETURNS TABLE(anuncio_id uuid, titulo text, empresa_id uuid, empresa_nome text, empresa_foto text, empresa_tipo text, pergunta_nome text, pergunta_texto text, resposta_texto text, quando timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select distinct on (r.anuncio_id)
         r.anuncio_id, a.titulo,
         case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, pa.tipo) then null else pa.id end,
         case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, pa.tipo) then 'Empresa confidencial' else pa.nome end,
         case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, pa.tipo) then null else pa.foto end, pa.tipo,
         coalesce(privado.nome_no_comentario(q.autor_id), 'Conta do Publike'),
         left(regexp_replace(q.texto, '\s+', ' ', 'g'), 200),
         left(regexp_replace(r.texto, '\s+', ' ', 'g'), 280),
         coalesce(r.publicado_em, r.criado_em)
    from public.comentarios r
    join public.comentarios q on q.id = r.resposta_a and q.status = 'no_ar'
    join public.anuncios a on a.id = r.anuncio_id and a.autor_id = r.autor_id and a.tipo = 'vaga' and a.status = 'ativo'
    join public.perfis pa on pa.id = a.autor_id
   where r.anuncio_id = any (p_ids[1:200])
     and r.status = 'no_ar'
     and q.autor_id <> r.autor_id
     and coalesce(r.publicado_em, r.criado_em) > now() - interval '7 days'
     and (pa.suspenso_ate is null or pa.suspenso_ate <= now())
   order by r.anuncio_id, coalesce(r.publicado_em, r.criado_em) desc
$function$;

-- as candidaturas de quem procura: a empresa aparece no match (e continua conhecida depois de um match desfeito)
CREATE OR REPLACE FUNCTION public.minhas_curtidas()
 RETURNS TABLE(anuncio_id uuid, titulo text, tipo text, categoria text, regime text, pagamento_valor numeric, pagamento_unidade text, beneficios text, cidade text, bairro text, anuncio_status text, expira_em timestamp with time zone, autor_id uuid, autor_nome text, autor_tipo text, autor_foto text, status text, mensagem text, curtido_em timestamp with time zone, respondida_em timestamp with time zone, autor_whatsapp text, autor_email text, so_chat boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.id, a.titulo, a.tipo, a.categoria, a.regime,
         a.pagamento_valor, a.pagamento_unidade, a.beneficios,
         a.cidade, a.bairro,
         case when a.status = 'ativo' and a.expira_em <= now() then 'expirado' else a.status end,
         a.expira_em,
         case when (c.status not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo)) then null else p.id end,
         case when (c.status not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo)) then 'Empresa confidencial' else p.nome end, p.tipo,
         case when (c.status not in ('match', 'desfeito') and privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, p.tipo)) then null else p.foto end,
         c.status, c.mensagem, c.criado_em, c.respondida_em,
         case when c.status = 'match' and a.status <> 'em_analise' and a.contato_por <> 'chat' then ct.whatsapp end,
         case when c.status = 'match' and a.status <> 'em_analise' and a.contato_por <> 'chat' then ct.email end,
         a.contato_por = 'chat'
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
    join public.perfis p on p.id = a.autor_id
    left join public.contatos ct on ct.perfil_id = p.id
   where c.perfil_id = (select auth.uid())
     and a.status <> 'removido'
     and (p.suspenso_ate is null or p.suspenso_ate <= now())
     and not (select public.minha_conta_suspensa())
   order by c.criado_em desc
$function$;

CREATE OR REPLACE FUNCTION public.contratacoes_recentes(p_empresa uuid DEFAULT NULL::uuid, p_pessoa uuid DEFAULT NULL::uuid, p_limite integer DEFAULT 12)
 RETURNS TABLE(anuncio_id uuid, titulo text, pessoa_id uuid, pessoa_nome text, empresa_id uuid, empresa_nome text, bairro text, cidade text, publicado_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select a.id, a.titulo, pe.id,
         split_part(btrim(pe.nome), ' ', 1)
           || case when position(' ' in btrim(pe.nome)) > 0
                   then ' ' || left(split_part(btrim(pe.nome), ' ', array_length(regexp_split_to_array(btrim(pe.nome), '\s+'), 1)), 1) || '.'
                   else '' end,
         case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, em.tipo) then null else em.id end,
         case when privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, em.tipo) then 'Empresa confidencial' else em.nome end, a.bairro, a.cidade, c.publicado_em
    from public.contratacoes_publicas c
    join public.anuncios a on a.id = c.anuncio_id
    join public.perfis pe on pe.id = c.perfil_id
    join public.perfis em on em.id = a.autor_id
   where c.ok_empresa and c.ok_pessoa
     -- no perfil da empresa, a contratação da vaga confidencial não aparece
     and (p_empresa is null or (a.autor_id = p_empresa and not privado.empresa_oculta(a.tipo, a.contratante_confidencial, a.autor_id, em.tipo)))
     and (p_pessoa is null or c.perfil_id = p_pessoa)
     and (pe.suspenso_ate is null or pe.suspenso_ate <= now())
     and (em.suspenso_ate is null or em.suspenso_ate <= now())
   order by c.publicado_em desc
   limit least(greatest(coalesce(p_limite, 12), 1), 50)
$function$;

-- "Vagas que combinam com você": sem o nome
CREATE OR REPLACE FUNCTION public.servidor_combinam_vagas(p_chave text, p_dias integer DEFAULT 7)
 RETURNS TABLE(id uuid, autor_id uuid, autor_nome text, titulo text, descricao text, escolaridade_minima text, experiencia text, cnh text, cidade text, bairro text, jornada text, horario_detalhe jsonb, horario text, criado_em timestamp with time zone, regime text, estagio jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform privado.exigir_servidor(p_chave);
  return query
  select a.id, a.autor_id,
         case when privado.vaga_confidencial(a.tipo, a.contratante_confidencial, p.tipo) then 'Empresa confidencial' else p.nome end,
         a.titulo, a.descricao, a.escolaridade_minima, a.experiencia, a.cnh, a.cidade,
         a.bairro, a.jornada, to_jsonb(a.horario_detalhe), a.horario, a.criado_em, a.regime, a.estagio
    from public.anuncios a
    join public.perfis p on p.id = a.autor_id
   where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
     and a.criado_em > now() - make_interval(days => least(greatest(coalesce(p_dias, 7), 1), 90))
     and not coalesce(p.suspenso_ate > now(), false)
   order by a.criado_em desc
   limit 800;
end
$function$;

-- a mensagem automática da candidatura: {empresa} vira "a empresa"
CREATE OR REPLACE FUNCTION privado.automacao_ao_curtir()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  x public.automacoes_vaga;
  a public.anuncios;
  v_nome text;
begin
  select * into x from public.automacoes_vaga y where y.anuncio_id = new.anuncio_id;
  if not found then
    return null;
  end if;
  select * into a from public.anuncios z where z.id = new.anuncio_id;
  if a.tipo <> 'vaga' then
    return null;
  end if;
  if new.status = 'pendente' and privado.dispensa_eliminado(new.anuncio_id, new.respostas) then
    -- o gatilho curtidas_retorno põe o retorno na espera de 15 minutos, como no "Dispensar"
    update public.curtidas set status = 'dispensada', respondida_em = now()
     where anuncio_id = new.anuncio_id and perfil_id = new.perfil_id and status = 'pendente';
    insert into privado.automacoes_feitas (anuncio_id, perfil_id, regra)
    values (new.anuncio_id, new.perfil_id, 'dispensar')
    on conflict do nothing;
    return null;
  end if;
  if x.recado is not null and new.status in ('pendente', 'match') then
    insert into privado.automacoes_feitas (anuncio_id, perfil_id, regra)
    values (new.anuncio_id, new.perfil_id, 'recado')
    on conflict do nothing;
    if found then
      select p.nome into v_nome from public.perfis p where p.id = new.perfil_id;
      insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
      values (new.perfil_id, 'candidatura_recebida', a.id, a.autor_id,
              left(replace(replace(replace(x.recado,
                     '{nome}', coalesce(nullif(split_part(v_nome, ' ', 1), ''), 'tudo bem')),
                     '{vaga}', a.titulo),
                     '{empresa}', coalesce((select case when privado.vaga_confidencial(a.tipo, a.contratante_confidencial, e.tipo)
                                                        then null else e.nome end
                                              from public.perfis e where e.id = a.autor_id), 'a empresa')),
                   300));
    end if;
  end if;
  return null;
end
$function$;

-- quem segue a empresa não recebe o aviso da vaga confidencial
CREATE OR REPLACE FUNCTION privado.avisar_quem_segue()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_autor text;
  v_lugar text;
  v_oculta boolean;
begin
  if new.status <> 'ativo' or (tg_op = 'UPDATE' and old.status = 'ativo') then
    return null;
  end if;
  -- só a primeira vez que entra no ar (pausar e reativar não avisa de novo)
  insert into privado.avisos_seguindo (anuncio_id) values (new.id) on conflict do nothing;
  if not found then
    return null;
  end if;
  select p.nome, privado.vaga_confidencial(new.tipo, new.contratante_confidencial, p.tipo)
    into v_autor, v_oculta from public.perfis p where p.id = new.autor_id;
  v_lugar := coalesce(nullif(btrim(coalesce(new.bairro, '')), ''), new.cidade);

  insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
  select q.perfil_id, 'seguindo', new.id, case when v_oculta then null else new.autor_id end,
         case when q.por_perfil
              then coalesce(v_autor, 'Quem você segue') || ' publicou '
                   || case when new.tipo = 'servico' then 'um serviço' else 'uma vaga' end
                   || ': “' || new.titulo || '”.'
              else case when new.tipo = 'servico' then 'Serviço novo em ' else 'Vaga nova em ' end
                   || v_lugar || ': “' || new.titulo || '”.'
         end
    from (
      select distinct on (s.perfil_id) s.perfil_id, s.alvo_perfil is not null as por_perfil
        from public.seguindo s
       where s.perfil_id <> new.autor_id
         -- vaga confidencial: quem segue a empresa não fica sabendo (quem segue o bairro, sim, sem o nome)
         and ((s.alvo_perfil = new.autor_id and not coalesce(v_oculta, false))
              or (s.alvo_perfil is null and s.cidade = new.cidade
                  and s.bairro_chave = public.chave_bairro(coalesce(new.bairro, ''))))
       order by s.perfil_id, (s.alvo_perfil is not null) desc
    ) q
   -- no máximo 5 avisos destes por pessoa por dia: seguir não pode virar spam
   where (select count(*) from public.notificacoes n
           where n.destinatario_id = q.perfil_id and n.tipo = 'seguindo'
             and n.criado_em > now() - interval '24 hours') < 5
     and not exists (select 1 from public.bloqueios b
                      where (b.perfil_id = q.perfil_id and b.bloqueado_id = new.autor_id)
                         or (b.perfil_id = new.autor_id and b.bloqueado_id = q.perfil_id));
  return null;
end
$function$;

CREATE OR REPLACE FUNCTION privado.avisar_buscas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_lugar text;
begin
  if new.tipo <> 'vaga' or new.status <> 'ativo' or (tg_op = 'UPDATE' and old.status = 'ativo') then
    return null;
  end if;
  -- só a primeira vez que entra no ar (pausar e reativar não avisa de novo)
  insert into privado.avisos_busca (anuncio_id) values (new.id) on conflict do nothing;
  if not found then
    return null;
  end if;
  v_lugar := coalesce(nullif(btrim(coalesce(new.bairro, '')), ''), new.cidade);

  insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto)
  select q.perfil_id, 'busca', new.id,
         case when privado.vaga_confidencial(new.tipo, new.contratante_confidencial,
                                             (select p.tipo from public.perfis p where p.id = new.autor_id))
              then null else new.autor_id end,
         'Vaga nova na sua busca ' || q.rotulo || ': “' || new.titulo || '”, em ' || v_lugar || '.'
    from (
      select distinct on (b.perfil_id) b.perfil_id, b.rotulo
        from public.buscas_salvas b
        -- só quem procura trabalho (conta de pessoa): empresa, comércio e agência não seguem vagas dos outros
        join public.perfis pb on pb.id = b.perfil_id and pb.tipo = 'pessoa'
       where b.perfil_id <> new.autor_id
         and extensions.st_dwithin(new.local,
                                   extensions.st_setsrid(extensions.st_makepoint(b.lng, b.lat), 4326)::extensions.geography,
                                   b.raio_km * 1000)
         and (b.categoria is null or b.categoria = new.categoria)
         and (b.regime is null or b.regime = new.regime)
         and (b.texto is null
              or new.busca @@ websearch_to_tsquery('portuguese'::regconfig, public.sem_acento(b.texto))
              or public.sem_acento(new.titulo) ilike '%' || public.sem_acento(b.texto) || '%')
         and privado.vaga_no_turno(new, b.turno)
       order by b.perfil_id, b.id
    ) q
   -- no máximo 5 avisos destes por pessoa por dia
   where (select count(*) from public.notificacoes n
           where n.destinatario_id = q.perfil_id and n.tipo = 'busca'
             and n.criado_em > now() - interval '24 hours') < 5
     and not exists (select 1 from public.bloqueios b
                      where (b.perfil_id = q.perfil_id and b.bloqueado_id = new.autor_id)
                         or (b.perfil_id = new.autor_id and b.bloqueado_id = q.perfil_id));
  return null;
end
$function$;

-- as avaliações do processo seletivo, no perfil da empresa: a da vaga confidencial sem o título e sem o link
CREATE OR REPLACE FUNCTION public.avaliacoes_do_processo(p_empresa uuid, p_limite integer DEFAULT 50)
 RETURNS TABLE(id bigint, nota smallint, comentario text, titulo_servico text, anuncio_id uuid, criado_em timestamp with time zone, autor_nome text, autor_foto text, resposta text, respondida_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select v.id, v.nota, v.comentario,
         case when privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p_emp.tipo) then 'Vaga confidencial' else v.titulo_servico end,
         case when privado.empresa_oculta('vaga', a.contratante_confidencial, a.autor_id, p_emp.tipo) then null else v.anuncio_id end, v.criado_em,
         'Quem se candidatou'::text, null::text,
         case when v.resposta_status = 'publicada' then v.resposta end,
         case when v.resposta_status = 'publicada' then v.respondida_em end
    from public.avaliacoes v
    join public.perfis p on p.id = v.autor_id
    left join public.anuncios a on a.id = v.anuncio_id
    left join public.perfis p_emp on p_emp.id = a.autor_id
   where v.profissional_id = p_empresa and v.status = 'publicada' and v.tipo = 'processo'
     and (p.suspenso_ate is null or p.suspenso_ate <= now())
   order by v.criado_em desc
   limit least(greatest(coalesce(p_limite, 50), 1), 200)
$function$;

select privado.migracao_aplicada('20271230120000_empresa_confidencial');
