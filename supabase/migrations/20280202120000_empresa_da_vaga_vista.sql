-- Admin › Vagas vistas: corrigir o nome da empresa da vaga vista já publicada (18/12/2026). Vazio, a vaga volta a
-- mostrar o @ da página. A regra de quem contrata (anuncios_contratante) continua valendo: sem telefone nem link.
create or replace function public.admin_vagas_vistas_empresa(p_anuncio uuid, p_empresa text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with feito as (
    update public.anuncios
       set contratante = nullif(left(btrim(coalesce(p_empresa, '')), 120), '')
     where id = p_anuncio and fonte_link is not null
    returning id
  )
  select exists (select 1 from feito)
$$;

revoke execute on function public.admin_vagas_vistas_empresa(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_vagas_vistas_empresa(uuid, text) to service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280202120000_empresa_da_vaga_vista');
