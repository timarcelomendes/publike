-- A faixa das visitas na linha do tempo (20280131120000) mostra também quando a vaga foi aberta pela última vez e
-- quantas pessoas tocaram em chamar a empresa (o WhatsApp da vaga vista ou o site da empresa; privado.idas_ao_site),
-- a pedido do Marcelo (19/12/2026). Quem tocou com conta conta uma vez; sem conta, cada toque conta.
drop function if exists public.visitas_das_vagas(uuid[]);

create function public.visitas_das_vagas(p_ids uuid[])
returns table(anuncio_id uuid, visitas integer, ultima_em timestamptz, chamaram integer, pelo_whatsapp boolean)
language sql
stable
security definer
set search_path to ''
as $$
  select v.anuncio_id,
         v.total as visitas,
         v.atualizado_em as ultima_em,
         (select count(distinct coalesce(i.perfil_id::text, i.id::text))::integer
            from privado.idas_ao_site i where i.anuncio_id = v.anuncio_id) as chamaram,
         coalesce(a.link_candidatura ~ '^https://wa\.me/', false) as pelo_whatsapp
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

select privado.migracao_aplicada('20280206130000_visitas_e_chamadas_na_linha');
