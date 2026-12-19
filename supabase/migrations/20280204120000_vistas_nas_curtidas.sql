-- Admin › Curtidas: quem chamou a empresa de uma vaga vista no Instagram pelo WhatsApp (19/12/2026). A vaga vista não
-- tem curtida (o botão abre o WhatsApp do post e conta em privado.idas_ao_site); estas linhas entram na mesma lista,
-- com a marca "WhatsApp da vaga vista", e dizem se o currículo foi junto (migração 20280203120000) e se a empresa abriu.
-- A moderação (com login) e o admin (no computador do dono, com a chave de serviço) leem a mesma função.

create or replace function public.moderacao_idas_as_vagas_vistas(p_desde timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.eh_moderador() or coalesce((select auth.jwt() ->> 'role'), '') = 'service_role') then
    raise exception 'Só a moderação vê as curtidas.' using errcode = '42501';
  end if;
  return (
    with i as (
      -- quem tem conta: uma linha por pessoa e vaga (a ida mais nova); sem conta: cada ida
      select distinct on (coalesce(x.perfil_id::text, x.id::text), x.anuncio_id)
             x.id, x.anuncio_id, x.perfil_id, x.criado_em
        from privado.idas_ao_site x
        join public.anuncios an on an.id = x.anuncio_id and an.fonte_link is not null
       where p_desde is null or x.criado_em >= p_desde
       order by coalesce(x.perfil_id::text, x.id::text), x.anuncio_id, x.criado_em desc
    ),
    ultimas as (
      select * from i order by i.criado_em desc limit 300
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'criado_em', u.criado_em,
             'curtiu', (select jsonb_build_object(
                                 'id', pe.id, 'nome', pe.nome, 'tipo', pe.tipo, 'bairro', pe.bairro,
                                 'criado_em', au.created_at,
                                 'acesso', nullif(greatest(coalesce(au.last_sign_in_at, '-infinity'),
                                                           coalesce(ap.visto_em, '-infinity')), '-infinity'))
                          from public.perfis pe
                          left join auth.users au on au.id = pe.id
                          left join privado.aparelho_da_conta ap on ap.conta_id = pe.id
                         where pe.id = u.perfil_id),
             'anuncio', (select jsonb_build_object(
                                  'id', an.id, 'titulo', an.titulo, 'tipo', an.tipo, 'status', an.status,
                                  'preenchida_em', an.preenchida_em, 'expira_em', an.expira_em,
                                  'atualizado_em', an.atualizado_em,
                                  'curtidas', (select count(*) from privado.idas_ao_site y where y.anuncio_id = an.id),
                                  'de', coalesce(nullif(btrim(an.contratante), ''), '@' || an.fonte_handle),
                                  'handle', an.fonte_handle)
                           from public.anuncios an where an.id = u.anuncio_id),
             'curriculo', (select jsonb_build_object('enviado_em', c.criada_em, 'aberturas', c.aberturas,
                                                     'aberta_em', c.aberta_em)
                             from privado.curriculos_para_vagas c
                            where c.perfil_id = u.perfil_id and c.anuncio_id = u.anuncio_id)
           ) order by u.criado_em desc), '[]'::jsonb)
      from ultimas u
  );
end
$$;
revoke execute on function public.moderacao_idas_as_vagas_vistas(timestamptz) from public, anon;
grant execute on function public.moderacao_idas_as_vagas_vistas(timestamptz) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280204120000_vistas_nas_curtidas');
