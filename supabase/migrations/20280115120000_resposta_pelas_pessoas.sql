-- O feed mede a resposta da empresa pelo que as pessoas dizem quando o contato abre sozinho (15/12/2026, Marcelo;
-- claude/plano-filtro-antes-do-whatsapp.md, Parte 3). Rode depois de 20280114120000_comunidade.sql. Pode rodar de novo.
--
-- resposta_de_quem_publica(ids) devolve também te_taxa: das respostas de "A empresa te respondeu?" nas vagas da conta,
-- nos últimos 90 dias, a parte que disse sim (contra o "ainda não", como o selo "Responde rápido" em
-- privado.selos_calculados). Só com 5 respostas ou mais; com menos, null.
-- No contato direto, a candidatura vira match na hora e contava como respondida em 0 hora: em 15/12, 43 das 44 contas
-- com os 6 pontos de "responde rápido" no "Para você" eram assim. Com metade ou mais das respostas automáticas, o site
-- passa a usar te_taxa (src/lib/relevancia.ts, pontosDeResposta). O resto da função não muda (com a 20271212120000: sem
-- as curtidas só de interesse).
-- O site sem esta mudança continua funcionando (lê só o que já lia). O site novo sem ela deixa a conta automática
-- neutra.

drop function if exists public.resposta_de_quem_publica(uuid[]);

create function public.resposta_de_quem_publica(p_autores uuid[])
returns table (autor_id uuid, taxa numeric, horas numeric, automaticas numeric, diretas numeric, parado boolean,
               te_taxa numeric)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select a.autor_id,
           (cu.status <> 'pendente' or cu.aceita_em is not null) as respondida,
           cu.respondida_por,
           extract(epoch from (coalesce(cu.aceita_em, cu.respondida_em) - cu.criado_em)) / 3600 as horas
      from public.curtidas cu
      join public.anuncios a on a.id = cu.anuncio_id
     where a.autor_id = any (p_autores[1:100])
       and a.tipo = 'vaga'
       and cu.criado_em > now() - interval '30 days'
       and (cu.status <> 'pendente' or cu.aceita_em is not null or cu.criado_em < now() - interval '3 days')
       and not (cu.status = 'pendente' and cu.interesse_em is not null)
  ),
  -- o último acesso da conta e da equipe: o login (auth.users) ou a última página aberta (privado.aparelho_da_conta)
  quem as (
    select x.autor_id, x.autor_id as pessoa from (select distinct c.autor_id from c) x
    union
    select e.agencia_id, e.membro_id from public.equipe_agencia e
     where e.agencia_id in (select c.autor_id from c)
  ),
  acesso as (
    select q.autor_id,
           max(greatest(coalesce(u.last_sign_in_at, '-infinity'), coalesce(ap.visto_em, '-infinity'))) as em
      from quem q
      join auth.users u on u.id = q.pessoa
      left join privado.aparelho_da_conta ap on ap.conta_id = q.pessoa
     group by q.autor_id
  ),
  -- "A empresa te respondeu?" (migração 20270526120000) nas vagas da conta, nos últimos 90 dias: o sim contra o "ainda
  -- não", como o selo. O "desisti" não conta
  pessoas as (
    select a.autor_id,
           count(*) filter (where t.resposta = 'sim') as sim,
           count(*) filter (where t.resposta in ('sim', 'ainda_nao')) as total
      from privado.te_respondeu t
      join public.anuncios a on a.id = t.anuncio_id
     where a.autor_id in (select c.autor_id from c)
       and t.respondida_em > now() - interval '90 days'
     group by a.autor_id
  )
  select c.autor_id,
         round(count(*) filter (where c.respondida)::numeric / count(*), 1) as taxa,
         round((percentile_cont(0.5) within group (order by c.horas)
                  filter (where c.respondida and c.horas is not null and c.horas >= 0))::numeric, 0) as horas,
         round(count(*) filter (where c.respondida and c.respondida_por in ('direto', 'automacao', 'regra', 'publike'))::numeric
               / greatest(count(*) filter (where c.respondida), 1), 1) as automaticas,
         round(count(*) filter (where c.respondida and c.respondida_por = 'direto')::numeric
               / greatest(count(*) filter (where c.respondida), 1), 1) as diretas,
         coalesce((select ac.em from acesso ac where ac.autor_id = c.autor_id), '-infinity') < now() - interval '7 days'
           as parado,
         (select round(p.sim::numeric / p.total, 2) from pessoas p where p.autor_id = c.autor_id and p.total >= 5)
           as te_taxa
    from c
   group by c.autor_id
  having count(*) >= 5
$$;
revoke execute on function public.resposta_de_quem_publica(uuid[]) from public;
grant execute on function public.resposta_de_quem_publica(uuid[]) to anon, authenticated;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280115120000_resposta_pelas_pessoas');
