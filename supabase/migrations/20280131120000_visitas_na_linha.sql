-- Quantas vezes a vaga foi aberta, para o cartão da linha do tempo das vagas sem curtir (no site da empresa e
-- vistas no Instagram), que não têm curtidas para mostrar. Só o número das vagas no ar; o contador continua
-- visível por inteiro só para quem publicou (anuncio_visitas tem RLS do autor).
create or replace function public.visitas_das_vagas(p_ids uuid[])
returns table(anuncio_id uuid, visitas integer)
language sql
stable
security definer
set search_path to ''
as $$
  select v.anuncio_id, v.total as visitas
  from public.anuncio_visitas v
  join public.anuncios a on a.id = v.anuncio_id
  where v.anuncio_id = any ((coalesce(p_ids, '{}'::uuid[]))[1:200])
    and a.tipo = 'vaga'
    and a.status = 'ativo'
    and a.preenchida_em is null
    and (a.expira_em is null or a.expira_em > now())
    and v.total > 0
$$;

revoke execute on function public.visitas_das_vagas(uuid[]) from public;
grant execute on function public.visitas_das_vagas(uuid[]) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280131120000_visitas_na_linha');
