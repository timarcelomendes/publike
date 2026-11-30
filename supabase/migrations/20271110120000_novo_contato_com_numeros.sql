-- O novo contato com as empresas, com os números de quem procura (30/11/2026; Marcelo: "gostaria de enviar novamente
-- mensagens, com as vagas novas que eu ver ou as mesmas ... esse contato não convida apenas para publicar, ele deve
-- mostrar quantas pessoas já curtiram a mesma vaga ou semelhante nos últimos 7 dias, quantas pessoas têm match com a
-- vaga e quantas estão prontas para assumir"; o canal: "Número oficial"). Pode rodar de novo.
--
-- Das 1.286 empresas convidadas, 51 publicaram (4%): as outras receberam uma mensagem e ficou nisso.
--
--   1. O novo contato pelo WhatsApp do Publike: o convite já enviado (pelo celular da equipe, por e-mail ou pelo
--      WhatsApp do Publike), da empresa ainda sem conta, volta 14 dias depois do último contato (7, se chegou vaga
--      nova), até 2 vezes sem vaga nova. Nunca para quem respondeu depois do convite, pediu PARAR, está numa conversa
--      com a equipe ou já tem conta de quem contrata no Publike. Teto próprio por dia (20), fora o dos convites novos;
--      um por número por dia e um envio a cada 10 minutos, como os convites.
--   2. A vaga nova da empresa que já estava na lista (a importação passa a trocar a vaga do convite; antes, ficava como
--      estava): public.convites.vaga_nova_em.
--   3. Os números do convite (public.servidor_numeros_do_convite): quem se candidatou a vagas da mesma função (a
--      família da CBO) ou da mesma área na cidade nos últimos 7 dias, quem tem o perfil (o currículo lido com a função
--      ou candidatura a ela em 30 dias) e quem já tem experiência (o currículo lido diz "pronto"). O site decide o que
--      entra na mensagem (só os números acima do mínimo).
--   4. O teste: metade das empresas recebe a mensagem com os números e metade a de sempre (privado.grupo_do_convite,
--      fixo por empresa); os envios guardam o motivo, os números e se eles foram na mensagem. Admin › Convites mostra.
--   5. A vaga preparada da conversa sai também para o convite já enviado: sem isso, o reenvio do convite que a Meta
--      recusou pelo limite (131048, migração 20271108120000) não saía ("não deu para preparar a vaga").

-- 1. Os envios: o motivo, os números e se eles foram na mensagem ----------------------------------------------------

alter table privado.convites_whatsapp_envios add column if not exists motivo text not null default 'convite';
alter table privado.convites_whatsapp_envios add column if not exists com_numeros boolean;
alter table privado.convites_whatsapp_envios add column if not exists numeros jsonb;
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'privado.convites_whatsapp_envios'::regclass
                    and conname = 'convites_whatsapp_envios_motivo_check') then
    alter table privado.convites_whatsapp_envios add constraint convites_whatsapp_envios_motivo_check
      check (motivo in ('convite', 'reenvio', 'novo_contato'));
  end if;
end
$$;

-- 2. O convite: quando chegou a vaga nova da empresa que já estava na lista -----------------------------------------

alter table public.convites add column if not exists vaga_nova_em timestamptz;

-- 3. A configuração do novo contato ---------------------------------------------------------------------------------

alter table privado.config_convites_whatsapp add column if not exists novo_contato boolean not null default true;
alter table privado.config_convites_whatsapp add column if not exists novo_contato_por_dia integer not null default 20;
alter table privado.config_convites_whatsapp add column if not exists novo_contato_dias integer not null default 14;
alter table privado.config_convites_whatsapp add column if not exists novo_contato_dias_vaga_nova integer not null default 7;
alter table privado.config_convites_whatsapp add column if not exists novo_contato_maximo integer not null default 2;
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'privado.config_convites_whatsapp'::regclass
                    and conname = 'config_convites_whatsapp_novo_contato_check') then
    alter table privado.config_convites_whatsapp add constraint config_convites_whatsapp_novo_contato_check
      check (novo_contato_por_dia between 0 and 2000 and novo_contato_dias between 3 and 90
             and novo_contato_dias_vaga_nova between 1 and 90 and novo_contato_maximo between 0 and 10);
  end if;
