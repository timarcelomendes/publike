-- O painel simples e o completo de quem contrata (10/12/2026; claude/plano-painel-simples-e-completo.md). Marcelo: "duas
-- versões, uma opção simplificada, que a empresa faça tudo de maneira rápida, a empresa cai nessa visão ao usar
-- inicialmente e tem a opção de escolher [...] Hoje a gente tem pouca gente seguindo o fluxo de contratação e talvez
-- acham complexo". Nos últimos 60 dias, 25% das candidaturas tiveram resposta e nenhuma conta marcou um contratado.
--
-- * Cada pessoa tem a sua visão (numa agência, cada um da equipe escolhe), guardada aqui e não no aparelho: vale no
--   computador e no celular.
-- * Sem escolha, a regra A, uma vez só (a visão fica guardada na primeira vez que o painel abre, e responder alguém no
--   simples não muda nada depois):
--     - a agência começa no completo (Clientes, Pedidos e Para o cliente só existem lá);
--     - a conta que já seguiu o fluxo pelo painel (respondeu um candidato, mudou alguém de etapa ou marcou entrevista)
--       continua no completo;
--     - o resto, a conta nova e a que nunca respondeu ninguém, começa no simples.
-- * As trocas ficam anotadas (privado.trocas_de_visao), para o Admin medir as duas visões.
-- * "Chamar no WhatsApp", o botão principal do simples: aceita a candidatura (o mesmo responder_curtida de sempre) e
--   devolve o WhatsApp da pessoa, que só existe depois do aceite. O toque no WhatsApp é anotado pelo site
--   (registrar_contato_candidato), como na ficha: é o que conta como retorno.
--
-- Pode rodar de novo.

-- 1. A visão de cada pessoa e as trocas -----------------------------------------------------------------------------

create table if not exists privado.visao_do_painel (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  visao text not null check (visao in ('simples', 'completo')),
  -- 'regra': a primeira, pela regra A; 'escolha': a pessoa escolheu
  origem text not null default 'regra' check (origem in ('regra', 'escolha')),
  definida_em timestamptz not null default now()
);
alter table privado.visao_do_painel enable row level security;

create table if not exists privado.trocas_de_visao (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  -- a conta pela qual a pessoa agia (na agência, a da agência)
  conta_id uuid references public.perfis (id) on delete set null,
  de text check (de in ('simples', 'completo')),
  para text not null check (para in ('simples', 'completo')),
  em timestamptz not null default now()
);
create index if not exists trocas_de_visao_em_idx on privado.trocas_de_visao (em);
alter table privado.trocas_de_visao enable row level security;

-- 2. A regra A: onde a conta começa -----------------------------------------------------------------------------------

