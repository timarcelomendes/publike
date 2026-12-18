-- A cozinha passa pelo freio (18/12/2026, Marcelo: "habilitar a notificação pelo whatsapp de vagas para a área de
-- cozinha, abrir essa exceção, para encontrar gente rápido pra Crescere"). Com o freio puxado, o aviso de fora das 24
-- horas (pelo modelo) continua saindo para a vaga de cozinha (cozinheiro, auxiliar de cozinha, churrasqueiro, chapeiro,
-- pizzaiolo, copeiro, confeiteiro, sushiman), só com a nota do número Alta (verde) e com as mesmas travas: quem
-- procurou nos últimos 7 dias, a até 15 km, a vaga de conta que responde, um por pessoa por dia, das 8h às 20h, dentro
-- do teto do dia. As outras áreas continuam paradas até o Religar.
-- Só até o fim de 19/12/2026 e só enquanto a vaga tem até 10 candidatos (Marcelo: "quero que ela expire amanhã ao
-- final do dia ou se cada vaga tiver mais de 10 candidatos"). Depois, a cozinha volta a esperar o Religar.
-- Rode depois de 20280128120000_aviso_pelo_modelo_com_travas.sql. Pode rodar de novo.

create or replace function public.servidor_avisos_de_vaga_para_mandar(p_chave text, p_limite integer default 30,
                                                                       p_agora boolean default false)
returns table (conversa text, numero text, nome text, anuncio_id uuid, titulo text, funcao text, bairro text,
               cidade text, outras integer, na_janela boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  cfg privado.config_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  v_hoje integer;
  v_freado boolean;
  v_modelo_hoje integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_whatsapp c where c.id;
  if not found or not cfg.ativo or 'aviso_de_vaga' = any (cfg.tipos_desligados) then
    return;
  end if;
  -- das 8h às 20h
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return;
  end if;
  -- o freio (migração 20271006120000): PARAR ou recusa de muita gente, ou a nota do número fora do verde
  -- freado, sai só o aviso de dentro das 24 horas, e só com a nota Alta ou Média (16/12/2026); a cozinha, também pelo
  -- modelo, com a nota Alta, até o fim de 19/12/2026 (18/12/2026)
  v_freado := privado.avisos_de_vaga_freados();
  if v_freado and coalesce(cfg.numero_qualidade, '') not in ('GREEN', 'YELLOW') then
    return;
  end if;
  select count(*) into v_hoje from privado.whatsapp_avisos_de_vaga a
   where a.falhou is null and a.origem = 'aviso'
     and a.mandado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo';
  if v_hoje >= cfg.avisos_vaga_por_dia then
    return;
  end if;
  -- os de fora das 24 horas (pelo modelo) que saíram hoje: no máximo 50 por dia (17/12/2026)
  select count(*) into v_modelo_hoje from privado.whatsapp_avisos_de_vaga a
   where a.falhou is null and a.origem = 'aviso' and a.pelo_modelo
     and a.mandado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo';
  -- uma rodada a cada 5 minutos (o p_agora, dos testes, não espera)
  if not coalesce(p_agora, false) then
    insert into privado.avisos_de_vaga_rodada as r (id, em) values (true, now())
    on conflict (id) do update set em = now() where r.em < now() - interval '4 minutes 30 seconds';
    if not found then
      return;
    end if;
  end if;
  return query
  -- quem disse PARAR para os avisos das contas (o número sem o nono dígito, uma vez só)
  with paradas as materialized (
    select distinct privado.chave_do_numero(w.numero) as chave
      from privado.whatsapp_permissoes w where w.cancelado_em is not null
  ),
  -- as conversas que podem receber agora
  elegiveis as materialized (
    select cv.chave, cv.numero, cv.nome, cv.ultima_da_pessoa_em
      from privado.whatsapp_conversas cv
     where cv.avisos_parados_em is null
       and cv.perfil is distinct from 'contratar'
       and cv.situacao = 'robo'
       -- a conversa que andou há pouco não é interrompida
       and cv.ultima_em < now() - interval '2 hours'
       -- o modo de teste: só os números da lista
       and (cfg.para_todos or privado.chave_do_numero(cv.numero) = any (
              select privado.chave_do_numero(t) from unnest(cfg.numeros_teste) t))
       and not exists (select 1 from paradas pa where pa.chave = cv.chave)
       -- com busca nos últimos 30 dias
       and exists (select 1 from privado.whatsapp_procuras p
                    where p.conversa = cv.chave and p.procurada_em > now() - interval '30 days')
       -- um aviso por dia (o que a Meta recusou também conta: tenta amanhã)
       and not exists (select 1 from privado.whatsapp_avisos_de_vaga x
                        where x.conversa = cv.chave and x.mandado_em > now() - interval '20 hours')
  ),
  -- as buscas dos últimos 30 dias dessas conversas, com as raízes das palavras da função
  buscas as materialized (
    select p.conversa, e.numero, e.nome, e.ultima_da_pessoa_em, p.funcao,
           lower(public.sem_acento(p.cidade)) as cidade_norma,
           p.lat, p.lng, p.procurada_em, privado.raizes_da_funcao(p.funcao) as raizes
      from privado.whatsapp_procuras p
      join elegiveis e on e.chave = p.conversa
     where p.procurada_em > now() - interval '30 days'
  ),
  -- as vagas no ar publicadas nos últimos 3 dias, com o título e a cidade sem acento e o ponto em graus
  novas as materialized (
    select a.id, a.autor_id, a.titulo, a.bairro, a.cidade, a.criado_em, lower(public.sem_acento(a.titulo)) as t,
           lower(public.sem_acento(a.cidade)) as cidade_norma,
           case when a.local is not null then extensions.st_y(a.local::extensions.geometry) end as lat,
           case when a.local is not null then extensions.st_x(a.local::extensions.geometry) end as lng
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null
       and a.criado_em > now() - interval '3 days'
  ),
  -- quem quase não responde (a mesma régua do "Para você", src/lib/relevancia.ts, pontosDeResposta): a vaga dessa
  -- conta não vai pelo modelo, para quem está fora das 24 horas (17/12/2026)
  nao_respondem as materialized (
    select r.autor_id
      from public.resposta_de_quem_publica((select array_agg(distinct n.autor_id) from novas n)) r
     where (coalesce(r.automaticas, 0) >= 0.5 and r.te_respostas >= 20 and r.te_taxa < 0.3)
        or (coalesce(r.automaticas, 0) < 0.5 and r.taxa < 0.3)
  ),
  -- as funções procuradas (as raízes), uma vez cada
  funcoes as materialized (
    select distinct b.raizes from buscas b where cardinality(b.raizes) > 0
  ),
  -- a vaga é da função (privado.titulo_da_funcao, pelas raízes): uma vez por função, e não por busca
  casam as materialized (
    select f.raizes, n.id, n.autor_id, n.titulo, n.bairro, n.cidade, n.criado_em, n.cidade_norma, n.lat, n.lng
      from funcoes f
      cross join novas n
     where position(f.raizes[1] in n.t) > 0
       and not exists (select 1 from unnest(f.raizes) x where position(x in n.t) = 0)
  ),
  -- publicada depois da busca e perto: a até 30 km do ponto da busca (a conta plana, em km, que basta para 30 km); sem
  -- o ponto, na mesma cidade; sem lugar nenhum, qualquer uma
  candidatas as materialized (
    select b.conversa, b.numero, b.nome, b.ultima_da_pessoa_em, b.funcao, c.id, c.titulo, c.bairro, c.cidade,
           c.criado_em,
           case when b.lat is not null and c.lat is not null
                then 111.32 * sqrt(power(c.lat - b.lat, 2) + power((c.lng - b.lng) * cos(radians(b.lat)), 2)) end
             as distancia
      from buscas b
      join casam c on c.raizes = b.raizes
     where c.criado_em > b.procurada_em
       and case when b.lat is not null and c.lat is not null
                then abs(c.lat - b.lat) < 0.3
                     and 111.32 * sqrt(power(c.lat - b.lat, 2) + power((c.lng - b.lng) * cos(radians(b.lat)), 2)) <= 30
                when b.cidade_norma is not null and c.cidade_norma is not null
                then b.cidade_norma = c.cidade_norma
                else true end
       -- fora das 24 horas (pelo modelo, 17/12/2026): só quem procurou nos últimos 7 dias, a até 15 km, e a vaga de
       -- quem responde
       and (coalesce(b.ultima_da_pessoa_em > now() - interval '23 hours', false)
            or (b.procurada_em > now() - interval '7 days'
                and not exists (select 1 from nao_respondem nr where nr.autor_id = c.autor_id)
                and (b.lat is null or c.lat is null
                     or 111.32 * sqrt(power(c.lat - b.lat, 2)
                                      + power((c.lng - b.lng) * cos(radians(b.lat)), 2)) <= 15)))
  ),
  -- as vagas que já foram para cada conversa (uma vez por conversa), uma por linha
  foram as materialized (
    select c.chave, f.codigo
      from (select distinct x.conversa as chave from candidatas x) c
      cross join lateral unnest(privado.vagas_da_conversa(c.chave)) as f(codigo)
  ),
  -- uma linha por vaga (a vaga pode servir a duas funções procuradas)
  livres as (
    select distinct on (x.conversa, x.id) x.*
      from candidatas x
     where not exists (select 1 from foram f where f.chave = x.conversa and f.codigo = left(x.id::text, 8))
     order by x.conversa, x.id, x.distancia nulls last
  ),
  -- a mais perto (e a mais nova) de cada conversa; `mais`, as outras dela
  uma as (
    select distinct on (l.conversa) l.*, (count(*) over (partition by l.conversa))::integer - 1 as mais
      from livres l
     order by l.conversa, l.distancia nulls last, l.criado_em desc
  )
  select u.conversa, u.numero, u.nome, u.id, u.titulo, u.funcao, u.bairro, u.cidade, u.mais, u.janela
    from (select x.*, coalesce(x.ultima_da_pessoa_em > now() - interval '23 hours', false) as janela,
                 row_number() over (partition by coalesce(x.ultima_da_pessoa_em > now() - interval '23 hours', false)
                                    order by x.criado_em desc) as ordem
            from uma x) u
   where (not v_freado or u.janela
          -- a cozinha passa pelo freio, com a nota Alta, até o fim de 19/12/2026, e a vaga com até 10 candidatos
          or (cfg.numero_qualidade = 'GREEN'
              and now() < timestamp '2026-12-20 00:00' at time zone 'America/Sao_Paulo'
              and lower(public.sem_acento(u.titulo))
                  ~ '(cozinh|churrasq|chapeir|pizzai|copeir|confeit|sushi)'
              and (select count(*) from public.curtidas ct
                    where ct.anuncio_id = u.id and ct.desfeito_em is null) <= 10))
     and (u.janela or u.ordem <= greatest(50 - v_modelo_hoje, 0))
   order by u.criado_em desc
   limit greatest(least(coalesce(p_limite, 30), 100, cfg.avisos_vaga_por_dia - v_hoje), 0);
end
$$;

select privado.migracao_aplicada('20280129120000_aviso_de_cozinha_com_o_freio');
