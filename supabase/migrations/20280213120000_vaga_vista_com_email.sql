-- O post que pede o currículo por e-mail (24/12/2026, Marcelo: "quando é email, a gente nao tem pronto"; o do Grupo
-- Nisa dá o e-mail, o assunto e o WhatsApp). A vaga vista ganha o e-mail (fonte_email) e o assunto que o post pede
-- (fonte_assunto): sozinho, é o jeito de se candidatar; com o WhatsApp ou o site, aparece junto. Só com o e-mail, o
-- link da candidatura é a própria página da vaga, que mostra o e-mail (o robô, as listas e as curtidas já levam para
-- lá). Pode rodar de novo.

alter table public.anuncios
  add column if not exists fonte_email text,
  add column if not exists fonte_assunto text;
comment on column public.anuncios.fonte_email is 'A vaga vista: o e-mail que o post dá para mandar o currículo.';
comment on column public.anuncios.fonte_assunto is 'A vaga vista: o assunto que o post pede no e-mail (null: não pede).';

alter table public.anuncios drop constraint if exists anuncios_fonte_email_check;
alter table public.anuncios
  add constraint anuncios_fonte_email_check
    check ((fonte_email is null
            or (fonte_email ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' and char_length(fonte_email) <= 160))
           and (fonte_assunto is null
                or (fonte_email is not null and char_length(fonte_assunto) between 1 and 120
                    and fonte_assunto !~ '[[:cntrl:]]')));

-- o gatilho: sem a fonte, sem o e-mail; só com o e-mail, o link é a página da vaga
do $$
declare
  t record;
  f text;
  n integer;
begin
  f := pg_get_functiondef('privado.vaga_vista()'::regprocedure);
  if strpos(f, 'fonte_email') = 0 then
    for t in
      select * from (values
        (E'    new.fonte_handle := null;\n',
         E'    new.fonte_handle := null;\n    new.fonte_email := null;\n    new.fonte_assunto := null;\n'),
        (E'  new.fonte_link := btrim(new.fonte_link);\n',
         E'  new.fonte_link := btrim(new.fonte_link);\n'
           || E'  if new.link_candidatura ~ ''^https://publike\\.org/'' then\n'
           || E'    if new.fonte_email is null then\n'
           || E'      raise exception ''Escreva o WhatsApp, o link da vaga ou o e-mail do post.''\n'
           || E'        using errcode = ''P0001'', hint = ''contato'';\n'
           || E'    end if;\n'
           || E'    new.link_candidatura := ''https://publike.org/anuncio/'' || new.id;\n'
           || E'  end if;\n')
      ) as v(velho, novo)
    loop
      n := (length(f) - length(replace(f, t.velho, ''))) / length(t.velho);
      if n <> 1 then
        raise exception 'privado.vaga_vista mudou: esperava 1 vez o trecho a trocar, achei %', n;
      end if;
      f := replace(f, t.velho, t.novo);
    end loop;
    execute f;
  end if;
end
$$;
drop trigger if exists anuncios_vista on public.anuncios;
create trigger anuncios_vista
  before insert or update of fonte_link, fonte_handle, autor_id, link_candidatura, prazo_dias, contratante, fonte_email
  on public.anuncios
  for each row execute function privado.vaga_vista();

-- a página da vaga: a fonte, agora com o e-mail
drop function if exists public.fonte_da_vaga(uuid);
create function public.fonte_da_vaga(p_anuncio uuid)
returns table(handle text, link text, codigo text, site text, email text, assunto text)
language sql
stable
security definer
set search_path to ''
as $$
  select a.fonte_handle, a.fonte_link, upper(left(replace(a.id::text, '-', ''), 6)), a.fonte_site,
         a.fonte_email, a.fonte_assunto
    from public.anuncios a
   where a.id = p_anuncio and a.fonte_link is not null and a.status <> 'removido'
$$;
revoke execute on function public.fonte_da_vaga(uuid) from public;
grant execute on function public.fonte_da_vaga(uuid) to anon, authenticated, service_role;

-- o admin: o e-mail na lista, e a página da vaga não conta como o site da empresa
do $$
declare
  f text;
  velho text := E'coalesce(a.fonte_site, case when a.link_candidatura !~ ''^https://wa\\.me/'' then a.link_candidatura end) as site,';
  novo text := E'coalesce(a.fonte_site, case when a.link_candidatura !~ ''^https://(wa\\.me|publike\\.org)/'' then a.link_candidatura end) as site,\n'
    || E'                      a.fonte_email as email, a.fonte_assunto as assunto,';
  n integer;
begin
  f := pg_get_functiondef('public.admin_vagas_vistas()'::regprocedure);
  if strpos(f, 'a.fonte_email as email') > 0 then
    return;
  end if;
  n := (length(f) - length(replace(f, velho, ''))) / length(velho);
  if n <> 1 then
    raise exception 'admin_vagas_vistas mudou: esperava 1 vez o trecho a trocar, achei %', n;
  end if;
  execute replace(f, velho, novo);
end
$$;

-- o admin: trocar o contato de uma vaga já publicada, com o e-mail (a de 3 dados, 20280207130000, continua valendo
-- para o admin que ainda não atualizou)
create or replace function public.admin_vagas_vistas_contato(
  p_anuncio uuid, p_whatsapp text, p_site text, p_email text, p_assunto text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_zap text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_site text := nullif(btrim(coalesce(p_site, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_assunto text := nullif(btrim(coalesce(p_assunto, '')), '');
begin
  if v_zap <> '' and v_zap !~ '^55' then
    v_zap := '55' || v_zap;
  end if;
  if v_zap = '' then
    v_zap := null;
  elsif v_zap !~ '^55[1-9][0-9]{9,10}$' then
    raise exception 'Escreva o WhatsApp com o DDD.' using errcode = 'P0001', hint = 'whatsapp';
  end if;
  if v_zap is null and v_site is null and v_email is null then
    raise exception 'Escreva o WhatsApp, o link da vaga ou o e-mail do post.' using errcode = 'P0001', hint = 'contato';
  end if;
  update public.anuncios
     set link_candidatura = coalesce('https://wa.me/' || v_zap, v_site, 'https://publike.org/anuncio/' || id),
         fonte_site = case when v_zap is not null then v_site end,
         fonte_email = v_email,
         fonte_assunto = case when v_email is not null then v_assunto end
   where id = p_anuncio and fonte_link is not null;
  return found;
end;
$$;
revoke execute on function public.admin_vagas_vistas_contato(uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_contato(uuid, text, text, text, text) to service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280213120000_vaga_vista_com_email');
