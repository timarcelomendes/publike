-- Resolve aí, fase 1 (06/12/2026; claude/plano-desafio-resolve-ai.md; Marcelo: "ok faça tudo").
-- Toda semana sai uma situação de trabalho por função (atendimento e caixa, cozinha, DP e fiscal, vendas). A pessoa
-- responde (falando ou escrevendo, uma tentativa), a IA dá a nota na hora ("mandou bem" e "o que faltou") e a resposta
-- vira uma figurinha no álbum da função. No domingo, às 18h, os 10% melhores (IA e votos) que têm currículo ganham a
-- figurinha dourada, o selo "Destaque" que as empresas veem. Votar em "Quem você contrataria?" é opcional (até 5 por
-- semana).
--
-- A semana do desafio começa na segunda às 12h (horário de Brasília) e as respostas vão até domingo às 18h. Nada chega a
-- ninguém sem a equipe aprovar as situações no Admin › Resolve aí, e os avisos só saem com o liga do Admin.

-- 1. As tabelas ----------------------------------------------------------------------------------------------------

create table if not exists privado.desafio_situacoes (
  id uuid primary key default gen_random_uuid(),
  funcao text not null check (funcao in ('atendimento', 'cozinha', 'dp', 'vendas')),
  -- o número da figurinha no álbum da função
  numero smallint not null check (numero between 1 and 99),
  -- o nome curto da figurinha ("Troco errado")
  titulo text not null check (char_length(btrim(titulo)) between 3 and 40),
  -- as linhas do cartaz, separadas por | ("O troco|veio|errado.|E agora?")
  cartaz text not null check (char_length(btrim(cartaz)) between 3 and 80),
  -- a situação inteira, como a pessoa lê
  texto text not null check (char_length(btrim(texto)) between 20 and 600),
  -- o que uma boa resposta tem (só a IA e a equipe leem; nas de lei, a regra com a fonte)
  referencia text not null default '' check (char_length(referencia) <= 2000),
  -- a segunda-feira da semana em que vai ao ar (sem data, fica na reserva)
  semana date check (semana is null or extract(isodow from semana) = 1),
  estado text not null default 'sugerida' check (estado in ('sugerida', 'aprovada', 'arquivada')),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  unique (funcao, numero)
);
-- uma situação aprovada por função em cada semana
create unique index if not exists desafio_situacoes_uma_por_semana
  on privado.desafio_situacoes (funcao, semana) where estado = 'aprovada' and semana is not null;
alter table privado.desafio_situacoes enable row level security;

create table if not exists privado.desafio_respostas (
  id uuid primary key default gen_random_uuid(),
  situacao_id uuid not null references privado.desafio_situacoes (id) on delete cascade,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  semana date not null,
  -- a resposta escrita ou a transcrição da fala (o áudio não fica guardado)
  texto text not null check (char_length(texto) between 1 and 4000),
  falada boolean not null default false,
  segundos smallint check (segundos is null or segundos between 0 and 600),
  -- a nota da IA (0 a 10) e os quatro critérios (cada um até 2,5)
  nota numeric(3, 1) not null check (nota between 0 and 10),
  criterios jsonb not null default '{}'::jsonb,
  bem text[] not null default '{}'::text[],
  faltou text not null default '',
  -- a pessoa deixou as empresas lerem a resposta (na ficha do candidato)
  empresas_podem_ver boolean not null default false,
  -- os duelos: quantas vezes apareceu e quantas foi a escolhida
  aparicoes integer not null default 0,
  vitorias integer not null default 0,
  -- o resultado de domingo
  nota_final numeric(3, 1),
  posicao integer,
  total integer,
  dourada boolean not null default false,
  criada_em timestamptz not null default now(),
  unique (situacao_id, perfil_id)
);
create index if not exists desafio_respostas_pessoa on privado.desafio_respostas (perfil_id, criada_em desc);
create index if not exists desafio_respostas_semana on privado.desafio_respostas (semana, situacao_id);
alter table privado.desafio_respostas enable row level security;

