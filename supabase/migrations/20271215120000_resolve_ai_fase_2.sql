-- Resolve aí, fase 2: espalhar (06/12/2026; claude/plano-desafio-resolve-ai.md; Marcelo: "implemente a fase 2").
-- - As Referências: quem tem 2 anos ou mais na função, pelo currículo, tem o voto que vale o dobro e pode deixar uma
--   dica para quem respondeu (a IA revisa antes de aparecer; a dica é só para a pessoa, sem o nome de quem escreveu).
-- - O consentimento para as redes: a pessoa deixa usar a resposta, sem o nome, no post #QuemVocêContrataria (e diz
--   que tem 18 anos ou mais). O Admin monta o post com essas respostas.
-- - A liga das cidades: a média e as respostas de cada cidade na semana, só com 3 respostas ou mais (ninguém aparece
--   sozinho).
-- Depende da 20271214120000 (a fase 1).

-- 1. As colunas novas ----------------------------------------------------------------------------------------------

alter table privado.desafio_respostas add column if not exists pode_nas_redes boolean not null default false;
-- o voto de uma Referência pesa 2 (aparições e vitórias contam o peso)
alter table privado.desafio_votos add column if not exists peso smallint not null default 1 check (peso in (1, 2));

-- a dica de uma Referência para quem respondeu (uma por resposta e por Referência)
create table if not exists privado.desafio_dicas (
  id uuid primary key default gen_random_uuid(),
  resposta_id uuid not null references privado.desafio_respostas (id) on delete cascade,
  autor_id uuid not null references public.perfis (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 10 and 280),
  -- pendente até a IA revisar; retida fica para a equipe olhar
  estado text not null default 'pendente' check (estado in ('pendente', 'publicada', 'retida')),
  motivo text,
  criada_em timestamptz not null default now(),
  unique (resposta_id, autor_id)
);
create index if not exists desafio_dicas_estado on privado.desafio_dicas (estado, criada_em);
alter table privado.desafio_dicas enable row level security;

-- 2. As Referências -------------------------------------------------------------------------------------------------

-- A função do desafio de um cargo do currículo (a mesma regra de funcaoDaVaga, em src/lib/desafio.ts).
create or replace function privado.desafio_funcao_do_cargo(p_cargo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when t ~ '(departamento pessoal|\mdp\M|fiscal|folha de pagamento|auxiliar contabil|assistente contabil|contab)' then 'dp'
    when t ~ '(cozinh|chapeir|pizzai|confeit|padeir|salgadeir|churrasqu|sushi|copeir|merendeir)' then 'cozinha'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

-- Os meses de experiência de cada função no currículo da pessoa (a conta dos meses de privado.meses_de_experiencia).
create or replace function privado.desafio_meses_por_funcao(p_perfil uuid)
returns table (funcao text, meses integer)
language sql
stable
set search_path = ''
as $$
  select f.funcao, privado.meses_de_experiencia(jsonb_agg(f.e))
    from (select privado.desafio_funcao_do_cargo(e ->> 'cargo') as funcao, e
            from public.curriculos c, jsonb_array_elements(coalesce(c.experiencias, '[]'::jsonb)) e
           where c.perfil_id = p_perfil and jsonb_typeof(c.experiencias) = 'array') f
   where f.funcao is not null
   group by f.funcao
$$;

-- Referência na função: 24 meses ou mais.
create or replace function privado.desafio_eh_referencia(p_perfil uuid, p_funcao text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select m.meses >= 24 from privado.desafio_meses_por_funcao(p_perfil) m where m.funcao = p_funcao), false)
$$;

-- As funções em que quem entrou é Referência (o selo e o "seu voto vale o dobro").
create or replace function public.desafio_minhas_referencias()
returns table (funcao text, meses integer)
language sql
stable
security definer
set search_path = ''
as $$
  select m.funcao, m.meses from privado.desafio_meses_por_funcao((select auth.uid())) m where m.meses >= 24
$$;
revoke all on function public.desafio_minhas_referencias() from public, anon;
grant execute on function public.desafio_minhas_referencias() to authenticated;

