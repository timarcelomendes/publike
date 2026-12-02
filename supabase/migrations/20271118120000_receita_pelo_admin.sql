-- A rotina da Receita pelo Admin (02/12/2026; Marcelo: "Esse parametro pode ficar no admin?", "pode fazer, é seguro?").
-- Pode rodar de novo.
--
-- O robô do GitHub (.github/workflows/empresas.yml) passa a acordar toda madrugada (2h17 de Brasília) e pergunta ao site
-- se hoje é dia: os dias da semana e a pausa ficam em Admin › Base da Receita (privado.agenda_receita; de saída, só a
-- quarta, como antes). O botão "Carregar agora" da mesma tela dispara o robô na hora pelo GitHub quando a Vercel tem a
-- chave (GITHUB_ACOES_TOKEN); sem ela, fica o pedido para a próxima madrugada, que o robô atende e apaga.

create table if not exists privado.agenda_receita (
  id boolean primary key default true check (id),
  -- 0 = domingo ... 6 = sábado, no horário de Brasília
  dias smallint[] not null default '{3}' check (dias <@ '{0,1,2,3,4,5,6}'::smallint[]),
  pausada boolean not null default false,
  pedido_em timestamptz,
  pedido_refazer boolean not null default false,
  mudada_em timestamptz,
  mudada_por uuid
);
alter table privado.agenda_receita enable row level security;
revoke all on privado.agenda_receita from public, anon, authenticated;
insert into privado.agenda_receita (id) values (true) on conflict (id) do nothing;

-- o que o robô pergunta: o que o site já tem e se hoje é dia (o pedido da tela é atendido e apagado aqui)
create or replace function public.servidor_empresas_situacao(p_chave text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  a privado.agenda_receita;
  v_dia smallint := extract(dow from now() at time zone 'America/Sao_Paulo')::smallint;
  v_pedido boolean;
begin
  perform privado.exigir_servidor(p_chave);
  select * into a from privado.agenda_receita g where g.id;
  v_pedido := a.pedido_em is not null;
  if v_pedido then
    update privado.agenda_receita g set pedido_em = null, pedido_refazer = false where g.id;
  end if;
  return jsonb_build_object(
    'pronta', (select to_char(max(c.mes), 'YYYY-MM') from privado.cargas_receita c where c.situacao = 'pronta'),
    'carregando', (select to_char(max(c.mes), 'YYYY-MM') from privado.cargas_receita c where c.situacao = 'carregando'),
    'ramos', (select count(*) from privado.ramos_funcoes),
    'agenda', jsonb_build_object(
      'hoje', v_pedido or (a.id is not null and not a.pausada and v_dia = any (a.dias)),
      'pedido', v_pedido,
      'refazer', v_pedido and coalesce(a.pedido_refazer, false),
      'pausada', coalesce(a.pausada, false)));
end
$$;

-- Admin › Base da Receita: a agenda
create or replace function public.admin_agenda_receita()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a privado.agenda_receita;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  select * into a from privado.agenda_receita g where g.id;
  return jsonb_build_object('dias', coalesce(to_jsonb(a.dias), '[3]'::jsonb), 'pausada', coalesce(a.pausada, false),
                            'pedido_em', a.pedido_em, 'pedido_refazer', coalesce(a.pedido_refazer, false),
                            'mudada_em', a.mudada_em);
end
$$;

create or replace function public.admin_agenda_receita_salvar(p_dias smallint[], p_pausada boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  if p_dias is null or not (p_dias <@ '{0,1,2,3,4,5,6}'::smallint[]) then
    raise exception 'Escolha os dias da semana.' using errcode = '22023';
  end if;
  insert into privado.agenda_receita (id, dias, pausada, mudada_em, mudada_por)
  values (true, (select coalesce(array_agg(distinct d order by d), '{}') from unnest(p_dias) d), coalesce(p_pausada, false),
          now(), auth.uid())
  on conflict (id) do update
    set dias = excluded.dias, pausada = excluded.pausada, mudada_em = excluded.mudada_em, mudada_por = excluded.mudada_por;
end
$$;

-- sem a chave do GitHub na Vercel: o pedido para a próxima madrugada (p_cancelar apaga)
create or replace function public.admin_receita_pedir(p_refazer boolean, p_cancelar boolean default false)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  insert into privado.agenda_receita (id) values (true) on conflict (id) do nothing;
  update privado.agenda_receita g
     set pedido_em = case when coalesce(p_cancelar, false) then null else now() end,
         pedido_refazer = not coalesce(p_cancelar, false) and coalesce(p_refazer, false),
         mudada_por = auth.uid()
   where g.id;
end
$$;

revoke execute on function public.admin_agenda_receita(), public.admin_agenda_receita_salvar(smallint[], boolean),
  public.admin_receita_pedir(boolean, boolean) from public, anon;
grant execute on function public.admin_agenda_receita(), public.admin_agenda_receita_salvar(smallint[], boolean),
  public.admin_receita_pedir(boolean, boolean) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271118120000_receita_pelo_admin');
