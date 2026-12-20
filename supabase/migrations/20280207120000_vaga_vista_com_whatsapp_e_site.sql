-- O post que dá o WhatsApp e também o link da vaga no site da empresa (Bluetech, 20/12/2026): a vaga vista guardava
-- só um (anuncios.link_candidatura; o site, só sem WhatsApp, 20280205130000). Agora o site vai à parte, em
-- anuncios.fonte_site: o botão continua o WhatsApp (com o currículo junto), e a vaga mostra também "Ou se candidate no
-- site da empresa". Pode rodar de novo.

alter table public.anuncios
  add column if not exists fonte_site text;

comment on column public.anuncios.fonte_site is
  'A vaga vista com WhatsApp: o link da vaga no site da empresa que o post também dá (null: não dá).';

alter table public.anuncios drop constraint if exists anuncios_fonte_site_check;
alter table public.anuncios
  add constraint anuncios_fonte_site_check
    check (fonte_site is null
           or (fonte_site ~ '^https://[^[:space:]]+$'
               and fonte_site !~* '^https://(wa\.me|(www\.)?instagram\.com)/'
               and char_length(fonte_site) <= 500));

-- a página da vaga: a fonte, agora com o site
drop function if exists public.fonte_da_vaga(uuid);
create function public.fonte_da_vaga(p_anuncio uuid)
returns table(handle text, link text, codigo text, site text)
language sql
stable
security definer
set search_path to ''
as $$
  select a.fonte_handle, a.fonte_link, upper(left(replace(a.id::text, '-', ''), 6)), a.fonte_site
    from public.anuncios a
   where a.id = p_anuncio and a.fonte_link is not null and a.status <> 'removido'
$$;
revoke execute on function public.fonte_da_vaga(uuid) from public;
grant execute on function public.fonte_da_vaga(uuid) to anon, authenticated, service_role;

-- o admin: o link da vaga na lista (o site à parte, ou o da candidatura quando não há WhatsApp)
do $$
declare
  f text;
  velho text := E'case when a.link_candidatura !~ ''^https://wa\\.me/'' then a.link_candidatura end as site,';
  novo text := E'coalesce(a.fonte_site, case when a.link_candidatura !~ ''^https://wa\\.me/'' then a.link_candidatura end) as site,';
  n integer;
begin
  f := pg_get_functiondef('public.admin_vagas_vistas()'::regprocedure);
  if strpos(f, novo) > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'admin_vagas_vistas mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

-- o admin: pôr ou trocar o link da vaga numa vaga vista já publicada (a do WhatsApp; a sem WhatsApp tem o link na
-- candidatura). Vazio tira.
create or replace function public.admin_vagas_vistas_site(p_anuncio uuid, p_site text)
returns boolean
language sql
security definer
set search_path to ''
as $$
  with feito as (
    update public.anuncios
       set fonte_site = nullif(btrim(coalesce(p_site, '')), '')
     where id = p_anuncio and fonte_link is not null and link_candidatura ~ '^https://wa\.me/'
    returning id
  )
  select exists (select 1 from feito)
$$;
revoke execute on function public.admin_vagas_vistas_site(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_site(uuid, text) to service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280207120000_vaga_vista_com_whatsapp_e_site');