create table if not exists privado.desafio_votos (
  id bigint generated always as identity primary key,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  situacao_id uuid not null references privado.desafio_situacoes (id) on delete cascade,
  semana date not null,
  resposta_a uuid not null references privado.desafio_respostas (id) on delete cascade,
  resposta_b uuid not null references privado.desafio_respostas (id) on delete cascade,
  escolhida uuid not null references privado.desafio_respostas (id) on delete cascade,
  criado_em timestamptz not null default now(),
  check (resposta_a < resposta_b),
  check (escolhida = resposta_a or escolhida = resposta_b),
  unique (perfil_id, resposta_a, resposta_b)
);
create index if not exists desafio_votos_pessoa on privado.desafio_votos (perfil_id, semana);
alter table privado.desafio_votos enable row level security;

-- quem já recebeu o aviso de cada semana (um de cada tipo)
create table if not exists privado.desafio_avisados (
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  semana date not null,
  tipo text not null check (tipo in ('semana', 'resultado')),
  criado_em timestamptz not null default now(),
  primary key (perfil_id, semana, tipo)
);
alter table privado.desafio_avisados enable row level security;

-- o liga dos avisos e as semanas já fechadas
create table if not exists privado.config_desafio (
  id boolean primary key default true check (id),
  avisos_ligados boolean not null default false,
  atualizado_em timestamptz not null default now()
);
insert into privado.config_desafio (id) values (true) on conflict do nothing;
alter table privado.config_desafio enable row level security;

create table if not exists privado.desafio_semanas_fechadas (
  semana date primary key,
  fechada_em timestamptz not null default now()
);
alter table privado.desafio_semanas_fechadas enable row level security;

-- 2. A semana --------------------------------------------------------------------------------------------------------

-- A segunda-feira da semana do desafio que está no ar: começa na segunda às 12h (Brasília).
create or replace function privado.desafio_semana_atual()
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', (now() at time zone 'America/Sao_Paulo') - interval '12 hours')::date
$$;

