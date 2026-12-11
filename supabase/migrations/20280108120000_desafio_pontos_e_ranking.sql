-- Desafio Publike: os pontos e o ranking (11/12/2026, claude/plano-desafio-banco-pontos-e-ranking.md; Marcelo: "o desafio
-- é criar pontos, talvez e a gente cria um ranking"; "execute o plano"). Depende da 20280106120000.
--
-- - Os pontos, linha a linha: cada carta certa vale 10; a carta extra, a nota × 10; a da semana vale o dobro (o bônus é
--   uma linha igual à soma das duas, também para quem jogou antes, no treino: cai quando a semana abre); a semana seguida
--   (jogou nesta e na anterior) vale +50, uma vez por semana. Não dá para ganhar duas vezes pela mesma coisa.
-- - A semana do ranking vai de domingo 18h a domingo 18h (junto com a dourada); o mês, do dia 1 ao fim do mês.
-- - O ranking da semana é por área; o do mês junta tudo. Os 10 primeiros e a posição de quem olha. O nome aparece só de
--   quem marcar "Mostrar meu nome no ranking" (o primeiro nome e a inicial do sobrenome); sem marcar, "Participante".
--   O motivo: tem jovem aprendiz a partir de 14 anos, e o Publike não sabe a idade de ninguém.
-- - O aviso do resultado de domingo diz a posição no ranking da área.
-- - Quem jogou desde 07/12 começa com os pontos dessas jogadas (a semana de 07/12 conta em dobro).

-- 1. As tabelas --------------------------------------------------------------------------------------------------------

create table if not exists privado.desafio_pontos (
  id bigint generated always as identity primary key,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  situacao_id uuid references privado.desafio_situacoes (id) on delete cascade,
  motivo text not null check (motivo in ('cartas', 'extra', 'da_semana', 'semana_seguida')),
  pontos integer not null check (pontos between 0 and 1000),
  -- a segunda-feira da semana do ranking (de domingo 18h a domingo 18h) e o primeiro dia do mês
  semana date not null check (extract(isodow from semana) = 1),
  mes date not null check (extract(day from mes) = 1),
  criado_em timestamptz not null default now(),
  check ((motivo = 'semana_seguida') = (situacao_id is null))
);
create unique index if not exists desafio_pontos_uma_vez
  on privado.desafio_pontos (perfil_id, situacao_id, motivo) where situacao_id is not null;
create unique index if not exists desafio_pontos_semana_seguida
  on privado.desafio_pontos (perfil_id, semana) where motivo = 'semana_seguida';
create index if not exists desafio_pontos_semana on privado.desafio_pontos (semana, perfil_id);
create index if not exists desafio_pontos_mes on privado.desafio_pontos (mes, perfil_id);
create index if not exists desafio_pontos_situacao on privado.desafio_pontos (situacao_id);
alter table privado.desafio_pontos enable row level security;

create table if not exists privado.desafio_preferencias (
  perfil_id uuid primary key references public.perfis (id) on delete cascade,
  nome_no_ranking boolean not null default false,
  atualizado_em timestamptz not null default now()
);
alter table privado.desafio_preferencias enable row level security;

-- 2. A conta ------------------------------------------------------------------------------------------------------------

-- A segunda-feira da semana do ranking de um momento: a semana vira no domingo às 18h (Brasília).
create or replace function privado.desafio_semana_do_ranking(p_em timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', (p_em at time zone 'America/Sao_Paulo') + interval '6 hours')::date
$$;

create or replace function privado.desafio_mes_do_ranking(p_em timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('month', p_em at time zone 'America/Sao_Paulo')::date
$$;

-- Os pontos de uma pessoa numa situação, pelo que está guardado (as cartas e a carta extra). Pode rodar de novo: o que já
-- foi dado não muda, e o bônus da da semana só cresce (as cartas num dia, a carta extra no outro).
create or replace function privado.desafio_dar_pontos(p_perfil uuid, p_situacao uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_semana date;
  v_abre timestamptz;
  v_fecha timestamptz;
  c privado.desafio_cartas;
  r privado.desafio_respostas;
  v_bonus integer := 0;
begin
  if not exists (select 1 from public.perfis p where p.id = p_perfil and p.tipo = 'pessoa') then
    return;
  end if;
  select s.semana into v_semana from privado.desafio_situacoes s where s.id = p_situacao;
  select * into c from privado.desafio_cartas x where x.perfil_id = p_perfil and x.situacao_id = p_situacao;
  select * into r from privado.desafio_respostas x where x.perfil_id = p_perfil and x.situacao_id = p_situacao;

  if c.perfil_id is not null then
    insert into privado.desafio_pontos (perfil_id, situacao_id, motivo, pontos, semana, mes, criado_em)
    values (p_perfil, p_situacao, 'cartas', c.acertos * 10, privado.desafio_semana_do_ranking(c.criada_em),
            privado.desafio_mes_do_ranking(c.criada_em), c.criada_em)
    on conflict (perfil_id, situacao_id, motivo) where situacao_id is not null do nothing;
  end if;
  if r.id is not null then
    insert into privado.desafio_pontos (perfil_id, situacao_id, motivo, pontos, semana, mes, criado_em)
    values (p_perfil, p_situacao, 'extra', round(r.nota * 10)::integer, privado.desafio_semana_do_ranking(r.criada_em),
            privado.desafio_mes_do_ranking(r.criada_em), r.criada_em)
    on conflict (perfil_id, situacao_id, motivo) where situacao_id is not null do nothing;
  end if;

  -- a da semana: o dobro do que foi jogado até ela fechar (também antes, no treino), quando a semana já abriu
  if v_semana is not null then
    v_abre := (v_semana + interval '12 hours') at time zone 'America/Sao_Paulo';
    v_fecha := (v_semana + interval '6 days 18 hours') at time zone 'America/Sao_Paulo';
    if now() >= v_abre then
      if c.perfil_id is not null and c.criada_em < v_fecha then
        v_bonus := v_bonus + c.acertos * 10;
      end if;
      if r.id is not null and r.criada_em < v_fecha then
        v_bonus := v_bonus + round(r.nota * 10)::integer;
      end if;
      if v_bonus > 0 then
        insert into privado.desafio_pontos (perfil_id, situacao_id, motivo, pontos, semana, mes, criado_em)
        values (p_perfil, p_situacao, 'da_semana', v_bonus, v_semana,
                privado.desafio_mes_do_ranking(greatest(v_abre, least(coalesce(c.criada_em, r.criada_em),
                                                                        coalesce(r.criada_em, c.criada_em)))),
                greatest(v_abre, least(coalesce(c.criada_em, r.criada_em), coalesce(r.criada_em, c.criada_em))))
        on conflict (perfil_id, situacao_id, motivo) where situacao_id is not null
        do update set pontos = greatest(privado.desafio_pontos.pontos, excluded.pontos);
      end if;
    end if;
  end if;

  -- a semana seguida: +50 em cada semana em que a pessoa jogou (cartas ou carta extra) e na anterior também
  insert into privado.desafio_pontos (perfil_id, situacao_id, motivo, pontos, semana, mes)
  select p_perfil, null, 'semana_seguida', 50, w.semana, date_trunc('month', w.semana)::date
    from (select distinct x.semana from privado.desafio_pontos x
           where x.perfil_id = p_perfil and x.motivo in ('cartas', 'extra')) w
   where exists (select 1 from privado.desafio_pontos y
                  where y.perfil_id = p_perfil and y.semana = w.semana - 7 and y.motivo in ('cartas', 'extra'))
  on conflict (perfil_id, semana) where motivo = 'semana_seguida' do nothing;
end
$$;

-- O dobro da semana que abriu, para quem jogou a da semana antes (no treino). A cada passada da fila, com a semana aberta.
create or replace function privado.desafio_dobro_da_semana(p_semana date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  x record;
  n integer := 0;
begin
  for x in
    select j.perfil_id, j.situacao_id
      from (select c.perfil_id, c.situacao_id from privado.desafio_cartas c
            union
            select r.perfil_id, r.situacao_id from privado.desafio_respostas r) j
      join privado.desafio_situacoes s on s.id = j.situacao_id
     where s.semana = p_semana
       and not exists (select 1 from privado.desafio_pontos p
                        where p.perfil_id = j.perfil_id and p.situacao_id = j.situacao_id and p.motivo = 'da_semana')
  loop
    perform privado.desafio_dar_pontos(x.perfil_id, x.situacao_id);
    n := n + 1;
  end loop;
  return n;
end
$$;

-- 3. Os pontos ao jogar e ao responder ---------------------------------------------------------------------------------

create or replace function privado.desafio_pontos_ao_jogar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.desafio_dar_pontos(new.perfil_id, new.situacao_id);
  return null;
end
$$;

drop trigger if exists desafio_cartas_pontos on privado.desafio_cartas;
create trigger desafio_cartas_pontos after insert on privado.desafio_cartas
  for each row execute function privado.desafio_pontos_ao_jogar();
drop trigger if exists desafio_respostas_pontos on privado.desafio_respostas;
create trigger desafio_respostas_pontos after insert on privado.desafio_respostas
  for each row execute function privado.desafio_pontos_ao_jogar();

-- 4. O ranking ---------------------------------------------------------------------------------------------------------

-- O nome no ranking: o primeiro nome e a inicial do sobrenome, só com a preferência marcada.
create or replace function privado.desafio_nome_no_ranking(p_nome text, p_mostrar boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when not coalesce(p_mostrar, false) or btrim(coalesce(p_nome, '')) = '' then 'Participante'
    else split_part(btrim(p_nome), ' ', 1)
         || coalesce(' ' || nullif(left(split_part(regexp_replace(btrim(p_nome), '^\S+\s*', ''), ' ', 1), 1), '') || '.', '')
  end
$$;

-- Os pontos de cada pessoa no período ('semana' ou 'mes'), na área (null: todas) e na cidade (null: todas).
create or replace function privado.desafio_placar(p_periodo text, p_funcao text, p_cidade text)
returns table (perfil_id uuid, pontos integer, ultimo timestamptz, posicao integer)
language sql
stable
security definer
set search_path = ''
as $$
  with soma as (
    select x.perfil_id, sum(x.pontos)::integer as pontos, max(x.criado_em) as ultimo
      from privado.desafio_pontos x
      left join privado.desafio_situacoes s on s.id = x.situacao_id
      join public.perfis p on p.id = x.perfil_id
     where (case when p_periodo = 'mes' then x.mes = privado.desafio_mes_do_ranking(now())
                 else x.semana = privado.desafio_semana_do_ranking(now()) end)
       and (p_funcao is null or s.funcao = p_funcao)
       and (p_cidade is null or btrim(p.cidade) = p_cidade)
       and (p.suspenso_ate is null or p.suspenso_ate < now())
     group by x.perfil_id
  )
  select soma.perfil_id, soma.pontos, soma.ultimo,
         (rank() over (order by soma.pontos desc, soma.ultimo))::integer
    from soma
   where soma.pontos > 0
$$;

-- O ranking: os 10 primeiros e quem olha (mesmo fora dos 10). Aberto a quem não entrou (os nomes só de quem deixou).
create or replace function public.desafio_ranking(p_periodo text default 'semana', p_funcao text default null,
                                                  p_cidade text default null)
returns table (posicao integer, nome text, cidade text, pontos integer, eu boolean, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  with placar as (
    select * from privado.desafio_placar(case when p_periodo = 'mes' then 'mes' else 'semana' end,
                                        nullif(p_funcao, ''), nullif(btrim(p_cidade), ''))
  )
  select pl.posicao,
         privado.desafio_nome_no_ranking(p.nome, pr.nome_no_ranking),
         nullif(btrim(p.cidade), ''),
         pl.pontos,
         pl.perfil_id = (select auth.uid()),
         (select count(*)::integer from placar)
    from placar pl
    join public.perfis p on p.id = pl.perfil_id
    left join privado.desafio_preferencias pr on pr.perfil_id = pl.perfil_id
   where pl.posicao <= 10 or pl.perfil_id = (select auth.uid())
   order by pl.posicao, pl.ultimo
$$;
revoke all on function public.desafio_ranking(text, text, text) from public;
grant execute on function public.desafio_ranking(text, text, text) to anon, authenticated;

-- As cidades com 5 pessoas ou mais no ranking (o filtro por cidade só aparece com gente o bastante).
create or replace function public.desafio_ranking_cidades(p_periodo text default 'semana', p_funcao text default null)
returns table (cidade text, pessoas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select btrim(p.cidade), count(*)::integer
    from privado.desafio_placar(case when p_periodo = 'mes' then 'mes' else 'semana' end, nullif(p_funcao, ''), null) pl
    join public.perfis p on p.id = pl.perfil_id
   where btrim(coalesce(p.cidade, '')) <> ''
   group by btrim(p.cidade)
  having count(*) >= 5
   order by count(*) desc, btrim(p.cidade)
$$;
revoke all on function public.desafio_ranking_cidades(text, text) from public;
grant execute on function public.desafio_ranking_cidades(text, text) to anon, authenticated;

-- Os pontos de quem entrou: na semana, no mês e no total, por situação, e a preferência do nome.
create or replace function public.desafio_meus_pontos()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'semana', coalesce((select sum(x.pontos) from privado.desafio_pontos x
                         where x.perfil_id = (select auth.uid())
                           and x.semana = privado.desafio_semana_do_ranking(now())), 0),
    'mes', coalesce((select sum(x.pontos) from privado.desafio_pontos x
                      where x.perfil_id = (select auth.uid()) and x.mes = privado.desafio_mes_do_ranking(now())), 0),
    'total', coalesce((select sum(x.pontos) from privado.desafio_pontos x where x.perfil_id = (select auth.uid())), 0),
    'posicao_mes', (select pl.posicao from privado.desafio_placar('mes', null, null) pl
                     where pl.perfil_id = (select auth.uid())),
    'por_situacao', coalesce((select jsonb_object_agg(t.situacao_id, t.pontos)
                                from (select x.situacao_id, sum(x.pontos) as pontos from privado.desafio_pontos x
                                       where x.perfil_id = (select auth.uid()) and x.situacao_id is not null
                                       group by x.situacao_id) t), '{}'::jsonb),
    'nome_no_ranking', coalesce((select pr.nome_no_ranking from privado.desafio_preferencias pr
                                  where pr.perfil_id = (select auth.uid())), false))
$$;
revoke all on function public.desafio_meus_pontos() from public, anon;
grant execute on function public.desafio_meus_pontos() to authenticated;

-- "Mostrar meu nome no ranking".
create or replace function public.desafio_mostrar_nome(p_mostrar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
begin
  if v_eu is null then
    raise exception 'Entre para continuar.' using errcode = '42501';
  end if;
  insert into privado.desafio_preferencias (perfil_id, nome_no_ranking) values (v_eu, coalesce(p_mostrar, false))
  on conflict (perfil_id) do update set nome_no_ranking = excluded.nome_no_ranking, atualizado_em = now();
end
$$;
revoke all on function public.desafio_mostrar_nome(boolean) from public, anon;
grant execute on function public.desafio_mostrar_nome(boolean) to authenticated;

-- A posição de uma pessoa no ranking da área numa semana (para o aviso de domingo).
create or replace function privado.desafio_posicao_na_semana(p_perfil uuid, p_semana date, p_funcao text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select o.posicao::integer
    from (select x.perfil_id, rank() over (order by sum(x.pontos) desc, max(x.criado_em)) as posicao
            from privado.desafio_pontos x
            join privado.desafio_situacoes s on s.id = x.situacao_id
           where x.semana = p_semana and s.funcao = p_funcao
           group by x.perfil_id) o
   where o.perfil_id = p_perfil
$$;

-- 5. Os avisos: o dobro quando a semana abre e a posição no resultado de domingo ---------------------------------------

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
  v_posicao integer;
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
  -- a semana aberta: o dobro para quem tinha jogado a da semana antes, no treino
  if privado.desafio_aberto(v_semana) then
    perform privado.desafio_dobro_da_semana(v_semana);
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

  -- o resultado das semanas fechadas nos últimos 7 dias, a quem respondeu uma da semana, com a posição no ranking
  for r in
    select x.perfil_id, s.semana, bool_or(x.dourada) as dourada,
           (array_agg(s.funcao order by x.dourada desc, x.nota_final desc))[1] as funcao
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
    v_posicao := privado.desafio_posicao_na_semana(r.perfil_id, r.semana, r.funcao);
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    values (r.perfil_id, 'desafio_resultado',
            case when r.dourada
                 then 'Você ganhou a figurinha dourada de ' || privado.desafio_nome_da_funcao(r.funcao)
                      || '! Ela já está no seu currículo, e as empresas veem.'
                 else 'Saiu o resultado do Resolve aí. Veja a sua posição e o que faltou para a dourada.' end
            || case when v_posicao is not null
                    then ' No ranking de ' || privado.desafio_nome_da_funcao(r.funcao) || ', você fechou a semana em '
                         || v_posicao || 'º.'
                    else '' end,
            '/desafio/resultado');
    v_resultados := v_resultados + 1;
  end loop;

  return jsonb_build_object('semana', v_semana_avisos, 'resultado', v_resultados, 'fechadas', v_fechadas,
                            'sorteadas', v_sorteadas);
end
$$;

-- 6. Os pontos de quem jogou desde 07/12 -------------------------------------------------------------------------------

do $$
declare
  x record;
begin
  for x in
    select c.perfil_id, c.situacao_id from privado.desafio_cartas c
    union
    select r.perfil_id, r.situacao_id from privado.desafio_respostas r
  loop
    perform privado.desafio_dar_pontos(x.perfil_id, x.situacao_id);
  end loop;
end
$$;

select privado.migracao_aplicada('20280108120000_desafio_pontos_e_ranking');
