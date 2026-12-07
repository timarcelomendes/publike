-- Quantas vezes e quantas pessoas abrem algumas telas, por dia (07/12/2026, Marcelo: "a ideia era saber se ela de fato
-- vale a pena, pensei em colocar a nova feature lá no menu"). O Desafio entra no menu no lugar do Descobrir, e as duas
-- telas passam a ser contadas para comparar. Do mesmo jeito do contador do site: o banco guarda só um código do dia (o
-- IP e o navegador misturados com o sorteio do dia, apagado no dia seguinte), então dá para contar pessoas de cada dia,
-- mas não juntar a mesma pessoa em dias diferentes. Conta também a troca de tela dentro do site (o toque no menu), que o
-- contador do site não vê.

create table if not exists privado.visitas_tela (
  dia date not null,
  tela text not null check (tela in ('desafio', 'descobrir')),
  visitante bytea not null,
  com_conta boolean not null default false,
  vezes integer not null default 1,
  primary key (dia, tela, visitante)
);
alter table privado.visitas_tela enable row level security;
revoke all on table privado.visitas_tela from public, anon, authenticated;

create or replace function public.contar_visita_tela(p_tela text, p_ip text, p_navegador text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  s text;
begin
  if p_tela not in ('desafio', 'descobrir') or coalesce(p_ip, '') = '' or length(p_ip) > 64 then
    return;
  end if;
  insert into privado.sorteio_acessos (dia) values (hoje) on conflict (dia) do nothing;
  select a.sorteio into s from privado.sorteio_acessos a where a.dia = hoje;
  -- trava contra enxurrada: um dia normal fica muito abaixo disso
  if (select count(*) from privado.visitas_tela v where v.dia = hoje and v.tela = p_tela) >= 50000 then
    return;
  end if;
  insert into privado.visitas_tela as v (dia, tela, visitante, com_conta)
  values (hoje, p_tela, sha256(convert_to(s || '|' || p_ip || '|' || left(coalesce(p_navegador, ''), 300), 'UTF8')),
          (select auth.uid()) is not null)
  on conflict (dia, tela, visitante) do update
    set vezes = least(v.vezes + 1, 1000),
        com_conta = v.com_conta or excluded.com_conta;
end
$$;
revoke execute on function public.contar_visita_tela(text, text, text) from public;
grant execute on function public.contar_visita_tela(text, text, text) to anon, authenticated;

-- Para a equipe: pessoas e aberturas de cada tela por dia, nos últimos dias.
create or replace function public.admin_visitas_tela(p_dias integer default 30)
returns table (dia date, tela text, pessoas integer, com_conta integer, aberturas integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return query
    select v.dia, v.tela, count(*)::integer, count(*) filter (where v.com_conta)::integer, sum(v.vezes)::integer
      from privado.visitas_tela v
     where v.dia > (now() at time zone 'America/Sao_Paulo')::date - least(greatest(coalesce(p_dias, 30), 1), 365)
     group by v.dia, v.tela
     order by v.dia desc, v.tela;
end
$$;
revoke all on function public.admin_visitas_tela(integer) from public, anon;
grant execute on function public.admin_visitas_tela(integer) to authenticated;

select privado.migracao_aplicada('20271219120000_visitas_de_tela');
