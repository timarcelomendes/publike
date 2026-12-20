-- Admin › Vagas vistas: trocar a página e o post de uma vaga vista já publicada (20/12/2026: a da Bluetech saiu com a
-- página errada, e não dava para corrigir sem tirar do ar). A página tem de estar na lista, ativa. Pode rodar de novo.

create or replace function public.admin_vagas_vistas_origem(p_anuncio uuid, p_handle text, p_link text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
  v_link text := btrim(coalesce(p_link, ''));
begin
  if not exists (select 1 from privado.fontes_de_vagas f where f.handle = v_handle and f.ativa) then
    raise exception 'Essa página não está na lista das fontes (Admin › Vagas vistas).'
      using errcode = 'P0001', hint = 'fonte_handle';
  end if;
  if v_link !~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%-]+$' or char_length(v_link) > 300 then
    raise exception 'Cole o link do post (instagram.com/p/...).' using errcode = 'P0001', hint = 'fonte_link';
  end if;
  update public.anuncios
     set fonte_handle = v_handle, fonte_link = v_link
   where id = p_anuncio and fonte_link is not null;
  return found;
end;
$$;
revoke execute on function public.admin_vagas_vistas_origem(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_origem(uuid, text, text) to service_role;

-- a vaga da Bluetech: o post (instagram.com/p/DhJZFJMtmVf) é do @vagascontabeisgo, e a vaga saiu como do @empregagyn
update public.anuncios
   set fonte_handle = 'vagascontabeisgo'
 where id = '7b9635d1-bee5-4228-a15f-85569a8e641e'
   and fonte_handle = 'empregagyn'
   and fonte_link = 'https://www.instagram.com/p/DhJZFJMtmVf/';

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280207140000_vaga_vista_editar_origem');
