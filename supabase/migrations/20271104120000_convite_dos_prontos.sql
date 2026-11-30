-- O convite para quem está pronto (29/11/2026; Marcelo: "Quero atrair mais pessoas qualificadas a entrar e curtir as
-- vagas", e a escolha "Convite no WhatsApp", "Só dentro das 24 h, grátis"). A leitura do currículo (migração
-- 20270826120000) já diz quem está "pronto" para cada função da CBO, e a vaga sabe a função dela
-- (privado.funcoes_das_vagas). Até aqui, isso só aparecia para quem contrata ("Prontos para assumir"); a pessoa pronta
-- só ficava sabendo da vaga pelo e-mail da semana, que em 30 dias mandou 1.281 vagas e virou 23 curtidas. Em
-- produção, 124 pessoas prontas tinham vaga da função a até 30 km sem ter curtido, e 30 das 96 vagas no ar não tinham
-- nenhum candidato pronto.
--
-- Agora, das 8h às 20h, uma rodada a cada 5 minutos: cada pessoa pronta recebe, no máximo uma vez por dia (e 4 por
-- semana), a vaga da função dela (a mesma ocupação ou a mesma família, os 4 primeiros dígitos) a até 30 km de casa (ou
-- na mesma cidade, sem o ponto), que ela ainda não curtiu nem recebeu. Vêm primeiro a mesma ocupação, as vagas com
-- menos candidatos prontos e a mais perto. Cada vaga recebe no máximo 15 convites. Por onde:
--   * a pessoa conversou com o WhatsApp do Publike nas últimas 23 horas (a janela grátis da Meta): pela conversa, com o
--     botão "Quero me candidatar" (o site manda; anota com servidor_convite_pronto_mandado);
--   * fora da janela: o aviso novo 'vaga_combina', no sino, no celular e por e-mail (grupo "Vagas novas", o mesmo da
--     busca salva: a pessoa desliga em Preferências). Nunca pelo modelo pago.
-- Começa desligado: liga em Admin › Procuradas sem vaga › Convite para quem está pronto. Pode rodar de novo.

-- 1. A configuração e os convites ------------------------------------------------------------------------------------

create table if not exists privado.config_convite_prontos (
  id boolean primary key default true check (id),
  ligado boolean not null default false,
  por_dia integer not null default 150 check (por_dia between 0 and 2000),
  atualizado_em timestamptz not null default now()
);
insert into privado.config_convite_prontos (id) values (true) on conflict (id) do nothing;
alter table privado.config_convite_prontos enable row level security;
revoke all on privado.config_convite_prontos from public, anon, authenticated;

create table if not exists privado.convites_prontos (
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  anuncio_id uuid not null references public.anuncios (id) on delete cascade,
  -- 'whatsapp' (a conversa, dentro das 24 horas) ou 'site' (o sino, o celular e o e-mail)
  canal text not null check (canal in ('whatsapp', 'site')),
  conversa text,
  -- a mesma ocupação da vaga (e não só a família) e a distância de casa, para os números
  mesma boolean not null default false,
  km numeric(6, 1),
  criado_em timestamptz not null default now(),
  primary key (perfil_id, anuncio_id)
);
create index if not exists convites_prontos_criado_idx on privado.convites_prontos (criado_em desc);
create index if not exists convites_prontos_anuncio_idx on privado.convites_prontos (anuncio_id);
alter table privado.convites_prontos enable row level security;
revoke all on privado.convites_prontos from public, anon, authenticated;

-- a última rodada (uma a cada 5 minutos)
create table if not exists privado.convite_prontos_rodada (
  id boolean primary key default true check (id),
  em timestamptz not null default now()
);
alter table privado.convite_prontos_rodada enable row level security;
revoke all on privado.convite_prontos_rodada from public, anon, authenticated;

-- 2. O aviso novo 'vaga_combina' (grupo "Vagas novas"; sino, celular e e-mail) ----------------------------------------

do $$
declare
  d text;
  f text;
  t text;
  antes text;
