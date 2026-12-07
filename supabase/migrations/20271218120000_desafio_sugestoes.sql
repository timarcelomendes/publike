-- Desafio Publike: sugerir áreas e situações (06/12/2026, Marcelo: "colocar uma opção para sugerir temas/áreas").
-- Quem entrou sugere uma área (a função que falta) e, se quiser, uma situação do dia a dia dela. Só a equipe lê, no
-- Admin › Desafio Publike, agrupado por área. Até 5 sugestões por pessoa por dia; sem telefone, e-mail nem link.

create table if not exists privado.desafio_sugestoes (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  area text not null check (char_length(btrim(area)) between 2 and 60),
  situacao text check (situacao is null or char_length(btrim(situacao)) between 10 and 400),
  -- nova até a equipe ler; lida sai da lista
  estado text not null default 'nova' check (estado in ('nova', 'lida')),
  criada_em timestamptz not null default now()
);
create index if not exists desafio_sugestoes_estado on privado.desafio_sugestoes (estado, criada_em);
create index if not exists desafio_sugestoes_perfil on privado.desafio_sugestoes (perfil_id, criada_em);
alter table privado.desafio_sugestoes enable row level security;

create or replace function public.desafio_sugerir(p_area text, p_situacao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_area text := btrim(regexp_replace(coalesce(p_area, ''), '\s+', ' ', 'g'));
  v_situacao text := nullif(btrim(regexp_replace(coalesce(p_situacao, ''), '\s+', ' ', 'g')), '');
begin
  if v_eu is null then
    raise exception 'Entre para sugerir.' using errcode = '42501';
  end if;
  if char_length(v_area) < 2 or char_length(v_area) > 60 then
    raise exception 'Escreva a área em até 60 letras.' using errcode = '22023';
  end if;
  if v_situacao is not null and (char_length(v_situacao) < 10 or char_length(v_situacao) > 400) then
    raise exception 'A situação vai de 10 a 400 letras.' using errcode = '22023';
  end if;
  if concat_ws(' ', v_area, v_situacao) ~* '(https?://|www\.|@[a-z0-9-]+\.|[0-9][0-9 ().-]{7,}[0-9])' then
    raise exception 'A sugestão não pode ter telefone, e-mail nem link.' using errcode = '22023';
  end if;
  if (select count(*) from privado.desafio_sugestoes s
       where s.perfil_id = v_eu and s.criada_em > now() - interval '1 day') >= 5 then
    raise exception 'Você já mandou 5 sugestões hoje. Amanhã dá para mandar mais.' using errcode = 'P0001';
  end if;
  insert into privado.desafio_sugestoes (perfil_id, area, situacao) values (v_eu, v_area, v_situacao);
end
$$;
revoke all on function public.desafio_sugerir(text, text) from public, anon;
grant execute on function public.desafio_sugerir(text, text) to authenticated;

-- As sugestões novas, para a equipe (as mais novas primeiro), com o tipo da conta de quem mandou.
create or replace function public.admin_desafio_sugestoes()
returns table (id uuid, area text, situacao text, conta text, criada_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select s.id, s.area, s.situacao, p.tipo::text, s.criada_em
      from privado.desafio_sugestoes s
      join public.perfis p on p.id = s.perfil_id
     where s.estado = 'nova'
     order by s.criada_em desc
     limit 300;
end
$$;
revoke all on function public.admin_desafio_sugestoes() from public, anon;
grant execute on function public.admin_desafio_sugestoes() to authenticated;

create or replace function public.admin_desafio_sugestoes_lidas(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  update privado.desafio_sugestoes set estado = 'lida' where id = any ((coalesce(p_ids, '{}'::uuid[]))[1:300]);
end
$$;
revoke all on function public.admin_desafio_sugestoes_lidas(uuid[]) from public, anon;
grant execute on function public.admin_desafio_sugestoes_lidas(uuid[]) to authenticated;

select privado.migracao_aplicada('20271218120000_desafio_sugestoes');