-- As respostas da semana valem até domingo às 18h (Brasília).
create or replace function privado.desafio_aberto(p_semana date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo') >= p_semana + interval '12 hours'
     and (now() at time zone 'America/Sao_Paulo') < p_semana + interval '6 days 18 hours'
$$;

-- O nome da função para os textos ("atendimento e caixa").
create or replace function privado.desafio_nome_da_funcao(p_funcao text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_funcao
    when 'atendimento' then 'atendimento e caixa'
    when 'cozinha' then 'cozinha'
    when 'dp' then 'DP e fiscal'
    when 'vendas' then 'vendas'
    else p_funcao
  end
$$;

-- 3. O que a pessoa vê -------------------------------------------------------------------------------------------------

-- As situações da semana no ar (aberta também a quem não entrou: a página do desafio e o link do status).
create or replace function public.desafio_da_semana()
returns table (
  id uuid,
  funcao text,
  numero smallint,
  titulo text,
  cartaz text,
  texto text,
  semana date,
  aberto boolean,
  fim timestamptz,
  respostas integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana,
         privado.desafio_aberto(s.semana),
         ((s.semana + interval '6 days 18 hours') at time zone 'America/Sao_Paulo'),
         (select count(*)::integer from privado.desafio_respostas r where r.situacao_id = s.id)
    from privado.desafio_situacoes s
   where s.estado = 'aprovada'
     and s.semana = privado.desafio_semana_atual()
   order by case s.funcao when 'atendimento' then 1 when 'cozinha' then 2 when 'dp' then 3 else 4 end
$$;
revoke all on function public.desafio_da_semana() from public;
grant execute on function public.desafio_da_semana() to anon, authenticated;

-- O álbum da pessoa: cada resposta é uma figurinha (as da semana com a nota; as fechadas com o resultado).
create or replace function public.desafio_meu_album()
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
         r.empresas_podem_ver, r.nota_final, r.posicao, r.total, r.dourada,
         exists (select 1 from privado.desafio_semanas_fechadas f where f.semana = r.semana),
         r.criada_em
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = (select auth.uid())
   order by r.criada_em desc
$$;
revoke all on function public.desafio_meu_album() from public, anon;
grant execute on function public.desafio_meu_album() to authenticated;

-- Quantos votos a pessoa deu nesta semana (até 5).
create or replace function public.desafio_meus_votos()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from privado.desafio_votos v
   where v.perfil_id = (select auth.uid()) and v.semana = privado.desafio_semana_atual()
$$;
revoke all on function public.desafio_meus_votos() from public, anon;
grant execute on function public.desafio_meus_votos() to authenticated;

-- A pessoa deixa (ou não) as empresas lerem a resposta.
create or replace function public.desafio_empresas_podem_ver(p_resposta uuid, p_pode boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update privado.desafio_respostas set empresas_podem_ver = coalesce(p_pode, false)
   where id = p_resposta and perfil_id = (select auth.uid());
  if not found then
    raise exception 'Resposta não encontrada.' using errcode = 'P0002';
  end if;
end
$$;
revoke all on function public.desafio_empresas_podem_ver(uuid, boolean) from public, anon;
grant execute on function public.desafio_empresas_podem_ver(uuid, boolean) to authenticated;

-- 4. A resposta (pelo servidor: a nota vem da IA) ---------------------------------------------------------------------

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
  v_semana date;
  v_tipo text;
  v_id uuid;
begin
  perform privado.exigir_servidor(p_chave);
  select s.semana into v_semana from privado.desafio_situacoes s
   where s.id = p_situacao and s.estado = 'aprovada' and s.semana = privado.desafio_semana_atual();
  if v_semana is null then
    raise exception 'Esta situação não está no ar.' using errcode = 'P0002';
  end if;
  if not privado.desafio_aberto(v_semana) then
    raise exception 'As respostas desta semana já fecharam.' using errcode = 'P0001';
  end if;
  select p.tipo into v_tipo from public.perfis p where p.id = p_perfil;
  if v_tipo is distinct from 'pessoa' then
    raise exception 'O desafio é para quem procura trabalho.' using errcode = '42501';
  end if;
  insert into privado.desafio_respostas (situacao_id, perfil_id, semana, texto, falada, segundos, nota, criterios, bem, faltou)
  values (p_situacao, p_perfil, v_semana, left(btrim(p_texto), 4000), coalesce(p_falada, false),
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
revoke all on function public.servidor_desafio_salvar_resposta(text, uuid, uuid, text, boolean, integer, numeric, jsonb, text[], text) from public;
grant execute on function public.servidor_desafio_salvar_resposta(text, uuid, uuid, text, boolean, integer, numeric, jsonb, text[], text) to anon, authenticated, service_role;

-- Já respondeu? (o servidor confere antes de gastar a IA)
create or replace function public.servidor_desafio_ja_respondeu(p_chave text, p_perfil uuid, p_situacao uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return exists (select 1 from privado.desafio_respostas r where r.perfil_id = p_perfil and r.situacao_id = p_situacao);
end
$$;
revoke all on function public.servidor_desafio_ja_respondeu(text, uuid, uuid) from public;
grant execute on function public.servidor_desafio_ja_respondeu(text, uuid, uuid) to anon, authenticated, service_role;

-- A situação com a referência (para a IA dar a nota).
create or replace function public.servidor_desafio_situacao(p_chave text, p_situacao uuid)
returns table (id uuid, funcao text, titulo text, texto text, referencia text, semana date, aberto boolean)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select s.id, s.funcao, s.titulo, s.texto, s.referencia, s.semana, privado.desafio_aberto(s.semana)
      from privado.desafio_situacoes s
     where s.id = p_situacao and s.estado = 'aprovada' and s.semana = privado.desafio_semana_atual();
end
$$;
revoke all on function public.servidor_desafio_situacao(text, uuid) from public;
grant execute on function public.servidor_desafio_situacao(text, uuid) to anon, authenticated, service_role;

-- 5. "Quem você contrataria?" ------------------------------------------------------------------------------------------

-- Duas respostas de outras pessoas para a mesma situação, que a pessoa ainda não comparou (sem nome, só o texto).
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
             and s.semana = privado.desafio_semana_atual()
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
revoke all on function public.desafio_duelo(uuid) from public, anon;
grant execute on function public.desafio_duelo(uuid) to authenticated;

-- O voto: guarda, conta nos duelos e devolve qual a IA escolheu e por quê.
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
  insert into privado.desafio_votos (perfil_id, situacao_id, semana, resposta_a, resposta_b, escolhida)
  values (v_eu, ra.situacao_id, v_semana, v_menor, v_maior, p_escolhida)
  on conflict do nothing;
  if found then
    update privado.desafio_respostas set aparicoes = aparicoes + 1,
           vitorias = vitorias + case when id = p_escolhida then 1 else 0 end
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
    'votos_feitos', v_feitos);
end
$$;
revoke all on function public.desafio_votar(uuid, uuid, uuid) from public, anon;
grant execute on function public.desafio_votar(uuid, uuid, uuid) to authenticated;

-- 6. O resultado de domingo -------------------------------------------------------------------------------------------

-- Fecha a semana: a nota final (metade IA e metade votos, com 10 votos ou mais; senão só a IA), a posição na função e a
-- dourada para os 10% melhores que têm currículo e nota 7 ou mais.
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
   where r.semana = p_semana;
  with ordem as (
    select r.id,
           rank() over (partition by r.situacao_id order by r.nota_final desc, r.criada_em) as posicao,
           count(*) over (partition by r.situacao_id) as total
      from privado.desafio_respostas r
     where r.semana = p_semana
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

-- 7. Os avisos (pelo servidor, a cada passada da fila) ----------------------------------------------------------------

-- Segunda depois das 12h: o aviso da semana para quem procura trabalho (com o liga do Admin e as situações aprovadas).
-- Domingo depois das 18h: fecha a semana e avisa o resultado a quem respondeu.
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
  r record;
begin
  perform privado.exigir_servidor(p_chave);
  select c.avisos_ligados into v_ligado from privado.config_desafio c where c.id;

  -- a semana que terminou no domingo às 18h fecha sozinha (também com os avisos desligados)
  if not privado.desafio_aberto(v_semana) and (now() at time zone 'America/Sao_Paulo') >= v_semana + interval '6 days 18 hours'
     and exists (select 1 from privado.desafio_respostas x where x.semana = v_semana) then
    v_fechadas := privado.desafio_fechar_semana(v_semana);
  end if;

  if not coalesce(v_ligado, false) then
    return jsonb_build_object('semana', 0, 'resultado', 0, 'fechadas', v_fechadas);
  end if;

  -- o aviso da semana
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
         and not exists (select 1 from privado.desafio_respostas x where x.perfil_id = p.id and x.semana = v_semana)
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

  -- o resultado das semanas fechadas nos últimos 7 dias
  for r in
    select x.perfil_id, x.semana, bool_or(x.dourada) as dourada,
           (array_agg(privado.desafio_nome_da_funcao(s.funcao) order by x.dourada desc, x.nota_final desc))[1] as funcao
      from privado.desafio_respostas x
      join privado.desafio_situacoes s on s.id = x.situacao_id
      join privado.desafio_semanas_fechadas f on f.semana = x.semana
     where f.fechada_em > now() - interval '7 days'
       and not exists (select 1 from privado.desafio_avisados a
                        where a.perfil_id = x.perfil_id and a.semana = x.semana and a.tipo = 'resultado')
     group by x.perfil_id, x.semana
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

  return jsonb_build_object('semana', v_semana_avisos, 'resultado', v_resultados, 'fechadas', v_fechadas);
end
$$;
revoke all on function public.servidor_desafio_avisos(text, integer) from public;
grant execute on function public.servidor_desafio_avisos(text, integer) to anon, authenticated, service_role;

-- 8. O lado da empresa ------------------------------------------------------------------------------------------------

-- As douradas de cada pessoa (o selo "Destaque" nas listas e no currículo; públicas, como o currículo à mostra).
create or replace function public.desafio_destaques(p_perfis uuid[])
returns table (perfil_id uuid, funcao text, nome_da_funcao text, semana date, resolvidas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.perfil_id, s.funcao, privado.desafio_nome_da_funcao(s.funcao), max(r.semana),
         (select count(*)::integer from privado.desafio_respostas y
            join privado.desafio_situacoes z on z.id = y.situacao_id
           where y.perfil_id = r.perfil_id and z.funcao = s.funcao)
    from privado.desafio_respostas r
    join privado.desafio_situacoes s on s.id = r.situacao_id
   where r.perfil_id = any ((coalesce(p_perfis, '{}'::uuid[]))[1:200])
     and r.dourada
     and r.semana > (now() at time zone 'America/Sao_Paulo')::date - 183
   group by r.perfil_id, s.funcao
$$;
revoke all on function public.desafio_destaques(uuid[]) from public;
grant execute on function public.desafio_destaques(uuid[]) to anon, authenticated;

-- As respostas que a pessoa deixou as empresas lerem (na ficha do candidato; só quem entrou com conta que não é pessoa).
create or replace function public.desafio_respostas_do_candidato(p_perfil uuid)
returns table (titulo text, nome_da_funcao text, semana date, nota numeric, dourada boolean, texto text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.titulo, privado.desafio_nome_da_funcao(s.funcao), r.semana, coalesce(r.nota_final, r.nota), r.dourada, r.texto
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

-- 9. O Admin › Resolve aí ---------------------------------------------------------------------------------------------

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
        'referencia', s.referencia, 'semana', s.semana, 'estado', s.estado,
        'respostas', (select count(*) from privado.desafio_respostas r where r.situacao_id = s.id),
        'media', (select round(avg(r.nota), 1) from privado.desafio_respostas r where r.situacao_id = s.id),
        'douradas', (select count(*) from privado.desafio_respostas r where r.situacao_id = s.id and r.dourada))
        order by s.semana nulls last, s.funcao, s.numero)
      from privado.desafio_situacoes s where s.estado <> 'arquivada'), '[]'::jsonb),
    'votos_semana', (select count(*) from privado.desafio_votos v where v.semana = privado.desafio_semana_atual()),
    'avisados_semana', (select count(*) from privado.desafio_avisados a
                         where a.semana = privado.desafio_semana_atual() and a.tipo = 'semana'));
end
$$;
revoke all on function public.admin_desafio() from public, anon;
grant execute on function public.admin_desafio() to authenticated;

create or replace function public.admin_desafio_salvar(
  p_id uuid,
  p_funcao text,
  p_numero integer,
  p_titulo text,
  p_cartaz text,
  p_texto text,
  p_referencia text,
  p_semana date,
  p_estado text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform privado.exigir_admin();
  if p_id is null then
    insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, semana, estado)
    values (p_funcao, p_numero, btrim(p_titulo), btrim(p_cartaz), btrim(p_texto), coalesce(btrim(p_referencia), ''),
            p_semana, coalesce(p_estado, 'sugerida'))
    returning id into v_id;
  else
    update privado.desafio_situacoes
       set funcao = p_funcao, numero = p_numero, titulo = btrim(p_titulo), cartaz = btrim(p_cartaz),
           texto = btrim(p_texto), referencia = coalesce(btrim(p_referencia), ''), semana = p_semana,
           estado = coalesce(p_estado, estado), atualizada_em = now()
     where id = p_id
    returning id into v_id;
  end if;
  if v_id is null then
    raise exception 'Situação não encontrada.' using errcode = 'P0002';
  end if;
  return v_id;
end
$$;
revoke all on function public.admin_desafio_salvar(uuid, text, integer, text, text, text, text, date, text) from public, anon;
grant execute on function public.admin_desafio_salvar(uuid, text, integer, text, text, text, text, date, text) to authenticated;

create or replace function public.admin_desafio_avisos(p_ligados boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update privado.config_desafio set avisos_ligados = coalesce(p_ligados, false), atualizado_em = now() where id;
end
$$;
revoke all on function public.admin_desafio_avisos(boolean) from public, anon;
grant execute on function public.admin_desafio_avisos(boolean) to authenticated;

-- 10. Os avisos novos no sino, no celular e no e-mail ------------------------------------------------------------------

do $$
declare
  f text;
  antes text;
  t text;
begin
  -- os tipos da notificação (como a 20271109120000 fez com o chamar_empresa)
  select pg_get_constraintdef(c.oid) into t from pg_constraint c
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  if strpos(t, '''desafio_semana''') = 0 then
    if strpos(t, '''chamar_empresa''::text') = 0 then
      raise exception 'notificacoes_tipo_check sem chamar_empresa: %', t;
    end if;
    t := replace(t, '''chamar_empresa''::text',
                 '''chamar_empresa''::text, ''desafio_semana''::text, ''desafio_resultado''::text');
    alter table public.notificacoes drop constraint notificacoes_tipo_check;
    execute 'alter table public.notificacoes add constraint notificacoes_tipo_check ' || t;
  end if;

  -- as preferências: os dois ficam no grupo da semana (dá para desligar)
  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''desafio_semana''') = 0 then
    antes := f;
    f := replace(f, '''curriculo_semana'', ''atendem_a_vaga'', ''mes_no_publike'') then ''semana''',
                 '''curriculo_semana'', ''atendem_a_vaga'', ''mes_no_publike'', ''desafio_semana'', ''desafio_resultado'') then ''semana''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista da semana';
    end if;
    execute f;
  end if;

  -- o e-mail: o texto do aviso e o caminho
  f := pg_get_functiondef('privado.notificacao_por_email()'::regprocedure);
  if strpos(f, '''desafio_semana''') = 0 then
    if array_length(string_to_array(f, '''curriculo_semana'', ''vaga_combina'','), 1) <> 2 then
      raise exception 'privado.notificacao_por_email mudou: a lista do motivo não está como antes';
    end if;
    f := replace(f, '''curriculo_semana'', ''vaga_combina'',',
                 '''curriculo_semana'', ''vaga_combina'', ''desafio_semana'', ''desafio_resultado'',');
    antes := f;
    f := replace(f, 'when ''vaga_combina'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)',
                 'when ''vaga_combina'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)'
                 || chr(10) || '                 when ''desafio_semana'' then coalesce(new.link, ''/desafio'')'
                 || chr(10) || '                 when ''desafio_resultado'' then coalesce(new.link, ''/desafio/resultado'')');
    if f = antes then
      raise exception 'privado.notificacao_por_email mudou: não achei o caminho do vaga_combina';
    end if;
    execute f;
  end if;

  -- a notificação do celular (o app): de graça
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if strpos(t, '''desafio_semana''') = 0 then
    if strpos(t, '''chamar_empresa''::text]') = 0 then
      raise exception 'notificacoes_para_celular mudou: %', t;
    end if;
    t := replace(t, '''chamar_empresa''::text]', '''chamar_empresa''::text, ''desafio_semana''::text, ''desafio_resultado''::text]');
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;
end
$$;

-- 11. As primeiras situações (sugeridas: a equipe confere e aprova no Admin) --------------------------------------------

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, semana) values
('atendimento', 1, 'Troco errado', 'O troco|veio|errado.|E agora?',
 'Sábado, fila de 8 pessoas. Um cliente volta ao caixa dizendo que o troco veio R$ 20 a menos e começa a falar alto. O que você faz?',
 'Uma boa resposta: mantém a calma e pede desculpa pelo transtorno, sem discutir; não tira dinheiro do caixa por conta própria; chama o fiscal ou o gerente para conferir o caixa (a conferência parcial ou a câmera); se faltou, devolve na hora; cuida da fila (pede para abrir outro caixa ou avisa quem espera); explica ao cliente o que vai fazer.',
 '2026-12-14'),
('cozinha', 1, 'Frango estranho', 'O frango|chegou|estranho.|E agora?',
 'Faltam 15 minutos para abrir o almoço e o frango que chegou hoje está com cheiro estranho e meio pegajoso. O dono não está. O que você faz?',
 'Uma boa resposta: não usa o frango de jeito nenhum; separa e identifica o produto para não ir para a panela por engano; avisa o responsável na hora; guarda a nota e o lote para devolver ao fornecedor; muda o cardápio do dia com o que tem e avisa o salão. A segurança do cliente vem antes do prato (boas práticas da Anvisa, RDC 216/2004).',
 '2026-12-14'),
('dp', 1, 'Pediu demissão', 'Pediu|demissão.|O que|ela recebe?',
 'Uma funcionária com 2 anos de casa pediu demissão hoje e quer saber o que vai receber. O que você explica para ela?',
 'Regra da CLT no pedido de demissão: recebe o saldo de salário, o 13º proporcional e as férias vencidas (se tiver) e proporcionais, com 1/3. Precisa cumprir o aviso prévio de 30 dias ou terá o valor descontado (art. 487, § 2º); a empresa pode dispensar o aviso. Não tem a multa de 40% do FGTS, não saca o FGTS e não recebe seguro-desemprego. A empresa paga em até 10 dias depois do fim do contrato (art. 477, § 6º). Boa resposta: explica com clareza, sem prometer o que não é direito, e oferece mostrar o cálculo.',
 '2026-12-14'),
('vendas', 1, 'Só olhando', 'Tô só|olhando.',
 'Um cliente entra na loja de calçados, olha os tênis e, quando você se aproxima, diz: "Tô só olhando". O que você faz?',
 'Uma boa resposta: respeita o espaço do cliente e se coloca à disposição sem pressionar; dá uma informação útil e rápida (as numerações, uma promoção); fica por perto e volta quando o cliente demonstra interesse; é simpático e não insiste.',
 '2026-12-14'),
('atendimento', 2, 'Preço diferente', 'O preço|da prateleira|não bate.',
 'Uma cliente leva um produto que na prateleira custa R$ 12,90, mas no caixa passa por R$ 15,90. Ela diz que só leva pelo preço da etiqueta. O que você faz?',
 'Regra: quando o preço da prateleira e o do caixa são diferentes, o cliente paga o menor (Lei 10.962/2004, art. 5º). Boa resposta: confere a etiqueta, cobra o menor preço sem discutir, avisa o responsável para corrigir a etiqueta e trata a cliente com educação.',
 '2026-12-21'),
('cozinha', 2, 'Alergia no pedido', 'Ela tem|alergia.|E agora?',
 'O garçom avisa que a cliente da mesa 4 tem alergia a camarão e pediu o arroz da casa, que é feito na mesma panela do risoto de camarão. O que você faz?',
 'Uma boa resposta: não serve o que pode ter tido contato com camarão; avisa o garçom para explicar à cliente; se der, prepara à parte, com panela e utensílios limpos e separados; entende o risco da contaminação cruzada; na dúvida, diz que não dá para garantir e sugere outro prato.',
 '2026-12-21'),
('dp', 2, 'Atestado de 3 dias', 'Chegou|um atestado.',
 'Um funcionário manda pelo WhatsApp a foto de um atestado médico de 3 dias. O gestor dele quer descontar os dias do salário. O que você faz?',
 'Regra: o atestado médico válido justifica a falta, e os primeiros 15 dias de afastamento são pagos pela empresa (Lei 605/1949, art. 6º, § 1º, e Lei 8.213/1991, art. 60, § 3º). Boa resposta: confere se o atestado tem o nome, a data, os dias, o carimbo e o CRM do médico; pede o original, se for a regra da empresa; registra no ponto; explica ao gestor, com educação, que não pode descontar.',
 '2026-12-21'),
('vendas', 2, 'Achou mais barato', 'Na internet|é mais|barato.',
 'A cliente gostou de uma air fryer, mas mostra no celular o mesmo modelo R$ 80 mais barato num site. O que você faz?',
 'Uma boa resposta: não desmerece a cliente nem o site; confere se é o mesmo modelo e se o site é confiável; mostra o valor de comprar na loja (levar hoje, garantia e troca na loja, sem frete, parcelamento); pergunta ao gerente se dá para dar uma condição; é honesta.',
 '2026-12-21'),
('atendimento', 3, 'O Pix não caiu', 'O Pix|não caiu.|E agora?',
 'O cliente mostra no celular o comprovante de um Pix de R$ 85, mas o pagamento não aparece na maquininha nem no sistema da loja. Ele está com pressa e quer ir embora com a compra. O que você faz?',
 'Uma boa resposta: não libera a compra sem o pagamento confirmado; confere no sistema ou com o responsável; olha os dados do comprovante (valor, quem recebeu, data, horário); explica com educação, sem acusar o cliente; oferece esperar alguns minutos ou pagar de outro jeito. O golpe do comprovante falso é comum.',
 '2026-12-28'),
('cozinha', 3, 'Faltou um colega', 'Faltou|gente|na cozinha.',
 'Sexta à noite, o restaurante está cheio e o outro cozinheiro faltou. Os pedidos começam a atrasar e os garçons reclamam. O que você faz?',
 'Uma boa resposta: avisa o responsável; organiza os pedidos pela ordem e pelo tempo de preparo; adianta o que dá (pré-preparo) e pede ajuda a quem pode; combina com os garçons um tempo de espera realista para avisar os clientes; não descuida da higiene nem da qualidade.',
 '2026-12-28'),
('dp', 3, 'Nota com erro', 'A nota|veio|com erro.',
 'Você confere a nota fiscal de um fornecedor e vê que o CNPJ da sua empresa saiu errado. A mercadoria já chegou e o financeiro quer pagar hoje. O que você faz?',
 'Regra: a carta de correção eletrônica não pode corrigir dados que mudem o destinatário, como o CNPJ (Convênio SINIEF s/nº de 1970, art. 7º, § 1º-A). Boa resposta: não lança a nota com o dado errado; avisa o financeiro para segurar o pagamento até resolver; pede ao fornecedor o cancelamento da nota (se ainda der) ou a emissão correta, com a devolução se for o caso; registra o que aconteceu.',
 '2026-12-28'),
('vendas', 3, 'Quer trocar', 'Quero|trocar.',
 'Uma cliente quer trocar uma blusa comprada há 20 dias, sem defeito, porque não gostou da cor. Ela não trouxe a nota. A regra da loja é troca em 30 dias com a nota. O que você faz?',
 'Regra: a troca sem defeito, na compra feita na loja, depende da regra da própria loja (o Código de Defesa do Consumidor obriga a troca em caso de defeito). Boa resposta: procura a compra no sistema pelo CPF ou pelo cartão; achando, faz a troca dentro da regra; não achando, explica a regra com educação e chama o responsável para ver uma saída.',
 '2026-12-28'),
('atendimento', 4, 'Quer o gerente', 'Quero falar|com o|gerente!',
 'Uma cliente reclama que esperou 20 minutos para ser atendida, está nervosa e diz que quer falar com o gerente agora. O gerente saiu para almoçar. O que você faz?',
 'Uma boa resposta: escuta sem interromper e pede desculpa pela espera; resolve o que está ao seu alcance na hora; avisa o gerente ou passa o recado com o contato dela para o retorno; não promete o que não pode cumprir; mantém a calma e o respeito.',
 '2027-01-04'),
('cozinha', 4, 'O prato voltou', 'O prato|voltou.',
 'Um prato volta da mesa porque o cliente diz que a carne está crua por dentro. O garçom está chateado e fala alto com você na frente da equipe. O que você faz?',
 'Uma boa resposta: não discute na hora; confere o prato; refaz com prioridade, no ponto certo (carne crua por dentro pode ser um risco); depois, conversa com o garçom com calma sobre como falar na frente da equipe.',
 '2027-01-04'),
('dp', 4, 'Férias em dezembro', 'Todo mundo|quer férias|em dezembro.',
 'Três funcionários do mesmo setor pediram férias para a segunda quinzena de dezembro. Se os três saírem juntos, o setor para. O que você faz?',
 'Regra: a época das férias é a que melhor atende a empresa (CLT, art. 136), com aviso de pelo menos 30 dias (art. 135); dá para dividir em até 3 períodos com a concordância do funcionário, um deles com pelo menos 14 dias e os outros com pelo menos 5 (art. 134, § 1º); membros da mesma família na empresa e o estudante menor de 18 têm direito a coincidir as férias com a família ou a escola (art. 136, §§ 1º e 2º). Boa resposta: conversa com os três e com o gestor, monta uma escala justa, explica a regra com clareza.',
 '2027-01-04'),
('vendas', 4, 'Meta do mês', 'Faltam|3 dias|para a meta.',
 'Faltam 3 dias para o fim do mês e você está a 15% da meta. A loja está vazia na segunda à tarde. O que você faz?',
 'Uma boa resposta: monta um plano para os 3 dias; chama os clientes que já compraram (pelo WhatsApp, com novidade ou pós-venda); arruma a vitrine e a exposição; combina com o gerente uma ação; não empurra para o cliente o que ele não precisa.',
 '2027-01-04')
on conflict (funcao, numero) do nothing;

select privado.migracao_aplicada('20271214120000_resolve_ai');
