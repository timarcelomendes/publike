-- O chat das curtidas sem estourar o tempo (03/12/2026, Marcelo: Admin › Curtidas levava 9 a 13 s e o log dizia
-- "falha ao ler o chat das curtidas: canceling statement due to statement timeout"). Pode rodar de novo.
-- O que mudou: a junção das mensagens era um "OU" (as da vaga OU as da conversa direta da dupla), e com "OU" o banco não
-- usa os índices: lia as mensagens inteiras para cada curtida. Agora são duas buscas separadas, cada uma no seu índice
-- (mensagens_conversa_idx e mensagens_conversa_dupla_idx), juntadas sem repetir a mesma mensagem; a conversa da dupla
-- vem pela chave única (conta_a < conta_b). As duas respostas ("respondeu") saem de uma passada só, sem uma subconsulta
-- por linha. O resultado é o mesmo da versão de 20270314120000_chat_nas_curtidas.sql.

create or replace function public.admin_chat_das_curtidas(p_anuncios uuid[])
returns table (anuncio_id uuid, perfil_id uuid, empresa_escreveu_em timestamptz, pessoa_escreveu_em timestamptz,
               pessoa_respondeu_em timestamptz, empresa_respondeu_em timestamptz, humanas integer,
               automaticas integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (privado.eh_admin() or public.eh_moderador()) then
    raise exception 'Só o admin e a moderação veem isso.' using errcode = '42501';
  end if;
  return query
  with c as materialized (
    select cu.anuncio_id, cu.perfil_id, cu.criado_em, a.autor_id,
           (select cv.id from public.conversas cv
             where cv.conta_a = least(a.autor_id, cu.perfil_id) and cv.conta_b = greatest(a.autor_id, cu.perfil_id))
             as conversa_id
      from public.curtidas cu join public.anuncios a on a.id = cu.anuncio_id
     where cu.anuncio_id = any ((coalesce(p_anuncios, '{}'))[1:1000]) and cu.status in ('match', 'desfeito')
  ), m as materialized (
    -- a mesma mensagem pode estar nas duas buscas (da vaga e na conversa da dupla): conta uma vez
    select distinct on (u.anuncio_id, u.perfil_id, u.id) u.anuncio_id, u.perfil_id, u.da_pessoa, u.automatica, u.criado_em
      from (
        select c.anuncio_id, c.perfil_id, x.id, x.autor_id = c.perfil_id as da_pessoa, x.automatica, x.criado_em
          from c join public.mensagens x on x.anuncio_id = c.anuncio_id and x.perfil_id = c.perfil_id
        union all
        select c.anuncio_id, c.perfil_id, x.id, x.autor_id = c.perfil_id, x.automatica, x.criado_em
          from c join public.mensagens x on x.conversa_id = c.conversa_id and x.criado_em >= c.criado_em
         where c.conversa_id is not null
      ) u
  ), p as (
    -- as primeiras de cada lado
    select m.anuncio_id, m.perfil_id,
           min(m.criado_em) filter (where not m.da_pessoa and not m.automatica) as empresa_em,
           min(m.criado_em) filter (where m.da_pessoa) as pessoa_em,
           min(m.criado_em) filter (where not m.da_pessoa) as primeira_da_empresa,
           count(*) filter (where not m.automatica)::integer as humanas,
           count(*) filter (where m.automatica)::integer as automaticas
      from m group by m.anuncio_id, m.perfil_id
  )
  select p.anuncio_id, p.perfil_id, p.empresa_em, p.pessoa_em,
         -- a pessoa respondeu: escreveu depois da primeira mensagem do lado da empresa (gente ou automática)
         min(m.criado_em) filter (where m.da_pessoa and m.criado_em > p.primeira_da_empresa),
         -- a empresa respondeu: alguém dela escreveu depois da primeira mensagem da pessoa
         min(m.criado_em) filter (where not m.da_pessoa and not m.automatica and m.criado_em > p.pessoa_em),
         p.humanas, p.automaticas
    from p join m on m.anuncio_id = p.anuncio_id and m.perfil_id = p.perfil_id
   group by p.anuncio_id, p.perfil_id, p.empresa_em, p.pessoa_em, p.primeira_da_empresa, p.humanas, p.automaticas;
end
$$;
revoke execute on function public.admin_chat_das_curtidas(uuid[]) from public, anon;
grant execute on function public.admin_chat_das_curtidas(uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271203120000_chat_das_curtidas_rapido');