-- As Referências de cada pessoa (o selo nas listas e no currículo; públicas, como os meses de experiência em Talentos).
create or replace function public.desafio_referencias(p_perfis uuid[])
returns table (perfil_id uuid, funcao text, meses integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, m.funcao, m.meses
    from unnest((coalesce(p_perfis, '{}'::uuid[]))[1:200]) p(id)
    cross join lateral privado.desafio_meses_por_funcao(p.id) m
   where m.meses >= 24
     and exists (select 1 from public.perfis x where x.id = p.id and x.tipo = 'pessoa')
$$;
revoke all on function public.desafio_referencias(uuid[]) from public;
grant execute on function public.desafio_referencias(uuid[]) to anon, authenticated;

-- 3. O voto com peso ------------------------------------------------------------------------------------------------

create or replace function public.desafio_votar(p_a uuid, p_b uuid, p_escolhida uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_semana date := privado.desafio_semana_atual();
  v_menor uuid := least(p_a, p_b);
  v_maior uuid := greatest(p_a, p_b);
  ra privado.desafio_respostas;
  rb privado.desafio_respostas;
  v_ia privado.desafio_respostas;
  v_feitos integer;
  v_funcao text;
  v_peso smallint := 1;
begin
  if v_eu is null then
    raise exception 'Entre para votar.' using errcode = '42501';
  end if;
  if p_escolhida is distinct from p_a and p_escolhida is distinct from p_b then
    raise exception 'Escolha uma das duas respostas.' using errcode = '22023';
  end if;
  select * into ra from privado.desafio_respostas where id = v_menor;
  select * into rb from privado.desafio_respostas where id = v_maior;
  if ra.id is null or rb.id is null or ra.situacao_id <> rb.situacao_id or ra.semana <> v_semana
     or ra.perfil_id = v_eu or rb.perfil_id = v_eu then
    raise exception 'Este duelo não vale.' using errcode = '22023';
  end if;
  select count(*) into v_feitos from privado.desafio_votos v where v.perfil_id = v_eu and v.semana = v_semana;
  if v_feitos >= 5 then
    raise exception 'Você já votou nos 5 duelos desta semana.' using errcode = 'P0001';
  end if;
  select s.funcao into v_funcao from privado.desafio_situacoes s where s.id = ra.situacao_id;
  if privado.desafio_eh_referencia(v_eu, v_funcao) then
    v_peso := 2;
  end if;
  insert into privado.desafio_votos (perfil_id, situacao_id, semana, resposta_a, resposta_b, escolhida, peso)
  values (v_eu, ra.situacao_id, v_semana, v_menor, v_maior, p_escolhida, v_peso)
  on conflict do nothing;
  if found then
    update privado.desafio_respostas set aparicoes = aparicoes + v_peso,
           vitorias = vitorias + case when id = p_escolhida then v_peso else 0 end
     where id in (v_menor, v_maior);
    v_feitos := v_feitos + 1;
  end if;
  v_ia := case when ra.nota >= rb.nota then ra else rb end;
  return jsonb_build_object(
    'ia', case when ra.nota = rb.nota then null else v_ia.id end,
    'nota_a', case when p_a = ra.id then ra.nota else rb.nota end,
    'nota_b', case when p_b = ra.id then ra.nota else rb.nota end,
    'porque', case when ra.nota = rb.nota then 'A IA deu a mesma nota às duas.'
                   else coalesce(v_ia.bem[1], '') end,
    'faltou', case when ra.nota = rb.nota then '' else
                (case when v_ia.id = ra.id then rb.faltou else ra.faltou end) end,
    'votos_feitos', v_feitos,
    'referencia', v_peso = 2);
end
$$;
revoke all on function public.desafio_votar(uuid, uuid, uuid) from public, anon;
grant execute on function public.desafio_votar(uuid, uuid, uuid) to authenticated;

-- 4. As dicas das Referências ----------------------------------------------------------------------------------------

-- A Referência deixa uma dica numa das respostas do duelo em que votou (fica pendente até a IA revisar).
create or replace function public.desafio_dar_dica(p_resposta uuid, p_texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  r privado.desafio_respostas;
  v_funcao text;
  v_id uuid;
  v_texto text := btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g'));
begin
  if v_eu is null then
    raise exception 'Entre para deixar a dica.' using errcode = '42501';
  end if;
  select * into r from privado.desafio_respostas where id = p_resposta;
  if r.id is null or r.perfil_id = v_eu then
    raise exception 'Resposta não encontrada.' using errcode = 'P0002';
  end if;
  select s.funcao into v_funcao from privado.desafio_situacoes s where s.id = r.situacao_id;
  if not privado.desafio_eh_referencia(v_eu, v_funcao) then
    raise exception 'A dica é das Referências: quem tem 2 anos ou mais na função, pelo currículo.' using errcode = '42501';
  end if;
  if not exists (select 1 from privado.desafio_votos v
                  where v.perfil_id = v_eu and (v.resposta_a = p_resposta or v.resposta_b = p_resposta)) then
    raise exception 'Vote no duelo antes de deixar a dica.' using errcode = 'P0001';
  end if;
  if char_length(v_texto) < 10 or char_length(v_texto) > 280 then
    raise exception 'A dica vai de 10 a 280 letras.' using errcode = '22023';
  end if;
  -- sem telefone, e-mail nem link: a dica é para ensinar, não para chamar para fora
  if v_texto ~* '(https?://|www\.|@[a-z0-9-]+\.|[0-9][0-9 ().-]{7,}[0-9])' then
    raise exception 'A dica não pode ter telefone, e-mail nem link.' using errcode = '22023';
  end if;
  insert into privado.desafio_dicas (resposta_id, autor_id, texto) values (p_resposta, v_eu, v_texto)
  on conflict (resposta_id, autor_id) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'Você já deixou uma dica nesta resposta.' using errcode = '23505';
  end if;
  return v_id;
end
$$;
revoke all on function public.desafio_dar_dica(uuid, text) from public, anon;
grant execute on function public.desafio_dar_dica(uuid, text) to authenticated;

-- O que a IA revisa: a dica, a situação e a resposta.
create or replace function public.servidor_desafio_dica(p_chave text, p_dica uuid)
returns table (texto text, situacao text, resposta text, estado text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select d.texto, s.titulo, r.texto, d.estado
      from privado.desafio_dicas d
      join privado.desafio_respostas r on r.id = d.resposta_id
      join privado.desafio_situacoes s on s.id = r.situacao_id
     where d.id = p_dica;
end
$$;
revoke all on function public.servidor_desafio_dica(text, uuid) from public;
grant execute on function public.servidor_desafio_dica(text, uuid) to anon, authenticated, service_role;

create or replace function public.servidor_desafio_moderar_dica(p_chave text, p_dica uuid, p_publicar boolean, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  update privado.desafio_dicas
     set estado = case when p_publicar then 'publicada' else 'retida' end, motivo = left(p_motivo, 300)
   where id = p_dica and estado = 'pendente';
end
$$;
revoke all on function public.servidor_desafio_moderar_dica(text, uuid, boolean, text) from public;
grant execute on function public.servidor_desafio_moderar_dica(text, uuid, boolean, text) to anon, authenticated, service_role;

-- As dicas publicadas nas respostas de quem entrou (sem o nome de quem escreveu; com a função e o tempo dela).
create or replace function public.desafio_minhas_dicas()
returns table (resposta_id uuid, texto text, funcao text, meses integer, criada_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.resposta_id, d.texto, s.funcao,
         (select m.meses from privado.desafio_meses_por_funcao(d.autor_id) m where m.funcao = s.funcao),
         d.criada_em
    from privado.desafio_dicas d
    join privado.desafio_respostas r on r.id = d.resposta_id
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = (select auth.uid()) and d.estado = 'publicada'
   order by d.criada_em desc
$$;
revoke all on function public.desafio_minhas_dicas() from public, anon;
grant execute on function public.desafio_minhas_dicas() to authenticated;

-- 5. O consentimento para as redes ----------------------------------------------------------------------------------

create or replace function public.desafio_pode_nas_redes(p_resposta uuid, p_pode boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update privado.desafio_respostas set pode_nas_redes = coalesce(p_pode, false)
   where id = p_resposta and perfil_id = (select auth.uid());
  if not found then
    raise exception 'Resposta não encontrada.' using errcode = 'P0002';
  end if;
end
$$;
revoke all on function public.desafio_pode_nas_redes(uuid, boolean) from public, anon;
grant execute on function public.desafio_pode_nas_redes(uuid, boolean) to authenticated;

-- O álbum agora diz também se a resposta pode ir para as redes (muda o retorno: drop e create).
drop function if exists public.desafio_meu_album();
create function public.desafio_meu_album()
returns table (
  resposta_id uuid,
  situacao_id uuid,
  funcao text,
  numero smallint,
  titulo text,
  semana date,
  nota numeric,
  criterios jsonb,
  bem text[],
  faltou text,
  texto text,
  falada boolean,
  empresas_podem_ver boolean,
  pode_nas_redes boolean,
  nota_final numeric,
  posicao integer,
  total integer,
  dourada boolean,
  fechada boolean,
  criada_em timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, s.id, s.funcao, s.numero, s.titulo, r.semana, r.nota, r.criterios, r.bem, r.faltou, r.texto, r.falada,
         r.empresas_podem_ver, r.pode_nas_redes, r.nota_final, r.posicao, r.total, r.dourada,
         exists (select 1 from privado.desafio_semanas_fechadas f where f.semana = r.semana),
         r.criada_em
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = (select auth.uid())
   order by r.criada_em desc
$$;
revoke all on function public.desafio_meu_album() from public, anon;
grant execute on function public.desafio_meu_album() to authenticated;

-- O cartão do status: os dados de uma resposta de quem entrou (só a própria pessoa).
create or replace function public.desafio_meu_cartao(p_resposta uuid)
returns table (funcao text, numero smallint, titulo text, cartaz text, nota numeric, dourada boolean, cidade text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.funcao, s.numero, s.titulo, s.cartaz, coalesce(r.nota_final, r.nota), r.dourada, nullif(btrim(p.cidade), '')
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
    join public.perfis p on p.id = r.perfil_id
   where r.id = p_resposta and r.perfil_id = (select auth.uid())
$$;
revoke all on function public.desafio_meu_cartao(uuid) from public, anon;
grant execute on function public.desafio_meu_cartao(uuid) to authenticated;

-- 6. A liga das cidades ---------------------------------------------------------------------------------------------

-- A semana no ar e a última fechada: por cidade, as respostas, a média (a final, na fechada) e as douradas. Só cidade
-- com 3 respostas ou mais, para ninguém aparecer sozinho.
create or replace function public.desafio_liga()
returns table (semana date, fechada boolean, cidade text, respostas integer, media numeric, douradas integer)
language sql
stable
security definer
set search_path = ''
as $$
  with semanas as (
    select privado.desafio_semana_atual() as semana
    union
    select max(f.semana) from privado.desafio_semanas_fechadas f
  )
  select r.semana,
         exists (select 1 from privado.desafio_semanas_fechadas f where f.semana = r.semana),
         btrim(p.cidade),
         count(*)::integer,
         round(avg(coalesce(r.nota_final, r.nota)), 1),
         count(*) filter (where r.dourada)::integer
    from privado.desafio_respostas r
    join public.perfis p on p.id = r.perfil_id
   where r.semana in (select s.semana from semanas s where s.semana is not null)
     and coalesce(btrim(p.cidade), '') <> ''
   group by r.semana, btrim(p.cidade)
  having count(*) >= 3
   order by r.semana desc, round(avg(coalesce(r.nota_final, r.nota)), 1) desc, count(*) desc
$$;
revoke all on function public.desafio_liga() from public;
grant execute on function public.desafio_liga() to anon, authenticated;

-- 7. O Admin: o post da semana e as dicas -------------------------------------------------------------------------

-- As respostas que podem ir para as redes, de uma situação (o Admin escolhe duas para o #QuemVocêContrataria).
create or replace function public.admin_desafio_post(p_situacao uuid)
returns table (resposta_id uuid, texto text, nota numeric, falada boolean, cidade text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select r.id, r.texto, coalesce(r.nota_final, r.nota), r.falada, p.cidade
      from privado.desafio_respostas r
      join public.perfis p on p.id = r.perfil_id
     where r.situacao_id = p_situacao and r.pode_nas_redes
     order by coalesce(r.nota_final, r.nota) desc, r.criada_em;
end
$$;
revoke all on function public.admin_desafio_post(uuid) from public, anon;
grant execute on function public.admin_desafio_post(uuid) to authenticated;

-- As dicas pendentes e retidas (a equipe publica ou deixa de fora).
create or replace function public.admin_desafio_dicas()
returns table (id uuid, texto text, estado text, motivo text, situacao text, resposta text, criada_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select d.id, d.texto, d.estado, d.motivo, s.titulo, r.texto, d.criada_em
      from privado.desafio_dicas d
      join privado.desafio_respostas r on r.id = d.resposta_id
      join privado.desafio_situacoes s on s.id = r.situacao_id
     where d.estado in ('pendente', 'retida')
     order by d.criada_em desc
     limit 100;
end
$$;
revoke all on function public.admin_desafio_dicas() from public, anon;
grant execute on function public.admin_desafio_dicas() to authenticated;

create or replace function public.admin_desafio_decidir_dica(p_dica uuid, p_publicar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update privado.desafio_dicas set estado = case when p_publicar then 'publicada' else 'retida' end,
         motivo = case when p_publicar then null else coalesce(motivo, 'A equipe deixou de fora.') end
   where id = p_dica;
end
$$;
revoke all on function public.admin_desafio_decidir_dica(uuid, boolean) from public, anon;
grant execute on function public.admin_desafio_decidir_dica(uuid, boolean) to authenticated;

select privado.migracao_aplicada('20271215120000_resolve_ai_fase_2');
