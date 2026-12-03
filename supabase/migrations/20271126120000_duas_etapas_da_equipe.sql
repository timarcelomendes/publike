-- A verificação em duas etapas da equipe (02/12/2026; Marcelo, na lista de segurança: "Todos, exceto 1"). As telas da
-- equipe no site (moderação e números) dependiam só do e-mail de quem entra: quem pegasse o link de entrar ou a senha
-- de alguém da equipe entrava como equipe. Pode rodar de novo.
--
-- 1. quem é da equipe e ativou o app autenticador (o TOTP do Supabase) só usa os poderes da equipe depois de digitar o
--    código na sessão (o "aal2" do token). Vale no banco: eh_moderador() e pode_ver_painel_no_site() pedem isso, e
--    todas as funções, políticas e telas da equipe passam por elas
-- 2. privado.duas_etapas_da_equipe.exigir: ligado (Admin › Moderadores, só no computador do dono), quem é da equipe e
--    ainda não ativou também fica sem os poderes até ativar. Só liga quando toda a equipe já ativou
-- 3. public.duas_etapas_da_equipe(): para a tela (o menu, o /perfil e o código no /admin)
-- 4. Admin › Moderadores: quem já ativou e o "exigir de toda a equipe" (admin_duas_etapas, admin_exigir_duas_etapas)

-- 2. -------------------------------------------------------------------------------------------------------------------
create table if not exists privado.duas_etapas_da_equipe (
  id boolean primary key default true check (id),
  exigir boolean not null default false,
  mudado_em timestamptz not null default now()
);
alter table privado.duas_etapas_da_equipe enable row level security;
revoke all on table privado.duas_etapas_da_equipe from public, anon, authenticated;
insert into privado.duas_etapas_da_equipe (id) values (true) on conflict (id) do nothing;

-- 1. -------------------------------------------------------------------------------------------------------------------
-- quem tem os poderes da equipe no site: moderador, ou a conta @publike.org confirmada liberada para os números
create or replace function privado.equipe_com_poderes()
returns table (usuario_id uuid, moderador boolean, numeros boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id, bool_or(x.moderador), bool_or(x.numeros)
    from (select m.perfil_id as id, true as moderador, false as numeros
            from public.moderadores m
          union all
          select p.usuario_id, false, true
            from privado.painel_no_site p
            join auth.users u on u.id = p.usuario_id
           where u.email_confirmed_at is not null and lower(u.email) like '%@publike.org') x
   group by x.id
$$;
revoke all on function privado.equipe_com_poderes() from public, anon, authenticated;

-- a sessão pode usar os poderes da equipe: digitou o código do app (aal2), ou não ativou e a equipe ainda não exige
create or replace function privado.sessao_da_equipe_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') = 'aal2'
      or (not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
          and not coalesce((select d.exigir from privado.duas_etapas_da_equipe d where d.id), false))
$$;

create or replace function public.eh_moderador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.moderadores m where m.perfil_id = (select auth.uid()))
     and privado.sessao_da_equipe_ok()
$$;

create or replace function privado.pode_ver_painel_no_site()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from privado.painel_no_site p
      join auth.users u on u.id = p.usuario_id
     where p.usuario_id = auth.uid()
       and u.email_confirmed_at is not null
       and lower(u.email) like '%@publike.org'
  )
     and privado.sessao_da_equipe_ok()
$$;

-- 3. -------------------------------------------------------------------------------------------------------------------
-- nulo para quem não é da equipe. sessao_ok falso: a tela pede o código ('ativou') ou que ative (a equipe exige)
create or replace function public.duas_etapas_da_equipe()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'moderador', e.moderador,
           'numeros', e.numeros,
           'ativou', exists (select 1 from auth.mfa_factors f where f.user_id = e.usuario_id and f.status = 'verified'),
           'exigida', coalesce((select d.exigir from privado.duas_etapas_da_equipe d where d.id), false),
           'sessao_ok', privado.sessao_da_equipe_ok())
    from privado.equipe_com_poderes() e
   where e.usuario_id = (select auth.uid())
$$;
revoke execute on function public.duas_etapas_da_equipe() from public, anon;
grant execute on function public.duas_etapas_da_equipe() to authenticated, service_role;

-- 4. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_duas_etapas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return jsonb_build_object(
    'exigir', coalesce((select d.exigir from privado.duas_etapas_da_equipe d where d.id), false),
    'pessoas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'usuario_id', e.usuario_id,
               'nome', coalesce(p.nome, u.email),
               'email', u.email,
               'moderador', e.moderador,
               'numeros', e.numeros,
               'fatores', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nome', f.friendly_name,
                                                                        'desde', f.created_at) order by f.created_at)
                                      from auth.mfa_factors f
                                     where f.user_id = e.usuario_id and f.status = 'verified'), '[]'::jsonb))
             order by coalesce(p.nome, u.email))
        from privado.equipe_com_poderes() e
        left join public.perfis p on p.id = e.usuario_id
        left join auth.users u on u.id = e.usuario_id), '[]'::jsonb));
end
$$;
revoke execute on function public.admin_duas_etapas() from public, anon, authenticated;
grant execute on function public.admin_duas_etapas() to service_role;

create or replace function public.admin_exigir_duas_etapas(p_exigir boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_faltam text;
begin
  perform privado.exigir_admin();
  if coalesce(p_exigir, false) then
    select string_agg(coalesce(p.nome, u.email, e.usuario_id::text), ', ' order by coalesce(p.nome, u.email)) into v_faltam
      from privado.equipe_com_poderes() e
      left join public.perfis p on p.id = e.usuario_id
      left join auth.users u on u.id = e.usuario_id
     where not exists (select 1 from auth.mfa_factors f where f.user_id = e.usuario_id and f.status = 'verified');
    if v_faltam is not null then
      raise exception 'Ainda falta ativar: %. Quem não ativou ficaria sem as telas da equipe.', v_faltam
        using errcode = 'P0001', hint = 'faltam';
    end if;
  end if;
  update privado.duas_etapas_da_equipe set exigir = coalesce(p_exigir, false), mudado_em = now() where id;
end
$$;
revoke execute on function public.admin_exigir_duas_etapas(boolean) from public, anon, authenticated;
grant execute on function public.admin_exigir_duas_etapas(boolean) to service_role;

select privado.migracao_aplicada('20271126120000_duas_etapas_da_equipe');
