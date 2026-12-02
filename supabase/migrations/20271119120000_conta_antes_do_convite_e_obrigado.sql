-- A conta antes do convite, a resposta automática da empresa e o obrigado depois de publicar (02/12/2026; Marcelo, com
-- a conversa da Oliver Consultoria: "ESSE USUARIO PUBLICOU UMA VAGA, TALVEZ PUDESSEMOS CONFERIR SE HOUVE CADASTRO ANTES DE
-- ENVIAR QUALQUER MENSAGEM E DEPOIS DE UMAS 2H DO CONTATO VER SE HOUVE PUBLICACAO E AGRADECER E DEIXAR O CANAL ABERTO").
-- Pode rodar de novo.
--
-- O caso: a agência Oliverh Consultoria recebeu às 9h o convite de uma vaga pelo número que termina em 4120, criou a
-- conta pelo WhatsApp e publicou às 10h18. Às 10h38 saiu outro convite, de outra vaga da mesma agência, para o outro
-- número dela (6711): o convite da agência tinha os três números (6711, 3801 e 4120), e o convite novo não conferia conta
-- nenhuma (só o novo contato conferia, e só pelo primeiro número). A resposta automática do WhatsApp Business dela
-- ("Oliver Consultoria agradece seu contato...") levou o "Não achei uma vaga nessa mensagem" e, às 11h24, o lembrete da
-- vaga preparada.
--
--   1. Convite nenhum (o novo, o reenvio e o novo contato) para a empresa que já tem conta de quem contrata: por
--      qualquer um dos números do convite, pelo e-mail ou pelo CNPJ (privado.convites_com_conta). Admin › Convites
--      mostra "Já tem conta" (public.admin_convites_com_conta), para o envio pelo celular da equipe. O lembrete da vaga
--      preparada também não sai para o convite de quem já tinha conta antes do contato; a conta criada na conversa do
--      próprio convite não conta (Marcelo: "De algum modo estimulou a publicação": a Kele criou a conta às 9h08, no
--      meio do convite das 9h, e foi o lembrete das 9h46 que a levou a publicar às 10h18).
--   2. A resposta automática da empresa (o site reconhece: src/lib/resposta-automatica.ts) fica marcada na conversa
--      (privado.whatsapp_conversa_mensagens.automatica) e não conta como resposta: o lembrete da vaga preparada e o
--      obrigado pedem uma mensagem de verdade da pessoa nas últimas 23 horas.
--   3. O obrigado depois de publicar: na conversa em que a conta do número publicou vaga (de 1 a 23 horas atrás, depois
--      do começo da conversa), começada há 2 horas ou mais e parada há 1 hora, dentro da janela grátis da Meta, das 8h às
--      20h, sai o obrigado com os candidatos de até agora e o canal aberto ("quando tiver outra vaga, é só mandar a foto
--      do anúncio aqui"). No máximo um a cada 30 dias por conversa; desliga em Admin › WhatsApp › Parâmetros
--      ("agradecimento_publicacao").

-- 1. A conta de quem contrata do convite -----------------------------------------------------------------------------

-- os convites ainda sem conta (usuario_id) da empresa que já tem conta de quem contrata (a de empresa, comércio ou
-- agência, ou a que já publicou vaga): pelo número (os 8 últimos dígitos, como nos convites), pelo e-mail ou pelo CNPJ.
-- `antes_do_contato`: a conta já existia quando o convite saiu (o convite ainda não mandado conta como agora)
drop function if exists privado.convites_com_conta();
create function privado.convites_com_conta()
returns table (convite_id uuid, perfil_id uuid, nome text, por text, antes_do_contato boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with contas as materialized (
    select p.id, p.nome, nullif(regexp_replace(coalesce(p.cnpj, ''), '\D', '', 'g'), '') as cnpj, p.criado_em
      from public.perfis p
     where p.tipo <> 'pessoa'
        or exists (select 1 from public.anuncios a where a.autor_id = p.id and a.tipo = 'vaga')
  ),
  numeros as materialized (
    select right(regexp_replace(ct.whatsapp, '\D', '', 'g'), 8) as fim, k.id
      from public.contatos ct
      join contas k on k.id = ct.perfil_id
     where length(regexp_replace(coalesce(ct.whatsapp, ''), '\D', '', 'g')) >= 10
    union
    select right(regexp_replace(u.phone, '\D', '', 'g'), 8), k.id
      from auth.users u
      join contas k on k.id = u.id
     where length(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g')) >= 10
  ),
  emails as materialized (
    select lower(btrim(ct.email)) as email, k.id
      from public.contatos ct
      join contas k on k.id = ct.perfil_id
     where ct.email like '%_@_%'
    union
    select lower(btrim(u.email)), k.id
      from auth.users u
      join contas k on k.id = u.id
     where u.email like '%_@_%'
  ),
  abertos as materialized (
    select c.id, c.whatsapp, lower(btrim(c.email)) as email, c.enviada_em,
           nullif(regexp_replace(coalesce(c.cnpj_receita, ''), '\D', '', 'g'), '') as cnpj
      from public.convites c
     where c.usuario_id is null
  ),
  achados as (
    select o.id as convite_id, n.id as perfil_id, 'whatsapp'::text as por
      from abertos o
      cross join lateral unnest(o.whatsapp) w
      join numeros n on n.fim = right(regexp_replace(w, '\D', '', 'g'), 8)
     where length(regexp_replace(w, '\D', '', 'g')) >= 10
    union all
    select o.id, e.id, 'email'::text
      from abertos o
      join emails e on e.email = o.email
    union all
    select o.id, k.id, 'cnpj'::text
      from abertos o
      join contas k on k.cnpj = o.cnpj
     where length(o.cnpj) = 14
  )
  select distinct on (a.convite_id) a.convite_id, a.perfil_id, k.nome, a.por,
         k.criado_em < coalesce(o.enviada_em, now())
    from achados a
    join contas k on k.id = a.perfil_id
    join abertos o on o.id = a.convite_id
   order by a.convite_id, (k.criado_em < coalesce(o.enviada_em, now())) desc,
            case a.por when 'cnpj' then 1 when 'whatsapp' then 2 else 3 end, k.criado_em desc
$$;
revoke all on function privado.convites_com_conta() from public, anon, authenticated;

-- o envio pelo WhatsApp do Publike: a conta conferida em todos os convites, por todos os números (antes, só o novo
-- contato, e só pelo primeiro número)
do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.convites_whatsapp_elegiveis()'::regprocedure);
  if strpos(f, 'privado.convites_com_conta()') = 0 then
    antes := f;
    f := replace(f,
'  -- os números das contas de quem contrata
  contas as materialized (
    select distinct right(ct.whatsapp, 8) as fim
      from public.contatos ct
      join public.perfis p on p.id = ct.perfil_id
     where p.tipo <> ''pessoa'' and ct.whatsapp is not null
  )',
'  -- a empresa que já tem conta de quem contrata, por qualquer número do convite, o e-mail ou o CNPJ (migração
  -- 20271119120000)
  com_conta as materialized (
    select k.convite_id from privado.convites_com_conta() k
  )');
    f := replace(f,
'     -- o novo contato não vai para quem respondeu depois do convite (a conversa segue com o atendimento e a equipe),
     -- nem para o número que já é de uma conta de quem contrata
     and (x.motivo <> ''novo_contato''
          or (not exists (select 1 from respostas r where r.fim = x.fim and r.ultima > x.criado_em)
              and not exists (select 1 from contas k where k.fim = x.fim)))',
'     -- convite nenhum (o novo, o reenvio e o novo contato) para a empresa que já tem conta de quem contrata
     and not exists (select 1 from com_conta k where k.convite_id = x.id)
     -- o novo contato não vai para quem respondeu depois do convite (a conversa segue com o atendimento e a equipe)
     and (x.motivo <> ''novo_contato''
          or not exists (select 1 from respostas r where r.fim = x.fim and r.ultima > x.criado_em))');
    if f = antes or strpos(f, 'from contas k') > 0 or strpos(f, 'com_conta as materialized') = 0
       or strpos(f, 'from com_conta k') = 0 then
      raise exception 'privado.convites_whatsapp_elegiveis mudou: não achei as contas de quem contrata';
    end if;
    execute f;
  end if;
end
$$;

-- Admin › Convites: os convites da empresa que já tem conta, com o nome da conta e por onde achou
create or replace function public.admin_convites_com_conta()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('convite', k.convite_id, 'nome', k.nome, 'por', k.por))
                     from privado.convites_com_conta() k), '[]'::jsonb);
end
$$;
revoke execute on function public.admin_convites_com_conta() from public, anon, authenticated;
grant execute on function public.admin_convites_com_conta() to service_role;

-- 2. A resposta automática da empresa ---------------------------------------------------------------------------------

alter table privado.whatsapp_conversa_mensagens add column if not exists automatica boolean not null default false;

-- o site reconheceu a resposta automática (src/lib/resposta-automatica.ts): marca a mensagem (pelo wamid; sem ele, a
-- última da pessoa)
create or replace function public.servidor_whatsapp_resposta_automatica(p_chave text, p_conversa text, p_wamid text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  if nullif(btrim(coalesce(p_wamid, '')), '') is null then
    update privado.whatsapp_conversa_mensagens m
       set automatica = true
     where m.id = (select x.id from privado.whatsapp_conversa_mensagens x
                    where x.chave = p_conversa and x.de = 'pessoa'
                    order by x.criado_em desc, x.id desc
                    limit 1);
  else
    update privado.whatsapp_conversa_mensagens m
       set automatica = true
     where m.chave = p_conversa and m.de = 'pessoa' and m.wamid = left(p_wamid, 200);
  end if;
end
$$;
revoke execute on function public.servidor_whatsapp_resposta_automatica(text, text, text) from public;
grant execute on function public.servidor_whatsapp_resposta_automatica(text, text, text)
  to anon, authenticated, service_role;

-- o lembrete da vaga preparada (migração 20270926120000): só com uma mensagem de verdade da pessoa nas últimas 23 horas
-- e, na vaga do convite, só para quem não tinha conta de quem contrata antes do convite (a conta criada na conversa do
-- convite, para publicar, não para o lembrete)
do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_vagas_sem_publicar(text, integer)'::regprocedure);
  if strpos(f, 'not mp.automatica') = 0 then
    antes := f;
    f := replace(f,
'               and c.ultima_da_pessoa_em > now() - interval ''23 hours''
',
'               and c.ultima_da_pessoa_em > now() - interval ''23 hours''
               -- uma mensagem de verdade da pessoa (a resposta automática da empresa não conta) e, na vaga do convite, a
               -- empresa que não tinha conta de quem contrata antes do convite (migração 20271119120000)
               and exists (select 1 from privado.whatsapp_conversa_mensagens mp
                            where mp.chave = c.chave and mp.de = ''pessoa'' and not mp.automatica
                              and mp.criado_em > now() - interval ''23 hours'')
               and (v.convite_id is null
                    or v.convite_id not in (select k.convite_id from privado.convites_com_conta() k
                                             where k.antes_do_contato))
');
    if f = antes then
      raise exception 'public.servidor_vagas_sem_publicar mudou: não achei a janela da pessoa';
    end if;
    execute f;
  end if;
end
$$;

-- 3. O obrigado depois de publicar ------------------------------------------------------------------------------------

create table if not exists privado.agradecimentos_de_publicacao (
  id uuid primary key default gen_random_uuid(),
  conversa text not null,
  conta_id uuid,
  anuncio_id uuid references public.anuncios (id) on delete set null,
  criado_em timestamptz not null default now(),
  mandado_em timestamptz,
  falhou text check (falhou is null or char_length(falhou) <= 300)
);
create index if not exists agradecimentos_de_publicacao_conversa_idx
  on privado.agradecimentos_de_publicacao (conversa, criado_em desc);
alter table privado.agradecimentos_de_publicacao enable row level security;
revoke all on privado.agradecimentos_de_publicacao from public, anon, authenticated;

-- os obrigados que estão na hora (o banco escolhe e reserva; o site manda e anota)
create or replace function public.servidor_agradecimentos_de_publicacao(p_chave text, p_limite integer default 20,
                                                                        p_agora boolean default false)
returns table (id uuid, conversa text, numero text, nome text, anuncio_id uuid, titulo text, vagas integer,
               candidatos integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  cfg privado.config_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_whatsapp c where c.id;
  if not found or not cfg.ativo or 'agradecimento_publicacao' = any (cfg.tipos_desligados) then
    return;
  end if;
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return;
  end if;
  return query
  with recentes as materialized (
    -- as vagas no ar publicadas de 1 a 23 horas atrás
    select a.id, a.autor_id, a.titulo, a.criado_em
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo'
       and a.criado_em between now() - interval '23 hours' and now() - interval '1 hour'
  ),
  autores as materialized (
    select distinct r.autor_id from recentes r
  ),
  numeros as materialized (
    -- os números de quem publicou: o contato, o celular do login e os convites que viraram a conta
    select au.autor_id, privado.chave_do_numero(ct.whatsapp) as chave
      from autores au
      join public.contatos ct on ct.perfil_id = au.autor_id
     where ct.whatsapp is not null
    union
    select au.autor_id, privado.chave_do_numero(u.phone)
      from autores au
      join auth.users u on u.id = au.autor_id
     where coalesce(u.phone, '') <> ''
    union
    select au.autor_id, privado.chave_do_numero('55' || w)
      from autores au
      join public.convites c on c.usuario_id = au.autor_id
      cross join lateral unnest(c.whatsapp) w
  ),
  paradas as materialized (
    select distinct privado.chave_do_numero(w.numero) as chave
      from privado.whatsapp_permissoes w where w.cancelado_em is not null
  ),
  escolhidas as materialized (
    select distinct on (cv.chave) cv.chave, cv.numero, cv.nome, n.autor_id,
           (select r.id from recentes r where r.autor_id = n.autor_id order by r.criado_em desc limit 1) as anuncio_id,
           (select r.titulo from recentes r where r.autor_id = n.autor_id order by r.criado_em desc limit 1) as titulo,
           (select count(*) from recentes r where r.autor_id = n.autor_id)::integer as vagas,
           (select count(*) from public.curtidas k join recentes r on r.id = k.anuncio_id
             where r.autor_id = n.autor_id)::integer as candidatos
      from numeros n
      join privado.whatsapp_conversas cv on cv.chave = n.chave
     where coalesce(n.chave, '') <> ''
       and cv.situacao = 'robo'
       and cv.avisos_parados_em is null
       -- umas 2 horas depois do contato, sem interromper a conversa (parada há 1 hora)
       and cv.criado_em < now() - interval '2 hours'
       and cv.ultima_em < now() - interval '1 hour'
       -- a conversa veio antes da vaga: o contato foi por aqui
       and cv.criado_em < (select max(r.criado_em) from recentes r where r.autor_id = n.autor_id)
       -- de graça: uma mensagem de verdade da pessoa nas últimas 23 horas (a resposta automática não conta)
       and cv.ultima_da_pessoa_em > now() - interval '23 hours'
       and exists (select 1 from privado.whatsapp_conversa_mensagens mp
                    where mp.chave = cv.chave and mp.de = 'pessoa' and not mp.automatica
                      and mp.criado_em > now() - interval '23 hours')
       and (cfg.para_todos or privado.chave_do_numero(cv.numero) = any (
              select privado.chave_do_numero(t) from unnest(cfg.numeros_teste) t))
       and not exists (select 1 from paradas pa where pa.chave = cv.chave)
       -- um a cada 30 dias por conversa
       and not exists (select 1 from privado.agradecimentos_de_publicacao g
                        where g.conversa = cv.chave and g.criado_em > now() - interval '30 days')
     order by cv.chave, n.autor_id
     limit greatest(1, least(coalesce(p_limite, 20), 50))
  ),
  reservadas as (
    insert into privado.agradecimentos_de_publicacao (conversa, conta_id, anuncio_id)
    select e.chave, e.autor_id, e.anuncio_id from escolhidas e
    returning privado.agradecimentos_de_publicacao.id, privado.agradecimentos_de_publicacao.conversa
  )
  select r.id, e.chave, e.numero, e.nome, e.anuncio_id, e.titulo, e.vagas, e.candidatos
    from escolhidas e
    join reservadas r on r.conversa = e.chave;
end
$$;

create or replace function public.servidor_agradecimento_mandado(p_chave text, p_id uuid, p_falhou text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  update privado.agradecimentos_de_publicacao g
     set mandado_em = case when nullif(btrim(coalesce(p_falhou, '')), '') is null then now() end,
         falhou = left(nullif(btrim(coalesce(p_falhou, '')), ''), 300)
   where g.id = p_id;
end
$$;

revoke execute on function public.servidor_agradecimentos_de_publicacao(text, integer, boolean),
  public.servidor_agradecimento_mandado(text, uuid, text) from public;
grant execute on function public.servidor_agradecimentos_de_publicacao(text, integer, boolean),
  public.servidor_agradecimento_mandado(text, uuid, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271119120000_conta_antes_do_convite_e_obrigado');
