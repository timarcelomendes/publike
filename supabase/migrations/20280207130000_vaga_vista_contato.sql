-- Admin › Vagas vistas: trocar o WhatsApp e o link da vaga de uma vaga vista já publicada (20/12/2026: a da Bluetech
-- saiu só com o link, e o post dá os dois). Com WhatsApp, ele é a candidatura e o link vai à parte (fonte_site,
-- 20280207120000); sem WhatsApp, o link é a candidatura. Pode rodar de novo.

create or replace function public.admin_vagas_vistas_contato(p_anuncio uuid, p_whatsapp text, p_site text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_zap text := regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g');
  v_site text := nullif(btrim(coalesce(p_site, '')), '');
begin
  if v_zap <> '' and v_zap !~ '^55' then
    v_zap := '55' || v_zap;
  end if;
  if v_zap = '' then
    v_zap := null;
  elsif v_zap !~ '^55[1-9][0-9]{9,10}$' then
    raise exception 'Escreva o WhatsApp com o DDD.' using errcode = 'P0001', hint = 'whatsapp';
  end if;
  if v_zap is null and v_site is null then
    raise exception 'Escreva o WhatsApp ou o link da vaga.' using errcode = 'P0001', hint = 'contato';
  end if;
  update public.anuncios
     set link_candidatura = coalesce('https://wa.me/' || v_zap, v_site),
         fonte_site = case when v_zap is not null then v_site end
   where id = p_anuncio and fonte_link is not null;
  return found;
end;
$$;
revoke execute on function public.admin_vagas_vistas_contato(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_contato(uuid, text, text) to service_role;

-- a vaga da Bluetech (Analista de departamento pessoal, 20/12): o WhatsApp do post, (62) 99149-6270, e o link
update public.anuncios
   set link_candidatura = 'https://wa.me/5562991496270',
       fonte_site = 'https://candidatura.bluetechfilms.com.br/vagas/analista-de-departamento-pessoal-goiania-go'
 where id = '7b9635d1-bee5-4228-a15f-85569a8e641e'
   and link_candidatura = 'https://candidatura.bluetechfilms.com.br/vagas/analista-de-departamento-pessoal-goiania-go';

-- e o nome da empresa, que o post dá (Marcelo, 20/12 16h51)
update public.anuncios
   set contratante = 'BlueTech Films'
 where id = '7b9635d1-bee5-4228-a15f-85569a8e641e'
   and contratante is null;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280207130000_vaga_vista_contato');