begin
  select pg_get_constraintdef(c.oid) into d from pg_constraint c
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  if strpos(d, '''vaga_combina''') = 0 then
    if strpos(d, '''curriculo_semana''::text') = 0 then
      raise exception 'notificacoes_tipo_check sem curriculo_semana: %', d;
    end if;
    d := replace(d, '''curriculo_semana''::text', '''curriculo_semana''::text, ''vaga_combina''::text');
    alter table public.notificacoes drop constraint notificacoes_tipo_check;
    execute 'alter table public.notificacoes add constraint notificacoes_tipo_check ' || d;
  end if;

  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''vaga_combina''') = 0 then
    antes := f;
    f := replace(f, 'when p_tipo in (''busca'', ''seguindo'', ''indicacao'') then ''vagas_novas''',
                 'when p_tipo in (''busca'', ''seguindo'', ''indicacao'', ''vaga_combina'') then ''vagas_novas''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista das vagas novas';
    end if;
    execute f;
  end if;

  f := pg_get_functiondef('privado.notificacao_por_email()'::regprocedure);
  if strpos(f, '''vaga_combina''') = 0 then
    antes := f;
    f := replace(f, '''procura_na_regiao'', ''curriculo_semana'',', '''procura_na_regiao'', ''curriculo_semana'', ''vaga_combina'',');
    if f = antes then
      raise exception 'privado.notificacao_por_email mudou: não achei a lista do motivo';
    end if;
    antes := f;
    f := replace(f, 'when ''curriculo_semana'' then coalesce(new.link, ''/perfil/curriculo'')',
                 'when ''curriculo_semana'' then coalesce(new.link, ''/perfil/curriculo'')'
                 || chr(10) || '                 when ''vaga_combina'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)');
    if f = antes then
      raise exception 'privado.notificacao_por_email mudou: não achei o caminho do curriculo_semana';
    end if;
    execute f;
  end if;

  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if strpos(t, '''vaga_combina''') = 0 then
    if strpos(t, '''curriculo_semana''::text') = 0 then
      raise exception 'notificacoes_para_celular mudou: %', t;
    end if;
    t := replace(t, '''curriculo_semana''::text', '''curriculo_semana''::text, ''vaga_combina''::text');
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;
end
$$;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('vaga_combina', 'usuarios', 68, 'Uma vaga combina com o seu currículo',
     'Para quem a leitura do currículo indicou como pronto para a função de uma vaga perto de casa (até 30 km) que ainda não curtiu: no máximo um por dia. Começa desligado (Admin › Procuradas sem vaga › Convite para quem está pronto).',
     array['nome', 'titulo', 'motivo', 'link'],
     'Uma vaga combina com o seu currículo: “{{titulo}}”',
     E'Oi, {{nome}}.\n\n{{motivo}}\n\nPara parar de receber, desligue “Vagas novas” em Preferências › Avisos.',
     'Ver a vaga')
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do update
  set nome = excluded.nome, descricao = excluded.descricao, variaveis = excluded.variaveis,
      assunto = case when modelos_email.assunto = modelos_email.assunto_padrao then excluded.assunto
                     else modelos_email.assunto end,
      corpo = case when modelos_email.corpo = modelos_email.corpo_padrao then excluded.corpo
                   else modelos_email.corpo end,
      botao = case when modelos_email.botao = modelos_email.botao_padrao then excluded.botao
                   else modelos_email.botao end,
      assunto_padrao = excluded.assunto_padrao, corpo_padrao = excluded.corpo_padrao,
      botao_padrao = excluded.botao_padrao;

-- 3. Os pares de agora (a prévia do Admin e a rodada usam a mesma conta) ----------------------------------------------

-- cada pessoa pronta com a melhor vaga para ela agora (no máximo uma por pessoa), com a conversa do WhatsApp quando a
-- janela grátis está aberta
create or replace function privado.convites_prontos_da_vez()
returns table (perfil_id uuid, nome text, anuncio_id uuid, titulo text, bairro text, cidade text, autor_id uuid,
               mesma boolean, km numeric, conversa text, numero text, prontos_na_vaga integer)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (select * from privado.config_whatsapp c where c.id),
  vagas as materialized (
    select a.id, a.titulo, a.bairro, a.cidade, a.autor_id, a.criado_em, f.cbo, lower(public.sem_acento(a.cidade)) as cidade_norma,
           case when a.local is not null then extensions.st_y(a.local::extensions.geometry) end as lat,
           case when a.local is not null then extensions.st_x(a.local::extensions.geometry) end as lng,
           (select count(*) from privado.convites_prontos x where x.anuncio_id = a.id) as convidados
      from public.anuncios a
      join privado.funcoes_das_vagas f on f.anuncio_id = a.id
     where a.tipo = 'vaga' and a.status = 'ativo' and a.preenchida_em is null and a.expira_em > now()
       and a.criado_em > now() - interval '30 days' and f.cbo is not null
  ),
  -- quem já recebeu convite há pouco: um por dia e 4 por semana
  recentes as materialized (
    select x.perfil_id
      from privado.convites_prontos x
     where x.criado_em > now() - interval '7 days'
     group by x.perfil_id
    having max(x.criado_em) > now() - interval '20 hours' or count(*) >= 4
  ),
  prontos as materialized (
    select distinct on (l.perfil_id, f ->> 'cbo') l.perfil_id, p.nome, f ->> 'cbo' as cbo,
           lower(public.sem_acento(p.cidade)) as cidade_norma, cb.lat, cb.lng
      from privado.leituras_curriculo l
      join public.perfis p on p.id = l.perfil_id
      cross join jsonb_array_elements(case when jsonb_typeof(l.funcoes) = 'array' then l.funcoes else '[]'::jsonb end) f
      left join lateral privado.centro_do_bairro(p.cidade, p.bairro) cb on true
     where f ->> 'nivel' = 'pronto' and f ->> 'cbo' is not null
       and p.tipo = 'pessoa'
       and (p.suspenso_ate is null or p.suspenso_ate < now())
       and privado.curriculo_para_leitura(l.perfil_id)
       and not exists (select 1 from recentes r where r.perfil_id = l.perfil_id)
  ),
  -- os candidatos prontos que cada vaga já tem (para começar pelas que têm menos)
  prontos_na_vaga as materialized (
    select v.id, count(distinct k.perfil_id)::integer as n
      from vagas v
      join public.curtidas k on k.anuncio_id = v.id
      join prontos pr on pr.perfil_id = k.perfil_id and left(pr.cbo, 4) = left(v.cbo, 4)
     group by v.id
  ),
  pares as materialized (
    select pr.perfil_id, pr.nome, v.id as anuncio_id, v.titulo, v.bairro, v.cidade, v.autor_id,
           pr.cbo = v.cbo as mesma, coalesce(pv.n, 0) as prontos_na_vaga, v.criado_em, v.convidados,
           case when pr.lat is not null and v.lat is not null
                then round((111.32 * sqrt(power(v.lat - pr.lat, 2)
                                          + power((v.lng - pr.lng) * cos(radians(pr.lat)), 2)))::numeric, 1) end as km
      from prontos pr
      join vagas v on left(v.cbo, 4) = left(pr.cbo, 4)
      left join prontos_na_vaga pv on pv.id = v.id
     where v.convidados < 15
       and v.autor_id <> pr.perfil_id
       and case when pr.lat is not null and v.lat is not null
                then abs(v.lat - pr.lat) < 0.3
                     and 111.32 * sqrt(power(v.lat - pr.lat, 2) + power((v.lng - pr.lng) * cos(radians(pr.lat)), 2)) <= 30
                else pr.cidade_norma is not null and pr.cidade_norma = v.cidade_norma end
       and not exists (select 1 from public.curtidas k where k.anuncio_id = v.id and k.perfil_id = pr.perfil_id)
       and not exists (select 1 from privado.convites_prontos x where x.anuncio_id = v.id and x.perfil_id = pr.perfil_id)
       and not privado.ha_bloqueio(v.autor_id, pr.perfil_id)
  ),
  -- a melhor vaga de cada pessoa
  uma as (
    select distinct on (x.perfil_id) x.*
      from pares x
     order by x.perfil_id, x.mesma desc, x.prontos_na_vaga, x.km nulls last, x.criado_em desc
  ),
  -- no máximo 15 convites por vaga (os de antes contam): a mesma ocupação e quem mora mais perto primeiro; quem sobra
  -- recebe a vaga seguinte na próxima rodada
  cabem as materialized (
    select y.*
      from (select u.*, row_number() over (partition by u.anuncio_id order by u.mesma desc, u.km nulls last, u.perfil_id) as n
              from uma u) y
     where y.n <= 15 - y.convidados
  ),
  -- as conversas com a janela grátis aberta que podem receber agora (poucas; o número sem o nono dígito, uma vez cada)
  janela as materialized (
    select cv.chave, cv.numero, privado.chave_do_numero(cv.numero) as chave_num
      from privado.whatsapp_conversas cv
      cross join cfg
     where cfg.ativo and not ('aviso_de_vaga' = any (cfg.tipos_desligados)) and cfg.avisos_vaga_freado_em is null
       and cv.situacao = 'robo' and cv.avisos_parados_em is null and cv.perfil is distinct from 'contratar'
       and cv.ultima_da_pessoa_em > now() - interval '23 hours'
       and cv.ultima_em < now() - interval '2 hours'
       and not exists (select 1 from privado.whatsapp_avisos_de_vaga x
                        where x.conversa = cv.chave and x.mandado_em > now() - interval '20 hours')
  ),
  -- o modo de teste (só os números da lista) e quem disse PARAR para os avisos das contas
  podem as materialized (
    select j.*
      from janela j
      cross join cfg
     where (cfg.para_todos or j.chave_num = any (select privado.chave_do_numero(t) from unnest(cfg.numeros_teste) t))
       and not exists (select 1 from privado.whatsapp_permissoes w
                        where w.cancelado_em is not null and privado.chave_do_numero(w.numero) = j.chave_num)
  ),
  -- o número da pessoa (o do login ou o do cadastro)
  numeros as materialized (
    select c.perfil_id, c.anuncio_id, privado.chave_do_numero(coalesce(au.phone, ct.whatsapp)) as chave_num
      from cabem c
      join auth.users au on au.id = c.perfil_id
      left join public.contatos ct on ct.perfil_id = au.id
     where coalesce(au.phone, ct.whatsapp) is not null
  ),
  -- e a vaga ainda não foi para a conversa (o aviso de vaga nova, um link do atendimento, uma candidatura)
  com_conversa as (
    select n.perfil_id, p.chave, p.numero
      from numeros n
      join podem p on p.chave_num = n.chave_num
     where not (left(n.anuncio_id::text, 8) = any (privado.vagas_da_conversa(p.chave)))
  )
  select u.perfil_id, u.nome, u.anuncio_id, u.titulo, u.bairro, u.cidade, u.autor_id, u.mesma, u.km,
         c.chave, c.numero, u.prontos_na_vaga
    from cabem u
    left join lateral (select y.chave, y.numero from com_conversa y where y.perfil_id = u.perfil_id limit 1) c on true
   order by u.mesma desc, u.prontos_na_vaga, u.km nulls last
$$;
revoke execute on function privado.convites_prontos_da_vez() from public, anon, authenticated;

-- o texto do sino (e o motivo do e-mail)
create or replace function privado.texto_do_convite_pronto(p_titulo text, p_bairro text, p_cidade text, p_km numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'Seu currículo combina com a vaga “' || left(btrim(p_titulo), 90) || '”'
         || case when coalesce(btrim(p_bairro), '') <> '' or coalesce(btrim(p_cidade), '') <> ''
                 then ' (' || concat_ws(', ', nullif(btrim(p_bairro), ''), nullif(btrim(p_cidade), ''))
                      || case when p_km is not null and p_km < 1 then ', perto de você'
                              when p_km is not null then ', a ' || round(p_km)::text || ' km de você' else '' end
                      || ')'
                 else '' end
         || '. Veja e, se tiver interesse, curta: quem contrata vê o seu currículo na hora.'
$$;

-- 4. A rodada (o /api/filas, a cada 5 minutos) -------------------------------------------------------------------------

-- anota os convites da vez: os de fora da janela já saem pelo sino; os da conversa voltam para o site mandar
create or replace function public.servidor_convidar_prontos(p_chave text, p_limite integer default 40,
                                                            p_agora boolean default false)
returns table (perfil_id uuid, nome text, anuncio_id uuid, titulo text, bairro text, cidade text, km numeric,
               conversa text, numero text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  cfg privado.config_convite_prontos;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  v_hoje integer;
  r record;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_convite_prontos c where c.id;
  if not found or not cfg.ligado then
    return;
  end if;
  if not coalesce(p_agora, false) and (hora < 8 or hora >= 20) then
    return;
  end if;
  select count(*) into v_hoje from privado.convites_prontos x
   where x.criado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo';
  if v_hoje >= cfg.por_dia then
    return;
  end if;
  if not coalesce(p_agora, false) then
    insert into privado.convite_prontos_rodada as x (id, em) values (true, now())
    on conflict (id) do update set em = now() where x.em < now() - interval '4 minutes 30 seconds';
    if not found then
      return;
    end if;
  end if;
  -- duas rodadas ao mesmo tempo: a segunda espera a primeira (e não acha ninguém de novo)
  perform pg_advisory_xact_lock(hashtext('convite_prontos'));
  for r in
    select * from privado.convites_prontos_da_vez() v
     limit greatest(least(coalesce(p_limite, 40), 200, cfg.por_dia - v_hoje), 0)
  loop
    insert into privado.convites_prontos (perfil_id, anuncio_id, canal, conversa, mesma, km)
    values (r.perfil_id, r.anuncio_id, case when r.conversa is null then 'site' else 'whatsapp' end, r.conversa,
            r.mesma, r.km)
    on conflict do nothing;
    continue when not found;
    if r.conversa is null then
      insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto, link)
      values (r.perfil_id, 'vaga_combina', r.anuncio_id, r.autor_id,
              privado.texto_do_convite_pronto(r.titulo, r.bairro, r.cidade, r.km), '/anuncio/' || r.anuncio_id);
    else
      perfil_id := r.perfil_id; nome := r.nome; anuncio_id := r.anuncio_id; titulo := r.titulo; bairro := r.bairro;
      cidade := r.cidade; km := r.km; conversa := r.conversa; numero := r.numero;
      return next;
    end if;
  end loop;
end
$$;

-- o convite da conversa saiu (anota também como aviso de vaga da conversa, para não repetir a vaga e valer o "sim"); se
-- não saiu (a janela fechou, a Meta recusou), vai pelo sino, pelo celular e pelo e-mail
create or replace function public.servidor_convite_pronto_mandado(p_chave text, p_perfil uuid, p_anuncio uuid,
                                                                  p_ok boolean, p_wamid text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  x privado.convites_prontos;
  a public.anuncios;
begin
  perform privado.exigir_servidor(p_chave);
  select * into x from privado.convites_prontos c where c.perfil_id = p_perfil and c.anuncio_id = p_anuncio;
  if not found or x.canal <> 'whatsapp' then
    return;
  end if;
  if coalesce(p_ok, false) then
    insert into privado.whatsapp_avisos_de_vaga as w (conversa, anuncio_id, pelo_modelo, wamid)
    values (x.conversa, p_anuncio, false, left(p_wamid, 200))
    on conflict (conversa, anuncio_id) do update
      set pelo_modelo = false, wamid = excluded.wamid, falhou = null, mandado_em = now()
      where w.falhou is not null;
    return;
  end if;
  select * into a from public.anuncios an where an.id = p_anuncio;
  update privado.convites_prontos c set canal = 'site'
   where c.perfil_id = p_perfil and c.anuncio_id = p_anuncio;
  insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto, link)
  values (p_perfil, 'vaga_combina', p_anuncio, a.autor_id,
          privado.texto_do_convite_pronto(a.titulo, a.bairro, a.cidade, x.km), '/anuncio/' || p_anuncio);
end
$$;

-- 5. O Admin ------------------------------------------------------------------------------------------------------------

create or replace function public.admin_convite_prontos()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg privado.config_convite_prontos;
begin
  perform privado.exigir_admin();
  select * into cfg from privado.config_convite_prontos c where c.id;
  return (
    with vez as (select * from privado.convites_prontos_da_vez()),
    semana as (select x.*, exists (select 1 from public.curtidas k
                                    where k.perfil_id = x.perfil_id and k.anuncio_id = x.anuncio_id
                                      and k.criado_em >= x.criado_em) as curtiu
                 from privado.convites_prontos x where x.criado_em > now() - interval '7 days')
    select jsonb_build_object(
      'ligado', coalesce(cfg.ligado, false),
      'por_dia', coalesce(cfg.por_dia, 150),
      'hoje', (select count(*) from privado.convites_prontos x
                where x.criado_em >= ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'),
      'agora', jsonb_build_object(
        'pessoas', (select count(*) from vez),
        'vagas', (select count(distinct v.anuncio_id) from vez v),
        'pela_conversa', (select count(*) from vez v where v.conversa is not null),
        'sem_pronto', (select count(distinct v.anuncio_id) from vez v where v.prontos_na_vaga = 0),
        'exemplos', coalesce((select jsonb_agg(jsonb_build_object(
                                'titulo', e.titulo, 'cidade', e.cidade, 'pessoas', e.n, 'sem_pronto', e.sem_pronto)
                                order by e.sem_pronto desc, e.n desc)
                                from (select v.titulo, v.cidade, count(*) as n, bool_and(v.prontos_na_vaga = 0) as sem_pronto
                                        from vez v group by v.anuncio_id, v.titulo, v.cidade
                                       order by 4 desc, 3 desc limit 12) e), '[]'::jsonb)),
      'semana', jsonb_build_object(
        'convites', (select count(*) from semana),
        'pela_conversa', (select count(*) from semana where canal = 'whatsapp'),
        'pessoas', (select count(distinct perfil_id) from semana),
        'vagas', (select count(distinct anuncio_id) from semana),
        'curtiram', (select count(*) from semana where curtiu)),
      'por_vaga', coalesce((select jsonb_agg(jsonb_build_object(
                              'anuncio_id', y.anuncio_id, 'titulo', a.titulo, 'convites', y.n, 'curtiram', y.c)
                              order by y.n desc)
                              from (select s.anuncio_id, count(*) as n, count(*) filter (where s.curtiu) as c
                                      from semana s group by s.anuncio_id order by 2 desc limit 20) y
                              join public.anuncios a on a.id = y.anuncio_id), '[]'::jsonb)));
end
$$;

create or replace function public.admin_convite_prontos_config(p_ligado boolean, p_por_dia integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_admin();
  if p_por_dia is not null and (p_por_dia < 0 or p_por_dia > 2000) then
    raise exception 'O teto do dia vai de 0 a 2.000 convites.' using errcode = '22023';
  end if;
  update privado.config_convite_prontos
     set ligado = coalesce(p_ligado, ligado), por_dia = coalesce(p_por_dia, por_dia), atualizado_em = now()
   where id;
end
$$;

-- 6. As permissões --------------------------------------------------------------------------------------------------

revoke execute on function privado.texto_do_convite_pronto(text, text, text, numeric) from public, anon, authenticated;
revoke execute on function
  public.servidor_convidar_prontos(text, integer, boolean),
  public.servidor_convite_pronto_mandado(text, uuid, uuid, boolean, text),
  public.admin_convite_prontos(),
  public.admin_convite_prontos_config(boolean, integer)
from public, anon;
grant execute on function
  public.servidor_convidar_prontos(text, integer, boolean),
  public.servidor_convite_pronto_mandado(text, uuid, uuid, boolean, text)
to anon, authenticated, service_role;
grant execute on function public.admin_convite_prontos(), public.admin_convite_prontos_config(boolean, integer)
  to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271104120000_convite_dos_prontos');
