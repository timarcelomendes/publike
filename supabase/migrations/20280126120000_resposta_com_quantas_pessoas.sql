-- Quantas pessoas responderam "A empresa te respondeu?" (17/12/2026, Marcelo, sobre a Crescere: "Engraçado que ela
-- sempre publica, parece ter retorno"). Rode depois de 20280124120000_email_sem_vaga.sql. Pode rodar de novo.
--
-- resposta_de_quem_publica(ids) devolve também te_respostas: quantas respostas (sim e "ainda não", 90 dias) há por trás
-- de te_taxa. Com ela, o site só põe no fim da lista quem teve 20 respostas ou mais (src/lib/relevancia.ts,
-- pontosDeResposta): a Crescere caiu com 12 (3 sim e 9 "ainda não"), e no contato direto a conversa segue fora do
-- Publike. O resto da função é o da 20280115120000_resposta_pelas_pessoas.sql.
-- O site sem esta mudança continua funcionando (lê só o que já lia).

drop function if exists public.resposta_de_quem_publica(uuid[]);

create function public.resposta_de_quem_publica(p_autores uuid[])
returns table (autor_id uuid, taxa numeric, horas numeric, automaticas numeric, diretas numeric, parado boolean,
               te_taxa numeric, te_respostas integer)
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
           as te_taxa,
         (select p.total::integer from pessoas p where p.autor_id = c.autor_id) as te_respostas
    from c
   group by c.autor_id
  having count(*) >= 5
$$;
revoke execute on function public.resposta_de_quem_publica(uuid[]) from public;
grant execute on function public.resposta_de_quem_publica(uuid[]) to anon, authenticated;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280126120000_resposta_com_quantas_pessoas');