end
$$;

-- 4. O grupo do teste: metade das empresas com os números, metade sem (fixo por convite) -----------------------------

create or replace function privado.grupo_do_convite(p_convite uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when get_byte(decode(md5(p_convite::text), 'hex'), 0) % 2 = 0 then 'com_numeros' else 'sem_numeros' end
$$;
revoke execute on function privado.grupo_do_convite(uuid) from public;

-- 5. Quem pode receber agora (sem o horário, o teto e o intervalo, que ficam com a fila) ------------------------------

create or replace function privado.convites_whatsapp_elegiveis()
returns table (id uuid, nome text, vaga text, numero text, token text, motivo text, fim text, com_vaga_nova boolean,
               ultimo timestamptz, criado_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cfg privado.config_convites_whatsapp;
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_verde boolean;
begin
  select * into cfg from privado.config_convites_whatsapp x where x.id;
  if not found then
    return;
  end if;
  select coalesce(w.numero_qualidade, 'GREEN') = 'GREEN' into v_verde from privado.config_whatsapp w where w.id;
  return query
  with base as materialized (
    select c.id, c.nome, c.status, c.criado_em, c.vaga_nova_em, c.whatsapp, c.token, c.contato_em,
           coalesce(nullif(btrim(c.rascunho ->> 'titulo'), ''), c.vagas[1]) as vaga,
           right(c.whatsapp[1], 8) as fim,
           (select count(*) from privado.convites_whatsapp_envios e where e.convite_id = c.id) as envios,
           (select count(*) from privado.convites_whatsapp_envios e
             where e.convite_id = c.id and e.motivo = 'novo_contato' and e.falhou is null) as novos,
           -- o último contato: pelo celular da equipe, por e-mail, pelo WhatsApp do Publike ou a conversa anotada
           greatest(c.enviada_em, c.contato_em, (select max(e.criado_em) from privado.convites_whatsapp_envios e
                                                  where e.convite_id = c.id and e.falhou is null)) as ultimo
      from public.convites c
     where c.usuario_id is null and c.tipo in ('empresa', 'agencia')
       and coalesce(c.origem, '') in ('imagem', 'arquivo', 'indicacao')
       and cardinality(c.whatsapp) > 0 and c.rascunho is not null
       and coalesce(nullif(btrim(c.rascunho ->> 'titulo'), ''), c.vagas[1]) is not null
       and c.status in ('a_enviar', 'enviada')
  ),
  com_motivo as (
    select b.*,
           case
             -- o convite novo: uma vez
             when b.status = 'a_enviar' and b.envios = 0 then 'convite'
             -- o que a Meta recusou pelo limite do número (131048): mais uma vez, 12 horas depois, com a nota verde
             when coalesce(v_verde, false) and b.status = 'enviada' and b.envios = 1
                  and exists (select 1 from privado.convites_whatsapp_envios e
                                join privado.whatsapp_conversa_mensagens m on m.wamid = e.wamid
                               where e.convite_id = b.id and e.criado_em < now() - interval '12 hours'
                                 and m.status = 'falhou' and m.status_erro like '%131048%') then 'reenvio'
             -- o novo contato: 14 dias depois do último (até 2 vezes) ou 7 com vaga nova. A empresa que contou à equipe
             -- por que não publicou (Manter contato) só volta com vaga nova ou depois de 30 dias
             when cfg.novo_contato and b.status = 'enviada' and b.ultimo is not null
                  and ((b.novos < cfg.novo_contato_maximo
                        and b.ultimo < now() - make_interval(days => cfg.novo_contato_dias))
                       or (b.vaga_nova_em > b.ultimo
                           and b.ultimo < now() - make_interval(days => cfg.novo_contato_dias_vaga_nova)))
                  and (b.contato_em is null or b.contato_em < now() - interval '30 days'
                       or b.vaga_nova_em > b.contato_em) then 'novo_contato'
           end as motivo
      from base b
  ),
  -- quem respondeu na conversa do WhatsApp do Publike (a última mensagem dela, por número)
  respostas as materialized (
    select right(w.numero, 8) as fim, max(m.criado_em) as ultima
      from privado.whatsapp_conversas w
      join privado.whatsapp_conversa_mensagens m on m.chave = w.chave
     where m.de = 'pessoa'
     group by 1
  ),
  -- os números das contas de quem contrata
  contas as materialized (
    select distinct right(ct.whatsapp, 8) as fim
      from public.contatos ct
      join public.perfis p on p.id = ct.perfil_id
     where p.tipo <> 'pessoa' and ct.whatsapp is not null
  )
  select distinct on (x.fim) x.id, x.nome, x.vaga, '55' || x.whatsapp[1], x.token, x.motivo, x.fim,
         coalesce(x.vaga_nova_em > x.ultimo, false), x.ultimo, x.criado_em
    from com_motivo x
   where x.motivo is not null
     -- um por número por dia (os envios de hoje, de qualquer motivo)
     and not exists (select 1 from privado.convites_whatsapp_envios e
                      where e.criado_em >= hoje and right(regexp_replace(e.numero, '\D', '', 'g'), 8) = x.fim)
     -- o número que pediu PARAR, ou que já é de uma conversa com a equipe
     and not exists (select 1 from privado.whatsapp_conversas w
                      where w.numero in ('55' || x.whatsapp[1], '55' || regexp_replace(x.whatsapp[1], '^([0-9]{2})9', '\1'))
                        and (w.avisos_parados_em is not null or w.situacao = 'equipe'))
     -- o novo contato não vai para quem respondeu depois do convite (a conversa segue com o atendimento e a equipe),
     -- nem para o número que já é de uma conta de quem contrata
     and (x.motivo <> 'novo_contato'
          or (not exists (select 1 from respostas r where r.fim = x.fim and r.ultima > x.criado_em)
              and not exists (select 1 from contas k where k.fim = x.fim)))
   order by x.fim, case x.motivo when 'convite' then 1 when 'reenvio' then 2 else 3 end, x.criado_em desc;
end
$$;
revoke execute on function privado.convites_whatsapp_elegiveis() from public;

-- A fila: o convite novo primeiro (o mais novo antes), depois o reenvio, depois o novo contato (o de vaga nova e o
-- contato mais antigo antes). Cada um no seu teto do dia; um a cada 10 minutos (o "mandar agora" do Admin, vários).
drop function if exists public.servidor_convites_para_whatsapp(text, integer, boolean);
create function public.servidor_convites_para_whatsapp(p_chave text, p_limite integer default 20,
                                                        p_agora boolean default false)
returns table (id uuid, nome text, vaga text, numero text, token text, motivo text, grupo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg privado.config_convites_whatsapp;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  dia integer := extract(isodow from now() at time zone 'America/Sao_Paulo');
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_convites integer;
  v_novos integer;
  v_cabem integer;
  v_cabem_novos integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_convites_whatsapp x where x.id;
  if not found or not cfg.ligado then
    return;
  end if;
  -- das 9h às 18h, de segunda a sábado (horário de quem contrata)
  if not coalesce(p_agora, false) and (hora < 9 or hora >= 18 or dia = 7) then
    return;
  end if;
  select count(*) filter (where e.motivo <> 'novo_contato'), count(*) filter (where e.motivo = 'novo_contato')
    into v_convites, v_novos
    from privado.convites_whatsapp_envios e where e.criado_em >= hoje;
  v_cabem := greatest(cfg.por_dia - v_convites, 0);
  v_cabem_novos := case when cfg.novo_contato then greatest(cfg.novo_contato_por_dia - v_novos, 0) else 0 end;
  if v_cabem = 0 and v_cabem_novos = 0 then
    return;
  end if;
  -- um a cada 10 minutos (a rajada é o que a Meta mais vigia)
  if not coalesce(p_agora, false)
     and exists (select 1 from privado.convites_whatsapp_envios e where e.criado_em > now() - interval '10 minutes') then
    return;
  end if;
  return query
  with numerados as (
    select e.*, case e.motivo when 'convite' then 1 when 'reenvio' then 2 else 3 end as prioridade,
           row_number() over (partition by (e.motivo = 'novo_contato')
                              order by case e.motivo when 'convite' then 1 when 'reenvio' then 2 else 3 end,
                                       e.com_vaga_nova desc,
                                       case when e.motivo = 'novo_contato' then e.ultimo end asc nulls last,
                                       e.criado_em desc) as n
      from privado.convites_whatsapp_elegiveis() e
  )
  select y.id, y.nome, y.vaga, y.numero, y.token, y.motivo, privado.grupo_do_convite(y.id)
    from numerados y
   where y.n <= case when y.motivo = 'novo_contato' then v_cabem_novos else v_cabem end
   order by y.prioridade, y.com_vaga_nova desc, case when y.motivo = 'novo_contato' then y.ultimo end asc nulls last,
            y.criado_em desc
   limit case when coalesce(p_agora, false) then least(greatest(coalesce(p_limite, 20), 1), v_cabem + v_cabem_novos)
              else 1 end;
end
$$;
revoke execute on function public.servidor_convites_para_whatsapp(text, integer, boolean) from public;
grant execute on function public.servidor_convites_para_whatsapp(text, integer, boolean) to anon, authenticated, service_role;

-- 6. A vaga preparada da conversa também para o convite já enviado (o reenvio e o novo contato) ----------------------

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_convite_vaga_whatsapp(text, uuid, text)'::regprocedure);
  if strpos(f, 'c.status not in (''a_enviar'', ''enviada'')') = 0 then
    antes := f;
    f := replace(f, 'c.status <> ''a_enviar''', 'c.status not in (''a_enviar'', ''enviada'') or c.usuario_id is not null');
    if f = antes then
      raise exception 'public.servidor_convite_vaga_whatsapp mudou: não achei o status do convite';
    end if;
    execute f;
  end if;
end
$$;

-- 7. O envio anotado: o motivo, os números e se eles foram na mensagem ----------------------------------------------

drop function if exists public.servidor_convite_whatsapp_mandado(text, uuid, text, text, text, text, text);
create or replace function public.servidor_convite_whatsapp_mandado(p_chave text, p_convite uuid, p_numero text,
  p_wamid text, p_falhou text, p_texto text, p_vaga text default null, p_motivo text default 'convite',
  p_com_numeros boolean default null, p_numeros jsonb default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c public.convites;
  v_numero text := regexp_replace(coalesce(p_numero, ''), '\D', '', 'g');
begin
  perform privado.exigir_servidor(p_chave);
  select * into c from public.convites x where x.id = p_convite;
  if not found then
    return;
  end if;
  insert into privado.convites_whatsapp_envios (convite_id, numero, wamid, falhou, motivo, com_numeros, numeros)
  values (c.id, v_numero, left(p_wamid, 200), left(p_falhou, 300),
          case when p_motivo in ('convite', 'reenvio', 'novo_contato') then p_motivo else 'convite' end,
          p_com_numeros, case when jsonb_typeof(p_numeros) = 'object' then p_numeros end);
  if p_falhou is not null then
    update public.convites x set nota = left(coalesce(x.nota || E'\n', '') || 'WhatsApp oficial: ' || p_falhou, 500)
     where x.id = c.id;
    -- a vaga preparada para o envio que não saiu não fica
    delete from privado.whatsapp_vagas w
     where w.token = p_vaga and w.convite_id = c.id and w.publicada_em is null;
    return;
  end if;
  update public.convites x
     set status = 'enviada', enviada_em = now(), enviada_por = 'whatsapp_oficial', mensagem = 'publike'
   where x.id = c.id;
  -- a conversa da empresa (a resposta dela cai no atendimento já com o que recebeu)
  if v_numero <> '' then
    -- sem origem: ela é a do anúncio da Meta (a janela grátis), e o convite é uma mensagem paga
    insert into privado.whatsapp_conversas (chave, numero, nome, perfil)
    values (v_numero, v_numero, left(c.nome, 120), 'contratar')
    on conflict (chave) do nothing;
    if btrim(coalesce(p_texto, '')) <> '' then
      insert into privado.whatsapp_conversa_mensagens (chave, de, texto, wamid)
      values (v_numero, 'robo', left(btrim(p_texto), 4000), left(p_wamid, 200));
      update privado.whatsapp_conversas w set ultima_em = now() where w.chave = v_numero;
    end if;
    update privado.whatsapp_vagas w set conversa = v_numero, numero = v_numero
     where w.token = p_vaga and w.convite_id = c.id and w.publicada_em is null and w.conversa <> v_numero;
  end if;
end
$$;
revoke execute on function public.servidor_convite_whatsapp_mandado(text, uuid, text, text, text, text, text, text, boolean, jsonb)
  from public;
grant execute on function public.servidor_convite_whatsapp_mandado(text, uuid, text, text, text, text, text, text, boolean, jsonb)
  to anon, authenticated, service_role;

-- 8. Os números do convite ------------------------------------------------------------------------------------------

-- A vaga do convite (o título lido da imagem) e a função dela (a CBO que o site achou pelo título; null: só a área).
-- Na cidade da vaga (sem a cidade, em todo o Publike):
--   curtiram_funcao: quem se candidatou a vagas da mesma família da função nos últimos 7 dias;
--   curtiram_area: quem se candidatou a vagas da mesma área (a categoria) nos últimos 7 dias;
--   combinam: quem tem o perfil (o currículo lido com a função, pronto ou em treinamento, ou candidatura a vaga dela
--             nos últimos 30 dias);
--   prontos: quem o currículo lido diz que já tem experiência na função.
create or replace function public.servidor_numeros_do_convite(p_chave text, p_convite uuid, p_cbo text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c public.convites;
  v_cidade text;
  v_cidade_n text;
  v_categoria text;
  v_familia text := nullif(left(regexp_replace(coalesce(p_cbo, ''), '\D', '', 'g'), 4), '');
  v_funcao integer;
  v_area integer;
  v_combinam integer;
  v_prontos integer;
begin
  perform privado.exigir_servidor(p_chave);
  select * into c from public.convites x where x.id = p_convite;
  if not found or c.rascunho is null then
    return null;
  end if;
  v_cidade := nullif(btrim(c.rascunho ->> 'cidade'), '');
  v_cidade_n := lower(public.sem_acento(v_cidade));
  v_categoria := nullif(btrim(c.rascunho ->> 'categoria'), '');
  if length(v_familia) = 4 then
    select count(distinct k.perfil_id) into v_funcao
      from public.curtidas k
      join public.anuncios a on a.id = k.anuncio_id and a.tipo = 'vaga'
      join privado.funcoes_das_vagas f on f.anuncio_id = a.id and left(f.cbo, 4) = v_familia
     where k.criado_em > now() - interval '7 days'
       and (v_cidade_n is null or lower(public.sem_acento(a.cidade)) = v_cidade_n);
    select count(*) into v_combinam
      from (
        select l.perfil_id
          from privado.leituras_curriculo l
          join public.perfis p on p.id = l.perfil_id and p.tipo = 'pessoa'
          cross join jsonb_array_elements(case when jsonb_typeof(l.funcoes) = 'array' then l.funcoes else '[]'::jsonb end) fx
         where left(fx ->> 'cbo', 4) = v_familia and fx ->> 'nivel' in ('pronto', 'treinamento')
           and (p.suspenso_ate is null or p.suspenso_ate < now())
           and (v_cidade_n is null or lower(public.sem_acento(p.cidade)) = v_cidade_n)
        union
        select k.perfil_id
          from public.curtidas k
          join public.anuncios a on a.id = k.anuncio_id and a.tipo = 'vaga'
          join privado.funcoes_das_vagas f on f.anuncio_id = a.id and left(f.cbo, 4) = v_familia
         where k.criado_em > now() - interval '30 days'
           and (v_cidade_n is null or lower(public.sem_acento(a.cidade)) = v_cidade_n)
      ) z;
    select count(distinct l.perfil_id) into v_prontos
      from privado.leituras_curriculo l
      join public.perfis p on p.id = l.perfil_id and p.tipo = 'pessoa'
      cross join jsonb_array_elements(case when jsonb_typeof(l.funcoes) = 'array' then l.funcoes else '[]'::jsonb end) fx
     where left(fx ->> 'cbo', 4) = v_familia and fx ->> 'nivel' = 'pronto'
       and (p.suspenso_ate is null or p.suspenso_ate < now())
       and (v_cidade_n is null or lower(public.sem_acento(p.cidade)) = v_cidade_n);
  end if;
  if v_categoria is not null and v_categoria <> 'outros' then
    select count(distinct k.perfil_id) into v_area
      from public.curtidas k
      join public.anuncios a on a.id = k.anuncio_id and a.tipo = 'vaga' and a.categoria = v_categoria
     where k.criado_em > now() - interval '7 days'
       and (v_cidade_n is null or lower(public.sem_acento(a.cidade)) = v_cidade_n);
  end if;
  return jsonb_build_object('cidade', v_cidade, 'categoria', v_categoria, 'cbo', nullif(p_cbo, ''),
                            'curtiram_funcao', v_funcao, 'curtiram_area', v_area, 'combinam', v_combinam,
                            'prontos', v_prontos);
end
$$;
revoke execute on function public.servidor_numeros_do_convite(text, uuid, text) from public;
grant execute on function public.servidor_numeros_do_convite(text, uuid, text) to anon, authenticated, service_role;

-- 9. Admin › Convites: o novo contato e o resultado com e sem números -----------------------------------------------

drop function if exists public.admin_convites_whatsapp(boolean, integer);
create or replace function public.admin_convites_whatsapp(p_ligado boolean default null, p_por_dia integer default null,
  p_novo_contato boolean default null, p_novo_contato_por_dia integer default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg privado.config_convites_whatsapp;
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform privado.exigir_admin();
  if p_ligado is not null or p_por_dia is not null then
    update privado.config_convites_whatsapp x
       set ligado = coalesce(p_ligado, x.ligado),
           por_dia = coalesce(least(greatest(p_por_dia, 1), 2000), x.por_dia),
           atualizado_em = now()
     where x.id;
    perform privado.registrar('convites_whatsapp', 'config', 'convites_whatsapp',
                              case when p_ligado then 'ligou' when p_ligado = false then 'desligou' else 'teto' end,
                              jsonb_build_object('ligado', p_ligado, 'por_dia', p_por_dia));
  end if;
  if p_novo_contato is not null or p_novo_contato_por_dia is not null then
    update privado.config_convites_whatsapp x
       set novo_contato = coalesce(p_novo_contato, x.novo_contato),
           novo_contato_por_dia = coalesce(least(greatest(p_novo_contato_por_dia, 0), 2000), x.novo_contato_por_dia),
           atualizado_em = now()
     where x.id;
    perform privado.registrar('convites_whatsapp', 'config', 'convites_whatsapp',
                              case when p_novo_contato then 'ligou o novo contato'
                                   when p_novo_contato = false then 'desligou o novo contato'
                                   else 'teto do novo contato' end,
                              jsonb_build_object('novo_contato', p_novo_contato, 'novo_contato_por_dia', p_novo_contato_por_dia));
  end if;
  select * into cfg from privado.config_convites_whatsapp x where x.id;
  return jsonb_build_object(
    'ligado', cfg.ligado,
    'por_dia', cfg.por_dia,
    'hoje', (select count(*) from privado.convites_whatsapp_envios e
              where e.falhou is null and e.motivo <> 'novo_contato' and e.criado_em >= hoje),
    'total', (select count(*) from privado.convites_whatsapp_envios e where e.falhou is null),
    'contas', (select count(distinct c.id) from privado.convites_whatsapp_envios e join public.convites c on c.id = e.convite_id
                where e.falhou is null and c.usuario_id is not null),
    'prontos', (select count(*) from privado.convites_whatsapp_elegiveis() x where x.motivo <> 'novo_contato'),
    'indicados', (select count(*) from public.convites c where c.origem = 'indicacao'),
    'indicados_semana', (select count(*) from public.convites c where c.origem = 'indicacao'
                          and c.criado_em > now() - interval '7 days'),
    -- o modelo na Meta (APPROVED, PENDING, REJECTED...; null: ainda não foi cadastrado)
    'modelo', (select w.modelos -> 'publike_convite_vaga_pronta' ->> 'status' from privado.config_whatsapp w limit 1),
    -- o horário: das 9h às 18h, de segunda a sábado (o mesmo de servidor_convites_para_whatsapp)
    'no_horario', extract(isodow from now() at time zone 'America/Sao_Paulo') <> 7
                  and extract(hour from now() at time zone 'America/Sao_Paulo') between 9 and 17,
    -- o novo contato (migração 20271110120000) e o teste com e sem os números
    'novo_contato', jsonb_build_object(
      'ligado', cfg.novo_contato,
      'por_dia', cfg.novo_contato_por_dia,
      'dias', cfg.novo_contato_dias,
      'dias_vaga_nova', cfg.novo_contato_dias_vaga_nova,
      'maximo', cfg.novo_contato_maximo,
      'hoje', (select count(*) from privado.convites_whatsapp_envios e
                where e.falhou is null and e.motivo = 'novo_contato' and e.criado_em >= hoje),
      'prontos', (select count(*) from privado.convites_whatsapp_elegiveis() x where x.motivo = 'novo_contato'),
      'com_vaga_nova', (select count(*) from privado.convites_whatsapp_elegiveis() x
                         where x.motivo = 'novo_contato' and x.com_vaga_nova),
      'modelo', (select w.modelos -> 'publike_convite_com_numeros' ->> 'status' from privado.config_whatsapp w limit 1),
      'teste', (select coalesce(jsonb_agg(t order by t.ordem), '[]'::jsonb) from (
                  select case when e.com_numeros then 'com_numeros'
                              when e.numeros ->> 'frase' is not null then 'sem_numeros'
                              else 'sem_numeros_para_mostrar' end as grupo,
                         min(case when e.com_numeros then 1 when e.numeros ->> 'frase' is not null then 2 else 3 end) as ordem,
                         count(*) as enviados,
                         count(*) filter (where exists (
                           select 1 from privado.whatsapp_conversas w
                             join privado.whatsapp_conversa_mensagens m on m.chave = w.chave
                            where right(w.numero, 8) = right(e.numero, 8) and m.de = 'pessoa' and m.criado_em > e.criado_em))
                           as responderam,
                         count(*) filter (where c.usuario_id is not null) as viraram_conta
                    from privado.convites_whatsapp_envios e
                    join public.convites c on c.id = e.convite_id
                   where e.falhou is null and e.numeros is not null
                   group by 1) t)),
    -- as mudanças do envio (ligou, desligou, o teto), as 10 últimas
    'mudancas', (select coalesce(jsonb_agg(x order by x.em desc), '[]'::jsonb) from (
                   select r.criado_em as em, r.rotulo as acao, r.detalhes as dados
                     from public.registro_equipe r
                    where r.acao = 'convites_whatsapp'
                    order by r.criado_em desc limit 10) x),
    -- os últimos envios, com o que a Meta disse da mensagem
    'ultimos', (select coalesce(jsonb_agg(x order by x.em desc), '[]'::jsonb) from (
                  select e.criado_em as em, c.id as convite, c.nome, c.usuario_id is not null as virou_conta,
                         coalesce(nullif(btrim(c.rascunho ->> 'titulo'), ''), c.vagas[1]) as vaga,
                         right(e.numero, 4) as final, e.falhou, e.motivo, e.com_numeros,
                         e.numeros ->> 'frase' as frase,
                         m.status, m.status_em, m.status_erro
                    from privado.convites_whatsapp_envios e
                    join public.convites c on c.id = e.convite_id
                    left join lateral (select y.status, y.status_em, y.status_erro
                                         from privado.whatsapp_conversa_mensagens y
                                        where e.wamid is not null and y.wamid = e.wamid limit 1) m on true
                   order by e.criado_em desc limit 30) x));
end
$$;
revoke execute on function public.admin_convites_whatsapp(boolean, integer, boolean, integer) from public, anon;
grant execute on function public.admin_convites_whatsapp(boolean, integer, boolean, integer) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271110120000_novo_contato_com_numeros');