create or replace function privado.visao_pela_regra(p_conta uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_conta is null then 'completo'
    when exists (select 1 from public.perfis p where p.id = p_conta and p.tipo = 'agencia') then 'completo'
    -- respondeu alguém pelo painel (aceitou ou dispensou; o contato direto e as automações não contam)
    when exists (select 1 from public.curtidas c join public.anuncios a on a.id = c.anuncio_id
                  where a.autor_id = p_conta and a.tipo = 'vaga' and c.respondida_por = 'empresa')
      -- mudou alguém de etapa
      or exists (select 1 from public.etapas_candidatos e join public.anuncios a on a.id = e.anuncio_id
                  where a.autor_id = p_conta and e.etapa <> 'novo')
      -- marcou uma entrevista
      or exists (select 1 from public.entrevistas en join public.anuncios a on a.id = en.anuncio_id
                  where a.autor_id = p_conta)
      then 'completo'
    else 'simples'
  end
$$;
revoke execute on function privado.visao_pela_regra(uuid) from public;

-- 3. A visão de quem está no painel: a escolhida ou, na primeira vez, a da regra (e fica guardada) --------------------

create or replace function public.minha_visao_do_painel()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_visao text;
begin
  if v_eu is null then
    return null;
  end if;
  select x.visao into v_visao from privado.visao_do_painel x where x.usuario_id = v_eu;
  if found then
    return v_visao;
  end if;
  insert into privado.visao_do_painel (usuario_id, visao)
  values (v_eu, privado.visao_pela_regra((select public.conta_atual())))
  on conflict (usuario_id) do nothing;
  select x.visao into v_visao from privado.visao_do_painel x where x.usuario_id = v_eu;
  return v_visao;
end
$$;
revoke execute on function public.minha_visao_do_painel() from public, anon;
grant execute on function public.minha_visao_do_painel() to authenticated;

-- 4. A troca (no fim do menu e no fim das telas do painel, no celular) ------------------------------------------------

create or replace function public.escolher_visao_do_painel(p_visao text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_antes text;
begin
  if v_eu is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if p_visao is null or p_visao not in ('simples', 'completo') then
    raise exception 'Escolha o painel simples ou o completo.' using errcode = '22023';
  end if;
  select x.visao into v_antes from privado.visao_do_painel x where x.usuario_id = v_eu;
  insert into privado.visao_do_painel (usuario_id, visao, origem, definida_em)
  values (v_eu, p_visao, 'escolha', now())
  on conflict (usuario_id) do update set visao = excluded.visao, origem = 'escolha', definida_em = now();
  if v_antes is distinct from p_visao then
    insert into privado.trocas_de_visao (usuario_id, conta_id, de, para)
    values (v_eu, (select public.conta_atual()), v_antes, p_visao);
  end if;
  return p_visao;
end
$$;
revoke execute on function public.escolher_visao_do_painel(text) from public, anon;
grant execute on function public.escolher_visao_do_painel(text) to authenticated;

-- 5. "Chamar no WhatsApp": aceita (se ainda não aceitou) e devolve o WhatsApp da pessoa -------------------------------

create or replace function public.chamar_candidato(p_anuncio uuid, p_perfil uuid)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_situacao text;
  v_titulo text;
  v_direto boolean;
  v_whatsapp text;
  v_nome text;
  v_empresa text;
begin
  perform privado.exigir_conta_ativa();
  select c.status, a.status, a.titulo, coalesce(a.contato_direto, false)
    into v_status, v_situacao, v_titulo, v_direto
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
   where c.anuncio_id = p_anuncio
     and c.perfil_id = p_perfil
     and a.autor_id = (select public.conta_atual())
     and a.tipo = 'vaga';
  if not found then
    raise exception 'Essa pessoa não se candidatou a esta vaga.' using errcode = 'P0002';
  end if;
  -- o aceite de sempre (as mesmas conferências: a moderação, o bloqueio, a conta suspensa)
  if v_status <> 'match' then
    perform public.responder_curtida(p_anuncio, p_perfil, 'match');
  end if;
  -- o contato, como em meus_candidatos: depois do match e fora da moderação
  if v_situacao not in ('em_analise', 'removido') then
    select ct.whatsapp into v_whatsapp from public.contatos ct where ct.perfil_id = p_perfil;
  end if;
  select p.nome into v_nome from public.perfis p where p.id = p_perfil;
  select p.nome into v_empresa from public.perfis p where p.id = (select public.conta_atual());
  return json_build_object(
    'whatsapp', v_whatsapp,
    'nome', v_nome,
    'vaga', v_titulo,
    'empresa', v_empresa,
    'direto', v_direto
  );
end
$$;
revoke execute on function public.chamar_candidato(uuid, uuid) from public, anon;
grant execute on function public.chamar_candidato(uuid, uuid) to authenticated;

-- 6. Admin › Retorno: as duas visões lado a lado (a medição do plano) ----------------------------------------------
-- Cada conta conta na visão do dono, e só o que veio depois que ela entrou nessa visão (a regra da primeira vez ou a
-- troca): as candidaturas do período (sem o contato direto, em que o match sai na hora), quantas contas responderam
-- alguém, as respondidas pela empresa em até 7 dias, a mediana das horas até a resposta, os contratados, as vagas que
-- caíram em "Responde devagar" e as trocas de visão.

create or replace function public.equipe_painel_por_visao(p_dias integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_desde timestamptz := now() - make_interval(days => least(greatest(coalesce(p_dias, 30), 1), 365));
  v_visoes jsonb;
  v_trocas jsonb;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike vê os números do painel.' using errcode = '42501';
  end if;
  with contas as (
    select v.usuario_id as conta_id, v.visao, greatest(v.definida_em, v_desde) as desde
      from privado.visao_do_painel v
      join public.perfis p on p.id = v.usuario_id
     where p.tipo <> 'pessoa'
        or exists (select 1 from public.anuncios a where a.autor_id = p.id and a.tipo = 'vaga')
  ),
  cands as (
    select k.visao, k.conta_id, c.criado_em, c.respondida_em, c.respondida_por
      from contas k
      join public.anuncios a on a.autor_id = k.conta_id and a.tipo = 'vaga'
      join public.curtidas c on c.anuncio_id = a.id
     where c.criado_em >= k.desde
       and c.perfil_id <> a.autor_id
       and c.status <> 'reserva'
       and coalesce(c.respondida_por, '') <> 'direto'
  ),
  por_visao as (
    select k.visao,
           count(*) as contas,
           (select count(distinct x.conta_id) from cands x where x.visao = k.visao) as com_candidato,
           (select count(distinct x.conta_id) from cands x where x.visao = k.visao and x.respondida_por = 'empresa')
             as responderam,
           (select count(*) from cands x where x.visao = k.visao) as candidaturas,
           (select count(*) from cands x
             where x.visao = k.visao and x.respondida_por = 'empresa'
               and x.respondida_em <= x.criado_em + interval '7 days') as respondidas_7d,
           (select round((percentile_cont(0.5) within group (
                     order by extract(epoch from x.respondida_em - x.criado_em) / 3600))::numeric, 1)
              from cands x where x.visao = k.visao and x.respondida_por = 'empresa' and x.respondida_em is not null)
             as horas_mediana,
           (select count(*) from contas k2
              join public.anuncios a on a.autor_id = k2.conta_id and a.tipo = 'vaga'
              join public.etapas_candidatos e on e.anuncio_id = a.id
             where k2.visao = k.visao and e.etapa = 'contratado' and e.atualizado_em >= k2.desde) as contratados,
           (select count(*) from contas k2
              join public.anuncios a on a.autor_id = k2.conta_id and a.tipo = 'vaga'
              join privado.vagas_demora d on d.anuncio_id = a.id
             where k2.visao = k.visao and d.devagar_em >= k2.desde) as vagas_devagar
      from contas k
     group by k.visao
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.visao desc), '[]'::jsonb) into v_visoes from por_visao x;

  select coalesce(jsonb_agg(jsonb_build_object('de', t.de, 'para', t.para, 'vezes', t.vezes, 'pessoas', t.pessoas)
                            order by t.vezes desc), '[]'::jsonb)
    into v_trocas
    from (select coalesce(x.de, 'nenhuma') as de, x.para, count(*) as vezes, count(distinct x.usuario_id) as pessoas
            from privado.trocas_de_visao x
           where x.em >= v_desde
           group by 1, 2) t;

  return jsonb_build_object('dias', least(greatest(coalesce(p_dias, 30), 1), 365), 'visoes', v_visoes,
                            'trocas', v_trocas);
end
$$;
revoke execute on function public.equipe_painel_por_visao(integer) from public, anon;
grant execute on function public.equipe_painel_por_visao(integer) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280103120000_painel_simples');
