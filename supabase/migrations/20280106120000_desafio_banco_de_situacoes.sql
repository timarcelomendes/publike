-- Desafio Publike: o banco de situações (11/12/2026, claude/plano-desafio-banco-pontos-e-ranking.md; Marcelo: "podemos
-- subir tudo e o sistema escolhe aleatoriamente as da semana [...] a da semana vale para chamar mas o usuario pode fazer
-- quantas quiserem"; "execute o plano").
--
-- - Aprovar uma situação põe ela no banco: toda aprovada fica livre para jogar (o treino), uma vez por pessoa.
-- - A da semana: domingo às 18h o sistema sorteia, por área, a da próxima semana entre as aprovadas que nunca foram a da
--   semana (a que menos gente jogou; empate, sorteio). Só ela vale a dourada. A coluna `semana` passa a ser isso: a
--   semana em que a situação é (ou foi) a da semana; o Admin também pode fixar uma. Ela some do treino até abrir.
-- - A dourada conta todas as respostas da da semana, também as dadas antes, no treino (ninguém perde por ter treinado).
-- - As cartas e a carta extra saem do código (src/lib/desafio-cartas.ts e src/lib/servidor/desafio-extra.ts) e vêm para
--   o banco; os acertos são contados aqui, pelo gabarito daqui.
-- - "Quem você contrataria?" só depois de responder a situação. Até 20 cartas extras por pessoa por dia (o custo da IA).

-- 1. As cartas no banco ------------------------------------------------------------------------------------------------

-- 3 a 8 cartas, cada uma com a atitude (texto), se um recrutador faria (faria) e o porquê.
create or replace function privado.desafio_cartas_validas(p_cartas jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_cartas is null
      or (jsonb_typeof(p_cartas) = 'array'
          and jsonb_array_length(p_cartas) between 3 and 8
          and not exists (select 1 from jsonb_array_elements(p_cartas) c
                           where jsonb_typeof(c) <> 'object'
                              or jsonb_typeof(c -> 'texto') is distinct from 'string'
                              or jsonb_typeof(c -> 'faria') is distinct from 'boolean'
                              or jsonb_typeof(c -> 'porque') is distinct from 'string'
                              or char_length(btrim(c ->> 'texto')) not between 3 and 120
                              or char_length(btrim(c ->> 'porque')) not between 3 and 300))
$$;

alter table privado.desafio_situacoes add column if not exists cartas jsonb;
alter table privado.desafio_situacoes add column if not exists extra text not null default '';
alter table privado.desafio_situacoes add column if not exists extra_referencia text not null default '';
-- a da semana veio do sorteio (e não do Admin)
alter table privado.desafio_situacoes add column if not exists sorteada boolean not null default false;
alter table privado.desafio_situacoes drop constraint if exists desafio_situacoes_cartas_check;
alter table privado.desafio_situacoes add constraint desafio_situacoes_cartas_check
  check (privado.desafio_cartas_validas(cartas));
alter table privado.desafio_situacoes drop constraint if exists desafio_situacoes_extra_check;
alter table privado.desafio_situacoes add constraint desafio_situacoes_extra_check
  check (char_length(extra) <= 400 and char_length(extra_referencia) <= 2000);

-- 2. O banco e a da semana ---------------------------------------------------------------------------------------------

-- A ordem das áreas na tela.
create or replace function privado.desafio_ordem_da_funcao(p_funcao text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_funcao when 'atendimento' then 1 when 'cozinha' then 2 when 'dp' then 3 when 'vendas' then 4
                       when 'saude' then 5 when 'tecnologia' then 6 when 'logistica' then 7 when 'producao' then 8
                       when 'financas' then 9 when 'administrativo' then 10 else 11 end
$$;

-- No banco (dá para jogar): aprovada e não guardada para uma semana que ainda não abriu.
create or replace function privado.desafio_no_banco(p_estado text, p_semana date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_estado = 'aprovada' and (p_semana is null or p_semana <= privado.desafio_semana_atual())
$$;

-- Vale a dourada agora: é a da semana no ar, com as respostas abertas.
create or replace function privado.desafio_valendo(p_semana date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_semana is not null and p_semana = privado.desafio_semana_atual() and privado.desafio_aberto(p_semana)
$$;

-- O sorteio da semana (só para semana que ainda não abriu): em cada área sem a da semana, a aprovada que nunca foi a da
-- semana e que menos gente jogou (cartas jogadas); empate, sorteio. Devolve quantas sorteou.
create or replace function privado.desafio_sortear(p_semana date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_funcao text;
  v_id uuid;
  n integer := 0;
begin
  if p_semana is null or extract(isodow from p_semana) <> 1 or p_semana <= privado.desafio_semana_atual() then
    return 0;
  end if;
  for v_funcao in
    select distinct s.funcao from privado.desafio_situacoes s
     where s.estado = 'aprovada'
       and not exists (select 1 from privado.desafio_situacoes x
                        where x.funcao = s.funcao and x.estado = 'aprovada' and x.semana = p_semana)
  loop
    select s.id into v_id
      from privado.desafio_situacoes s
     where s.funcao = v_funcao and s.estado = 'aprovada' and s.semana is null
     order by (select count(*) from privado.desafio_cartas c where c.situacao_id = s.id), random()
     limit 1;
    continue when v_id is null;
    update privado.desafio_situacoes set semana = p_semana, sorteada = true, atualizada_em = now() where id = v_id;
    n := n + 1;
  end loop;
  return n;
end
$$;

-- 3. O que a pessoa vê -------------------------------------------------------------------------------------------------

-- A semana no ar, agora com as cartas e a carta extra (a pergunta; a referência fica só no servidor). Muda o retorno.
drop function if exists public.desafio_da_semana();
create function public.desafio_da_semana()
returns table (id uuid, funcao text, numero smallint, titulo text, cartaz text, texto text, semana date, aberto boolean,
               fim timestamptz, respostas integer, cartas jsonb, extra text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana,
         privado.desafio_aberto(s.semana),
         ((s.semana + interval '6 days 18 hours') at time zone 'America/Sao_Paulo'),
         (select count(*)::integer from privado.desafio_respostas r where r.situacao_id = s.id),
         s.cartas, nullif(s.extra, '')
    from privado.desafio_situacoes s
   where s.estado = 'aprovada'
     and s.semana = privado.desafio_semana_atual()
   order by privado.desafio_ordem_da_funcao(s.funcao)
$$;
revoke all on function public.desafio_da_semana() from public;
grant execute on function public.desafio_da_semana() to anon, authenticated;

-- O banco: todas as situações que dá para jogar (o treino e a da semana), aberto também a quem não entrou.
create or replace function public.desafio_do_banco()
returns table (id uuid, funcao text, numero smallint, titulo text, cartaz text, texto text, semana date,
               da_semana boolean, valendo boolean, jogadas integer, respostas integer, cartas jsonb, extra text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana,
         s.semana is not null and s.semana = privado.desafio_semana_atual(),
         privado.desafio_valendo(s.semana),
         (select count(*)::integer from privado.desafio_cartas c where c.situacao_id = s.id),
         (select count(*)::integer from privado.desafio_respostas r where r.situacao_id = s.id),
         s.cartas, nullif(s.extra, '')
    from privado.desafio_situacoes s
   where privado.desafio_no_banco(s.estado, s.semana)
   order by privado.desafio_ordem_da_funcao(s.funcao), (s.semana = privado.desafio_semana_atual()) desc nulls last,
            s.numero
$$;
revoke all on function public.desafio_do_banco() from public;
grant execute on function public.desafio_do_banco() to anon, authenticated;

-- A prévia da equipe, com as cartas e a carta extra. Muda o retorno.
drop function if exists public.desafio_previa();
create function public.desafio_previa()
returns table (id uuid, funcao text, numero smallint, titulo text, cartaz text, texto text, semana date, estado text,
               cartas jsonb, extra text)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (s.funcao) s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana, s.estado, s.cartas,
         nullif(s.extra, '')
    from privado.desafio_situacoes s
   where privado.desafio_da_equipe()
     and (s.estado = 'sugerida' or (s.estado = 'aprovada' and s.semana > privado.desafio_semana_atual()))
   order by s.funcao, (s.estado = 'aprovada') desc, s.semana nulls last, s.numero
$$;
revoke all on function public.desafio_previa() from public, anon;
grant execute on function public.desafio_previa() to authenticated;

-- Quando sai a próxima da semana: a segunda que vem, com as áreas que têm a da semana marcada ou situação para sortear.
create or replace function public.desafio_proximo()
returns table (abre_em timestamptz, areas text[])
language sql
stable
security definer
set search_path = ''
as $$
  select ((privado.desafio_semana_atual() + 7) + interval '12 hours') at time zone 'America/Sao_Paulo',
         array_agg(distinct s.funcao order by s.funcao)
    from privado.desafio_situacoes s
   where s.estado = 'aprovada'
     and (s.semana = privado.desafio_semana_atual() + 7 or s.semana is null)
  having count(*) > 0
$$;
revoke all on function public.desafio_proximo() from public;
grant execute on function public.desafio_proximo() to anon, authenticated;

-- O álbum: `semana` agora é a semana em que a situação foi a da semana (null: só treino), e `fechada` diz se essa semana
-- já fechou. Muda o retorno (ganha `valendo`).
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
  criada_em timestamptz,
  valendo boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, s.id, s.funcao, s.numero, s.titulo,
         case when s.semana <= privado.desafio_semana_atual() then s.semana end,
         r.nota, r.criterios, r.bem, r.faltou, r.texto, r.falada,
         r.empresas_podem_ver, r.pode_nas_redes, r.nota_final, r.posicao, r.total, r.dourada,
         exists (select 1 from privado.desafio_semanas_fechadas f where f.semana = s.semana),
         r.criada_em,
         privado.desafio_valendo(s.semana)
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = (select auth.uid())
   order by r.criada_em desc
$$;
revoke all on function public.desafio_meu_album() from public, anon;
grant execute on function public.desafio_meu_album() to authenticated;

-- As cartas que a pessoa jogou: a semana é a da semana da situação (null: só treino).
create or replace function public.desafio_minhas_cartas()
returns table (situacao_id uuid, funcao text, numero smallint, titulo text, semana date, acertos smallint, total smallint,
               escolhas boolean[])
language sql
stable
security definer
set search_path = ''
as $$
  select c.situacao_id, s.funcao, s.numero, s.titulo, case when s.semana <= privado.desafio_semana_atual() then s.semana end,
         c.acertos, c.total, c.escolhas
    from privado.desafio_cartas c
    join privado.desafio_situacoes s on s.id = c.situacao_id
   where c.perfil_id = (select auth.uid())
   order by c.criada_em desc
$$;
revoke all on function public.desafio_minhas_cartas() from public, anon;
grant execute on function public.desafio_minhas_cartas() to authenticated;

-- 4. Jogar e responder -------------------------------------------------------------------------------------------------

-- Guarda as cartas de quem entrou: qualquer situação do banco, a primeira vez vale. Os acertos são contados aqui, pelo
-- gabarito do banco (o p_acertos de quem chama é ignorado; fica na assinatura para o código de antes).
create or replace function public.desafio_jogar_cartas(p_situacao uuid, p_escolhas boolean[], p_acertos integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_cartas jsonb;
  v_total integer := cardinality(p_escolhas);
  v_acertos integer;
begin
  if v_eu is null or p_escolhas is null or v_total is null then
    return false;
  end if;
  select s.cartas into v_cartas from privado.desafio_situacoes s
   where s.id = p_situacao and privado.desafio_no_banco(s.estado, s.semana);
  if v_cartas is null or jsonb_array_length(v_cartas) <> v_total or array_position(p_escolhas, null) is not null
     or not exists (select 1 from public.perfis p where p.id = v_eu and p.tipo = 'pessoa') then
    return false;
  end if;
  select count(*) into v_acertos
    from jsonb_array_elements(v_cartas) with ordinality c(carta, i)
   where (c.carta ->> 'faria')::boolean = p_escolhas[c.i];
  insert into privado.desafio_cartas (situacao_id, perfil_id, escolhas, acertos, total)
  values (p_situacao, v_eu, p_escolhas, v_acertos, v_total)
  on conflict (situacao_id, perfil_id) do nothing;
  return true;
end
$$;
revoke all on function public.desafio_jogar_cartas(uuid, boolean[], integer) from public, anon;
grant execute on function public.desafio_jogar_cartas(uuid, boolean[], integer) to authenticated;

-- A situação para a IA dar a nota: qualquer uma do banco, com a carta extra e a referência dela. `aberto` agora diz se
-- vale a dourada. Muda o retorno.
drop function if exists public.servidor_desafio_situacao(text, uuid);
create function public.servidor_desafio_situacao(p_chave text, p_situacao uuid)
returns table (id uuid, funcao text, titulo text, texto text, referencia text, semana date, aberto boolean, extra text,
               extra_referencia text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select s.id, s.funcao, s.titulo, s.texto, s.referencia, s.semana, privado.desafio_valendo(s.semana),
           nullif(s.extra, ''), nullif(s.extra_referencia, '')
      from privado.desafio_situacoes s
     where s.id = p_situacao and privado.desafio_no_banco(s.estado, s.semana);
end
$$;
revoke all on function public.servidor_desafio_situacao(text, uuid) from public;
grant execute on function public.servidor_desafio_situacao(text, uuid) to anon, authenticated, service_role;

-- A prévia da equipe, com a carta extra. Muda o retorno.
drop function if exists public.servidor_desafio_situacao_previa(text, uuid);
create function public.servidor_desafio_situacao_previa(p_chave text, p_situacao uuid)
returns table (id uuid, funcao text, titulo text, texto text, referencia text, extra text, extra_referencia text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select s.id, s.funcao, s.titulo, s.texto, s.referencia, nullif(s.extra, ''), nullif(s.extra_referencia, '')
      from privado.desafio_situacoes s
     where s.id = p_situacao and s.estado <> 'arquivada';
end
$$;
revoke all on function public.servidor_desafio_situacao_previa(text, uuid) from public;
grant execute on function public.servidor_desafio_situacao_previa(text, uuid) to anon, authenticated, service_role;

-- Quantas cartas extras a pessoa respondeu hoje (o limite do dia é 20; o servidor confere antes de gastar a IA).
create or replace function privado.desafio_respostas_hoje(p_perfil uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from privado.desafio_respostas r
   where r.perfil_id = p_perfil
     and r.criada_em >= (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
$$;

-- Quantas cartas extras a pessoa já respondeu hoje (o servidor confere antes de gastar a IA).
create or replace function public.servidor_desafio_respostas_hoje(p_chave text, p_perfil uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return privado.desafio_respostas_hoje(p_perfil);
end
$$;
revoke all on function public.servidor_desafio_respostas_hoje(text, uuid) from public;
grant execute on function public.servidor_desafio_respostas_hoje(text, uuid) to anon, authenticated, service_role;

-- Salva a resposta: qualquer situação do banco, uma vez por pessoa, até 20 por dia. A semana da resposta é a semana no
-- ar (o ranking); a dourada é da da semana (ver o fechar).
create or replace function public.servidor_desafio_salvar_resposta(
  p_chave text,
  p_perfil uuid,
  p_situacao uuid,
  p_texto text,
  p_falada boolean,
  p_segundos integer,
  p_nota numeric,
  p_criterios jsonb,
  p_bem text[],
  p_faltou text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tipo text;
  v_id uuid;
begin
  perform privado.exigir_servidor(p_chave);
  if not exists (select 1 from privado.desafio_situacoes s
                  where s.id = p_situacao and privado.desafio_no_banco(s.estado, s.semana)) then
    raise exception 'Esta situação não está no ar.' using errcode = 'P0002';
  end if;
  select p.tipo into v_tipo from public.perfis p where p.id = p_perfil;
  if v_tipo is distinct from 'pessoa' then
    raise exception 'O desafio é para quem procura trabalho.' using errcode = '42501';
  end if;
  if privado.desafio_respostas_hoje(p_perfil) >= 20 then
    raise exception 'Você já respondeu 20 hoje. Amanhã tem mais.' using errcode = 'P0001';
  end if;
  insert into privado.desafio_respostas (situacao_id, perfil_id, semana, texto, falada, segundos, nota, criterios, bem, faltou)
  values (p_situacao, p_perfil, privado.desafio_semana_atual(), left(btrim(p_texto), 4000), coalesce(p_falada, false),
          case when p_segundos between 0 and 600 then p_segundos end,
          greatest(0, least(10, round(coalesce(p_nota, 0), 1))), coalesce(p_criterios, '{}'::jsonb),
          coalesce((p_bem)[1:3], '{}'::text[]), left(coalesce(p_faltou, ''), 400))
  on conflict (situacao_id, perfil_id) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'Você já respondeu esta situação.' using errcode = '23505';
  end if;
  return v_id;
end
$$;

-- 5. "Quem você contrataria?": só a da semana e só para quem já respondeu ela -------------------------------------

create or replace function public.desafio_duelo(p_situacao uuid)
returns table (resposta_id uuid, texto text, falada boolean, segundos smallint, votos_feitos integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_feitos integer;
  v_a uuid;
  v_b uuid;
begin
  if v_eu is null then
    raise exception 'Entre para votar.' using errcode = '42501';
  end if;
  if not exists (select 1 from privado.desafio_respostas r where r.perfil_id = v_eu and r.situacao_id = p_situacao) then
    return;
  end if;
  select count(*) into v_feitos from privado.desafio_votos v
   where v.perfil_id = v_eu and v.semana = privado.desafio_semana_atual();
  if v_feitos >= 5 then
    return;
  end if;
  select x.a, x.b into v_a, v_b
    from (select r1.id as a, r2.id as b
            from privado.desafio_respostas r1
            join privado.desafio_respostas r2 on r2.situacao_id = r1.situacao_id and r2.id > r1.id
            join privado.desafio_situacoes s on s.id = r1.situacao_id
           where r1.situacao_id = p_situacao
             and privado.desafio_valendo(s.semana)
             and r1.perfil_id <> v_eu and r2.perfil_id <> v_eu
             and not exists (select 1 from privado.desafio_votos v
                              where v.perfil_id = v_eu and v.resposta_a = r1.id and v.resposta_b = r2.id)
           order by random()
           limit 1) x;
  if v_a is null then
    return;
  end if;
  return query
    select r.id, r.texto, r.falada, r.segundos, v_feitos
      from privado.desafio_respostas r
     where r.id in (v_a, v_b)
     order by random();
end
$$;

-- O voto: as duas respostas têm de ser da da semana no ar (antes: respondidas nesta semana), e quem vota já respondeu.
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
  if ra.id is null or rb.id is null or ra.situacao_id <> rb.situacao_id or ra.perfil_id = v_eu or rb.perfil_id = v_eu
     or not exists (select 1 from privado.desafio_situacoes s
                     where s.id = ra.situacao_id and privado.desafio_valendo(s.semana))
     or not exists (select 1 from privado.desafio_respostas x where x.perfil_id = v_eu and x.situacao_id = ra.situacao_id)
  then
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

-- 6. O resultado de domingo e o sorteio --------------------------------------------------------------------------------

-- Fecha a semana: a dourada das da semana, com todas as respostas delas (também as dadas antes, no treino).
create or replace function privado.desafio_fechar_semana(p_semana date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer := 0;
begin
  if exists (select 1 from privado.desafio_semanas_fechadas f where f.semana = p_semana) then
    return 0;
  end if;
  update privado.desafio_respostas r
     set nota_final = case when r.aparicoes >= 10
                           then round((r.nota + 10.0 * r.vitorias / r.aparicoes) / 2, 1)
                           else r.nota end
    from privado.desafio_situacoes s
   where s.id = r.situacao_id and s.semana = p_semana;
  with ordem as (
    select r.id,
           rank() over (partition by r.situacao_id order by r.nota_final desc, r.criada_em) as posicao,
           count(*) over (partition by r.situacao_id) as total
      from privado.desafio_respostas r
      join privado.desafio_situacoes s on s.id = r.situacao_id
     where s.semana = p_semana
  )
  update privado.desafio_respostas r
     set posicao = o.posicao, total = o.total,
         dourada = o.posicao <= greatest(1, ceil(o.total * 0.1)) and r.nota_final >= 7
                   and exists (select 1 from public.curriculos c where c.perfil_id = r.perfil_id)
    from ordem o
   where o.id = r.id;
  get diagnostics n = row_count;
  insert into privado.desafio_semanas_fechadas (semana) values (p_semana) on conflict do nothing;
  return n;
end
$$;

-- A cada passada da fila: domingo depois das 18h fecha a semana e sorteia a da próxima; segunda depois das 12h, o aviso
-- da semana; e o resultado a quem respondeu uma da semana que fechou.
create or replace function public.servidor_desafio_avisos(p_chave text, p_limite integer default 200)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_semana date := privado.desafio_semana_atual();
  v_ligado boolean;
  v_situacoes integer;
  v_lim integer := greatest(1, least(coalesce(p_limite, 200), 500));
  v_semana_avisos integer := 0;
  v_resultados integer := 0;
  v_fechadas integer := 0;
  v_sorteadas integer := 0;
  r record;
begin
  perform privado.exigir_servidor(p_chave);
  select c.avisos_ligados into v_ligado from privado.config_desafio c where c.id;

  -- a semana que terminou no domingo às 18h fecha sozinha e a da próxima é sorteada (também com os avisos desligados)
  if (now() at time zone 'America/Sao_Paulo') >= v_semana + interval '6 days 18 hours' then
    if exists (select 1 from privado.desafio_respostas x
                 join privado.desafio_situacoes s on s.id = x.situacao_id
                where s.semana = v_semana) then
      v_fechadas := privado.desafio_fechar_semana(v_semana);
    end if;
    v_sorteadas := privado.desafio_sortear(v_semana + 7);
  end if;

  if not coalesce(v_ligado, false) then
    return jsonb_build_object('semana', 0, 'resultado', 0, 'fechadas', v_fechadas, 'sorteadas', v_sorteadas);
  end if;

  -- o aviso da semana (para quem ainda não respondeu uma da semana)
  select count(*) into v_situacoes from privado.desafio_situacoes s where s.estado = 'aprovada' and s.semana = v_semana;
  if v_situacoes > 0 and privado.desafio_aberto(v_semana) then
    for r in
      select p.id
        from public.perfis p
       where p.tipo = 'pessoa'
         and (p.suspenso_ate is null or p.suspenso_ate < now())
         and (exists (select 1 from public.curriculos c where c.perfil_id = p.id)
              or exists (select 1 from privado.modos_da_conta m where m.conta_id = p.id and 'trabalhar' = any (m.modos)))
         and not exists (select 1 from privado.desafio_avisados a
                          where a.perfil_id = p.id and a.semana = v_semana and a.tipo = 'semana')
         and not exists (select 1 from privado.desafio_respostas x
                           join privado.desafio_situacoes s on s.id = x.situacao_id
                          where x.perfil_id = p.id and s.semana = v_semana)
       limit v_lim
    loop
      insert into privado.desafio_avisados (perfil_id, semana, tipo) values (r.id, v_semana, 'semana')
      on conflict do nothing;
      continue when not found;
      insert into public.notificacoes (destinatario_id, tipo, texto, link)
      values (r.id, 'desafio_semana',
              'Saiu o Resolve aí da semana: uma situação de trabalho para você responder em 1 minuto. A nota sai na hora.',
              '/desafio');
      v_semana_avisos := v_semana_avisos + 1;
    end loop;
  end if;

  -- o resultado das semanas fechadas nos últimos 7 dias, a quem respondeu uma da semana
  for r in
    select x.perfil_id, s.semana, bool_or(x.dourada) as dourada,
           (array_agg(privado.desafio_nome_da_funcao(s.funcao) order by x.dourada desc, x.nota_final desc))[1] as funcao
      from privado.desafio_respostas x
      join privado.desafio_situacoes s on s.id = x.situacao_id
      join privado.desafio_semanas_fechadas f on f.semana = s.semana
     where f.fechada_em > now() - interval '7 days'
       and x.posicao is not null
       and not exists (select 1 from privado.desafio_avisados a
                        where a.perfil_id = x.perfil_id and a.semana = s.semana and a.tipo = 'resultado')
     group by x.perfil_id, s.semana
     limit v_lim
  loop
    insert into privado.desafio_avisados (perfil_id, semana, tipo) values (r.perfil_id, r.semana, 'resultado')
    on conflict do nothing;
    continue when not found;
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    values (r.perfil_id, 'desafio_resultado',
            case when r.dourada
                 then 'Você ganhou a figurinha dourada de ' || r.funcao || '! Ela já está no seu currículo, e as empresas veem.'
                 else 'Saiu o resultado do Resolve aí. Veja a sua posição e o que faltou para a dourada.' end,
            '/desafio/resultado');
    v_resultados := v_resultados + 1;
  end loop;

  return jsonb_build_object('semana', v_semana_avisos, 'resultado', v_resultados, 'fechadas', v_fechadas,
                            'sorteadas', v_sorteadas);
end
$$;

-- 7. As empresas leem a carta extra junto com a resposta. Muda o retorno. ------------------------------------------

drop function if exists public.desafio_respostas_do_candidato(uuid);
create function public.desafio_respostas_do_candidato(p_perfil uuid)
returns table (titulo text, nome_da_funcao text, semana date, nota numeric, dourada boolean, texto text, situacao_id uuid,
               extra text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.titulo, privado.desafio_nome_da_funcao(s.funcao), r.semana, coalesce(r.nota_final, r.nota), r.dourada, r.texto,
         s.id, nullif(s.extra, '')
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = p_perfil
     and r.empresas_podem_ver
     and exists (select 1 from public.perfis p where p.id = public.conta_atual() and p.tipo <> 'pessoa')
   order by r.dourada desc, r.semana desc
   limit 6
$$;
revoke all on function public.desafio_respostas_do_candidato(uuid) from public, anon;
grant execute on function public.desafio_respostas_do_candidato(uuid) to authenticated;

-- 8. O Admin -----------------------------------------------------------------------------------------------------------

create or replace function public.admin_desafio()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'semana', privado.desafio_semana_atual(),
    'avisos_ligados', (select c.avisos_ligados from privado.config_desafio c where c.id),
    'situacoes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'funcao', s.funcao, 'numero', s.numero, 'titulo', s.titulo, 'cartaz', s.cartaz, 'texto', s.texto,
        'referencia', s.referencia, 'semana', s.semana, 'estado', s.estado, 'sorteada', s.sorteada,
        'cartas', s.cartas, 'extra', s.extra, 'extra_referencia', s.extra_referencia,
        'jogadas', (select count(*) from privado.desafio_cartas c where c.situacao_id = s.id),
        'respostas', (select count(*) from privado.desafio_respostas r where r.situacao_id = s.id),
        'media', (select round(avg(r.nota), 1) from privado.desafio_respostas r where r.situacao_id = s.id),
        'douradas', (select count(*) from privado.desafio_respostas r where r.situacao_id = s.id and r.dourada))
        order by privado.desafio_ordem_da_funcao(s.funcao), s.semana desc nulls last, s.numero)
      from privado.desafio_situacoes s where s.estado <> 'arquivada'), '[]'::jsonb),
    -- por área: quantas aprovadas ainda podem ser sorteadas
    'ineditas', coalesce((select jsonb_object_agg(f.funcao, f.n)
        from (select s.funcao, count(*) filter (where s.estado = 'aprovada' and s.semana is null) as n
                from privado.desafio_situacoes s group by s.funcao) f), '{}'::jsonb),
    'votos_semana', (select count(*) from privado.desafio_votos v where v.semana = privado.desafio_semana_atual()),
    'avisados_semana', (select count(*) from privado.desafio_avisados a
                         where a.semana = privado.desafio_semana_atual() and a.tipo = 'semana'));
end
$$;

-- Salvar uma situação, agora com as cartas e a carta extra. A semana é opcional (fixar a da semana); só dá para mudar
-- a de uma semana que ainda não abriu. Muda a assinatura (os parâmetros novos têm padrão).
drop function if exists public.admin_desafio_salvar(uuid, text, integer, text, text, text, text, date, text);
create function public.admin_desafio_salvar(
  p_id uuid,
  p_funcao text,
  p_numero integer,
  p_titulo text,
  p_cartaz text,
  p_texto text,
  p_referencia text,
  p_semana date,
  p_estado text,
  p_cartas jsonb default null,
  p_extra text default '',
  p_extra_referencia text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_antes date;
begin
  perform privado.exigir_admin();
  if p_semana is not null and p_semana <= privado.desafio_semana_atual() and p_id is null then
    raise exception 'Escolha uma semana que ainda não abriu.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, semana, estado, cartas, extra,
                                           extra_referencia)
    values (p_funcao, p_numero, btrim(p_titulo), btrim(p_cartaz), btrim(p_texto), coalesce(btrim(p_referencia), ''),
            p_semana, coalesce(p_estado, 'sugerida'), p_cartas, coalesce(btrim(p_extra), ''),
            coalesce(btrim(p_extra_referencia), ''))
    returning id into v_id;
  else
    select s.semana into v_antes from privado.desafio_situacoes s where s.id = p_id;
    -- a semana de uma da semana que já abriu não muda
    if v_antes is distinct from p_semana
       and (v_antes <= privado.desafio_semana_atual() or p_semana <= privado.desafio_semana_atual()) then
      raise exception 'A semana desta situação já abriu e não muda mais.' using errcode = '22023';
    end if;
    update privado.desafio_situacoes
       set funcao = p_funcao, numero = p_numero, titulo = btrim(p_titulo), cartaz = btrim(p_cartaz),
           texto = btrim(p_texto), referencia = coalesce(btrim(p_referencia), ''), semana = p_semana,
           sorteada = case when v_antes is distinct from p_semana then false else sorteada end,
           estado = coalesce(p_estado, estado), cartas = p_cartas, extra = coalesce(btrim(p_extra), ''),
           extra_referencia = coalesce(btrim(p_extra_referencia), ''), atualizada_em = now()
     where id = p_id
    returning id into v_id;
  end if;
  if v_id is null then
    raise exception 'Situação não encontrada.' using errcode = 'P0002';
  end if;
  return v_id;
end
$$;
revoke all on function public.admin_desafio_salvar(uuid, text, integer, text, text, text, text, date, text, jsonb, text, text)
  from public, anon;
grant execute on function public.admin_desafio_salvar(uuid, text, integer, text, text, text, text, date, text, jsonb, text, text)
  to authenticated;

-- Aprovar de uma vez as sugeridas completas (com cartas e carta extra) de uma área. Devolve quantas.
create or replace function public.admin_desafio_aprovar_area(p_funcao text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  perform privado.exigir_admin();
  update privado.desafio_situacoes
     set estado = 'aprovada', atualizada_em = now()
   where funcao = p_funcao and estado = 'sugerida' and cartas is not null and extra <> '' and extra_referencia <> ''
     and (semana is null or semana > privado.desafio_semana_atual());
  get diagnostics n = row_count;
  return n;
end
$$;
revoke all on function public.admin_desafio_aprovar_area(text) from public, anon;
grant execute on function public.admin_desafio_aprovar_area(text) to authenticated;

-- Trocar a da semana que ainda não abriu: a escolhida entra, a que estava volta para o sorteio.
create or replace function public.admin_desafio_trocar_da_semana(p_situacao uuid, p_semana date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_funcao text;
begin
  perform privado.exigir_admin();
  if p_semana is null or p_semana <= privado.desafio_semana_atual() then
    raise exception 'Só dá para trocar a de uma semana que ainda não abriu.' using errcode = '22023';
  end if;
  select s.funcao into v_funcao from privado.desafio_situacoes s
   where s.id = p_situacao and s.estado = 'aprovada' and s.semana is null;
  if v_funcao is null then
    raise exception 'Escolha uma aprovada que ainda não foi a da semana.' using errcode = '22023';
  end if;
  update privado.desafio_situacoes set semana = null, sorteada = false, atualizada_em = now()
   where funcao = v_funcao and semana = p_semana and estado = 'aprovada';
  update privado.desafio_situacoes set semana = p_semana, sorteada = false, atualizada_em = now() where id = p_situacao;
end
$$;
revoke all on function public.admin_desafio_trocar_da_semana(uuid, date) from public, anon;
grant execute on function public.admin_desafio_trocar_da_semana(uuid, date) to authenticated;

-- 9. As cartas das 10 situações de 07/12, que estavam no código ---------------------------------------------------

update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Peço desculpas pelo transtorno e escuto sem discutir","faria":true,"porque":"Com o cliente nervoso, a calma e o pedido de desculpa baixam o tom. Discutir só piora."},{"texto":"Digo que ele devia ter conferido o troco antes de sair","faria":false,"porque":"Pode até ser verdade, mas culpar o cliente aumenta a briga e não resolve."},{"texto":"Tiro R$ 20 do caixa e devolvo, para acabar logo com isso","faria":false,"porque":"Sem conferir, a diferença pode sair do seu bolso. Primeiro confere, depois devolve."},{"texto":"Chamo o fiscal para conferir o caixa","faria":true,"porque":"A conferência do caixa (ou da câmera) mostra se faltou mesmo. Se faltou, devolve na hora."},{"texto":"Peço para abrir outro caixa ou aviso a fila do que está acontecendo","faria":true,"porque":"São 8 pessoas esperando. Quem cuida da fila mostra que enxerga o movimento todo."}]$q$::jsonb,
       extra = $q$O fiscal confere o caixa e não falta nada: o troco estava certo. O cliente não aceita, fala ainda mais alto e diz que vai postar tudo nas redes. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: mantém a calma e a educação, sem discutir, sem ironia e sem responder à ameaça das redes; explica com respeito o que a conferência mostrou (o fechamento do caixa e, se tiver, a câmera), sem dizer que o cliente está mentindo; não devolve o dinheiro por conta própria só pela pressão (se a empresa quiser devolver para encerrar, quem decide é o fiscal ou o gerente); pede ao fiscal ou ao gerente para continuar a conversa com o cliente num canto, longe da fila; oferece anotar o nome e o telefone para rever a câmera e dar retorno; e volta a atender a fila (ou pede outro caixa), sem deixar os outros clientes esperando.$q$
 where id = 'd915a2cc-5847-4c2e-9966-32b307f6326c';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Lavo bem o frango com vinagre e uso, porque o almoço não pode atrasar","faria":false,"porque":"Lavar não tira a contaminação. Cheiro estranho e frango pegajoso são sinais de estragado."},{"texto":"Separo o frango com um aviso: não usar","faria":true,"porque":"Separado e identificado, ninguém usa por engano na correria."},{"texto":"Ligo para o dono e conto o que aconteceu","faria":true,"porque":"Mesmo longe, o responsável precisa saber na hora para decidir e falar com o fornecedor."},{"texto":"Jogo o frango fora na hora, junto com a nota","faria":false,"porque":"A nota e o lote são o que permite devolver ao fornecedor. Guarde os dois."},{"texto":"Troco o prato do dia pelo que tem na cozinha e aviso o salão","faria":true,"porque":"O almoço sai com o que é seguro, e o salão já explica a troca aos clientes."}]$q$::jsonb,
       extra = $q$O dono não atende. O fornecedor liga e garante que o frango está bom: “é só o cheiro da embalagem, pode usar”. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: não usa o frango, porque a palavra do fornecedor não muda o que dá para ver e cheirar (cheiro estranho e textura pegajosa são sinais de estragado; na dúvida, não serve); mantém o frango separado e identificado (“não usar”), longe dos outros alimentos e refrigerado até a devolução, como manda a regra da Anvisa para restaurantes (RDC 216/2004: o que é reprovado no recebimento volta para o fornecedor ou fica identificado e separado); tira foto e guarda a nota, o lote e o horário do recebimento; diz ao fornecedor, com educação, que vai devolver e pede a troca ou o crédito por escrito (por mensagem); continua tentando falar com o dono, ou com quem ele deixou responsável, e conta o que fez; e segue o almoço com o que é seguro, avisando o salão da troca.$q$
 where id = '07468d34-dc4a-4daa-a364-9fb270930f1c';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Explico que ela recebe o saldo de salário, o 13º proporcional e as férias com 1/3","faria":true,"porque":"É o que a CLT garante a quem pede demissão: as férias vencidas, se tiver, e as proporcionais, com 1/3."},{"texto":"Aviso que ela cumpre 30 dias de aviso prévio, ou o valor é descontado, se a empresa não dispensar","faria":true,"porque":"Está no art. 487 da CLT. A empresa pode dispensar o aviso, e isso precisa ficar claro para ela."},{"texto":"Digo que ela pode sacar o FGTS e pedir o seguro-desemprego","faria":false,"porque":"Quem pede demissão não saca o FGTS, não tem a multa de 40% e não recebe o seguro-desemprego."},{"texto":"Ofereço mostrar o cálculo, item por item","faria":true,"porque":"Mostrar a conta passa confiança e evita surpresa na hora do acerto."},{"texto":"Falo que o acerto sai junto com o próximo pagamento","faria":false,"porque":"A lei dá até 10 dias depois do fim do contrato para pagar (art. 477 da CLT), não a data da folha."}]$q$::jsonb,
       extra = $q$No dia seguinte, ela volta: arrumou outro emprego, que começa na segunda, e não vai conseguir cumprir o aviso. Quer saber se vai ter desconto e se tem como resolver. O que você explica e faz?$q$,
       extra_referencia = $q$Uma boa resposta: explica com clareza que, se ela não cumprir o aviso e a empresa não dispensar, a empresa pode descontar os dias do aviso que faltarem (art. 487, § 2º, da CLT); orienta que ela pode pedir a dispensa do aviso por escrito, de preferência com o comprovante do novo emprego; confere a convenção coletiva da categoria, porque muitas dispensam o aviso quando o empregado comprova o novo emprego; leva o pedido a quem decide na empresa e dá a resposta a ela, também por escrito; se a empresa dispensar, não há desconto; registra o último dia de trabalho e lembra que o acerto sai em até 10 dias depois do fim do contrato (art. 477, § 6º, da CLT); e trata a saída com respeito, sem pressão.$q$
 where id = '5be0423c-164e-4640-a2a2-65fa899b7ded';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Sigo o cliente pela loja mostrando cada modelo","faria":false,"porque":"Insistir depois do “só olhando” pressiona, e muita gente vai embora."},{"texto":"Digo “fique à vontade, qualquer coisa estou aqui” e dou espaço","faria":true,"porque":"Respeitar o espaço deixa o cliente tranquilo para olhar, e ele sabe a quem chamar."},{"texto":"Dou uma dica rápida, como a promoção da semana ou os números que tem","faria":true,"porque":"Uma informação útil, sem pressão, pode despertar o interesse."},{"texto":"Saio de perto e não volto mais, já que ele só está olhando","faria":false,"porque":"Dar espaço não é sumir. Fique por perto para atender quando ele quiser."},{"texto":"Volto quando ele pega um tênis ou olha a numeração","faria":true,"porque":"É o sinal de interesse: a hora certa de ajudar."}]$q$::jsonb,
       extra = $q$Ele volta com um tênis na mão: gostou, mas diz que no site está R$ 60 mais barato e que vai comprar por lá. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: não fala mal do site e não discute; mostra que ficou feliz por ele ter gostado do tênis; confere o preço e a regra da loja (muitas lojas cobrem o preço do próprio site ou vendem pelo app ali mesmo) e, se precisar, chama o gerente para ver o que dá para fazer; mostra o que a loja dá e o site não: provar o número certo agora, levar hoje sem frete e sem esperar, trocar fácil na loja; oferece o que pode dentro da regra (parcelamento, desconto à vista, cupom, programa de pontos), sem prometer o que não pode; e, se mesmo assim ele preferir o site, atende bem até o fim e deixa a porta aberta para a próxima.$q$
 where id = 'cbbd5a33-6b44-440e-a2e6-0371d8bf721c';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Ponho a tampa de volta na agulha antes de jogar fora","faria":false,"porque":"Reencapar é proibido pela NR 32: é a hora em que mais gente se fura."},{"texto":"Recolho com pinça, sem tocar na ponta, e descarto no coletor amarelo","faria":true,"porque":"Agulha usada vai direto para o coletor de perfurocortantes, sem passar da linha."},{"texto":"Peço para o paciente ficar parado até eu recolher a agulha","faria":true,"porque":"Assim ninguém pisa nem se fura enquanto você resolve."},{"texto":"Jogo no lixo comum do consultório, que está mais perto","faria":false,"porque":"O lixo comum fura quem recolhe. Perfurocortante vai só no coletor próprio."},{"texto":"Se eu me furar, termino o plantão e vejo isso depois","faria":false,"porque":"Acidente com agulha é urgência: lava com água e sabão e avisa na hora, porque o atendimento tem prazo."}]$q$::jsonb,
       extra = $q$Você recolhe a agulha com a pinça, mas o coletor amarelo da sala está cheio, já passando da linha, e não tem outro ali. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: não força a agulha no coletor cheio e não empurra o que já está dentro (é assim que as pessoas se furam), porque o coletor é trocado quando chega à linha de enchimento e não se esvazia nem se reaproveita; não reencapa a agulha (a NR 32 proíbe) e não deixa a agulha solta na bancada, no chão ou no bolso; leva a agulha presa na pinça, numa bandeja ou cuba, até o coletor mais perto que tenha espaço, avisando quem estiver no caminho; fecha e lacra o coletor cheio pela tampa dele; pede um coletor novo na hora (à enfermeira responsável ou ao almoxarifado) e avisa a equipe para não usar o cheio; e registra, para não faltar de novo.$q$
 where id = '9a0b00bb-74a4-407d-9c5d-3b45ec30b07b';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Peço a senha dela para entrar no sistema e ver de perto","faria":false,"porque":"Senha é pessoal: o suporte nunca pede."},{"texto":"Pergunto o que aparece na tela e anoto a mensagem de erro","faria":true,"porque":"A mensagem de erro é a primeira pista e fica registrada no chamado."},{"texto":"Reinicio o servidor central na hora, sem avisar ninguém","faria":false,"porque":"Isso derruba todas as lojas. Mudança grande só com aviso e autorização."},{"texto":"Vejo se é só esse caixa ou se as outras lojas também pararam","faria":true,"porque":"Se todas pararam, o problema é maior e outra equipe precisa entrar na hora."},{"texto":"Se eu não resolver, passo para o nível acima e aviso a gerente do prazo","faria":true,"porque":"Quem espera precisa saber o que está acontecendo e quando volta."}]$q$::jsonb,
       extra = $q$Você descobre que todas as lojas pararam. A equipe de sistemas já está resolvendo, mas as gerentes não param de ligar perguntando o que fazer com as filas. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: abre um chamado único do problema (incidente), juntando o das lojas, e confirma que a equipe responsável e o seu líder já sabem; manda um aviso único para todas as lojas pelo canal combinado (grupo, e-mail ou mensagem), dizendo o que se sabe, o que fazer enquanto isso e quando vem a próxima notícia; orienta o plano de contingência da empresa, se houver (o modo de contingência do sistema, a maquininha de cartão separada, anotar as vendas para lançar depois), sem inventar procedimento; dá notícia em horários combinados (por exemplo, a cada 15 ou 30 minutos), mesmo sem novidade; não promete prazo que não sabe; e, quando voltar, confere com as lojas se tudo funciona e registra o que aconteceu.$q$
 where id = 'acd69410-2a21-48ea-87e8-ada9df136649';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Libero o caminhão: depois a gente manda as 2 caixas que faltam","faria":false,"porque":"Carga diferente da nota dá problema com o cliente e na fiscalização. Só sai o que bate."},{"texto":"Conto de novo e confiro o pedido, código por código","faria":true,"porque":"Muita diferença é erro de contagem ou de código. Conferir de novo resolve rápido."},{"texto":"Procuro as 2 caixas na separação e no estoque","faria":true,"porque":"Caixa esquecida na separação é o mais comum. Vale olhar antes de dar como perdida."},{"texto":"Risco o 20 da nota e escrevo 18 à caneta","faria":false,"porque":"Nota fiscal não se corrige à mão. Quem ajusta é o faturamento."},{"texto":"Aviso o líder e registro a diferença antes de liberar","faria":true,"porque":"Com o registro, a empresa sabe o que saiu e pode corrigir a nota ou mandar o resto."}]$q$::jsonb,
       extra = $q$As 2 caixas não aparecem. O motorista diz que vai embora em 10 minutos, com ou sem a conferência, porque tem outra entrega. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: mantém a calma e explica ao motorista, com educação, que a carga não pode sair diferente da nota sem autorização; liga na hora para o líder e para o faturamento; as saídas certas são segurar a carga até decidirem ou sair só com a autorização e o documento acertado (o faturamento corrige a nota ou emite outra para o que vai); registra tudo (contagem, fotos do palete, horário, quem autorizou); avisa o vendedor ou o cliente da falta; não assina a conferência como se estivesse completa; e depois procura onde as caixas foram parar.$q$
 where id = '524d4c32-38b6-47c0-b30d-856d21e6079e';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Continuo produzindo e separo as peças ruins no fim, para não perder a meta","faria":false,"porque":"Peça com defeito misturada vira retrabalho ou reclamação. Parar cedo custa menos."},{"texto":"Paro a máquina pelo botão de parada","faria":true,"porque":"Parar com segurança evita acidente e mais peças ruins."},{"texto":"Tiro a proteção e ponho a mão para ver o que está pegando","faria":false,"porque":"Mexer em máquina sem desligar e bloquear causa acidentes graves. A NR 12 proíbe."},{"texto":"Separo e identifico as peças com rebarba","faria":true,"porque":"Assim nenhuma peça ruim segue na linha ou chega ao cliente."},{"texto":"Chamo o líder e a manutenção e conto o que vi","faria":true,"porque":"O barulho e quando começou ajudam a manutenção a achar a causa mais rápido."}]$q$::jsonb,
       extra = $q$A manutenção só consegue vir daqui a 2 horas. O líder pede para você ligar a máquina de novo e ir tocando até lá. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: explica ao líder, com respeito, o risco de ligar uma máquina com barulho anormal e peça com defeito (quebra, acidente e mais refugo); não liga sem a liberação da manutenção; propõe alternativas (outra máquina ou outra linha, inspecionar as peças já feitas, adiantar preparação e limpeza, avisar o planejamento da meta); se for mandado mesmo assim e houver risco grave para a vida ou a saúde, pode interromper a atividade e avisar o superior, como prevê a NR 1; avisa a segurança do trabalho ou a CIPA, se houver; e registra o que aconteceu.$q$
 where id = '03ddc303-bf44-4577-91fa-a8f76f25ff0e';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Pago logo, porque está escrito urgente e o fornecedor é conhecido","faria":false,"porque":"A pressa é a arma do golpe do boleto falso. Primeiro confere."},{"texto":"Ligo para o fornecedor no telefone do cadastro, não no do e-mail","faria":true,"porque":"O telefone do e-mail pode ser do golpista. O do cadastro é de quem você conhece."},{"texto":"Confiro no banco o nome e o CNPJ de quem recebe antes de pagar","faria":true,"porque":"O banco mostra o beneficiário antes de pagar. Se não for o fornecedor, é golpe."},{"texto":"Respondo o e-mail perguntando se o boleto é verdadeiro","faria":false,"porque":"Se o e-mail é do golpista, quem responde é o golpista."},{"texto":"Comparo o valor com o pedido e a nota fiscal","faria":true,"porque":"Valor que não bate com o pedido é sinal de alerta."}]$q$::jsonb,
       extra = $q$O fornecedor confirma: o boleto é falso. Aí você descobre que um colega pagou um boleto igual ontem. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: avisa o responsável na hora; liga logo para o banco para contestar e tentar bloquear o valor (quanto antes, mais chance); junta o comprovante, o boleto e o e-mail; faz o boletim de ocorrência (dá para fazer pela internet); avisa o fornecedor, porque o e-mail dele pode ter sido invadido, e quem cuida do e-mail da empresa; não expõe nem culpa o colega; e propõe a regra para todos: conferir o beneficiário no banco e confirmar por telefone antes de pagar boleto que mudou.$q$
 where id = '71e4ebff-bd2b-4fc3-9c2f-10124deae74f';
update privado.desafio_situacoes
   set cartas = $q$[{"texto":"Aviso a gerente logo que não achei e digo onde já procurei","faria":true,"porque":"Avisar cedo dá tempo de achar outra saída. Esperar o prazo acabar só piora."},{"texto":"Imprimo um contrato novo e peço para alguém assinar no lugar do cliente","faria":false,"porque":"Assinar por outra pessoa é falsificação."},{"texto":"Pergunto ao colega que atendeu e procuro no e-mail e no digitalizado","faria":true,"porque":"O documento costuma estar com quem atendeu ou numa cópia digital."},{"texto":"Digo que está no sistema, mesmo sem ter certeza, para ganhar tempo","faria":false,"porque":"Informação errada leva a gerente a decidir errado."},{"texto":"Depois, organizo o arquivo para isso não se repetir","faria":true,"porque":"Um lugar certo para cada documento evita o mesmo susto amanhã."}]$q$::jsonb,
       extra = $q$Você acha o contrato na mesa de um colega que saiu de férias, solto, junto com documentos de outros clientes. O que você faz agora?$q$,
       extra_referencia = $q$Uma boa resposta: entrega o contrato à gerente no prazo; guarda os outros documentos em lugar seguro, porque têm dados pessoais de clientes e não podem ficar expostos (LGPD); conta à gerente o que encontrou, com tato, sem acusar o colega; não fotografa nem manda os documentos por WhatsApp; sugere uma regra simples (pasta ou arquivo com chave, registro de quem retira, digitalização); e conversa com o colega com respeito quando ele voltar.$q$
 where id = '972f0f37-55e9-4aba-9ea4-f813a8ef8115';

-- As sugeridas antigas (a IA tinha posto uma semana em cada) entram no sorteio quando aprovadas.
update privado.desafio_situacoes set semana = null where estado = 'sugerida' and semana is not null;

select privado.migracao_aplicada('20280106120000_desafio_banco_de_situacoes');
