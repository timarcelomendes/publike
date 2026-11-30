-- Quem chama primeiro depois do match (30/11/2026; Marcelo: "a empresa fica esperando e o candidato também, e acaba que
-- o engajamento fica ruim"). Pode rodar de novo.
--
-- Os 558 matches de vaga de contato direto de 2 a 30 dias atrás: o candidato tocou em "Chamar no WhatsApp" em 62% (52%
-- na hora do match), disse "agora não" em 18%, e em 12% ninguém fez nada. A empresa tocou no WhatsApp do candidato em
-- 4% e escreveu no chat em 9%. Das 110 pessoas que responderam "A empresa te respondeu?", 82 disseram "Ainda não". Das
-- 65 empresas, só 11 recebem os avisos do Publike pelo WhatsApp e 23 nunca entraram no Publike.
--
--   1. O link de um toque (/ir/<código>): abre o WhatsApp do outro lado da candidatura com a mensagem pronta e conta o
--      toque no histórico dela, como o botão do site ('contato_pessoa:whatsapp' ou 'contato:whatsapp'; Admin › Retorno
--      e Curtidas, e a resposta no prazo). Vale 14 dias; só a candidatura em match e a vaga no Publike.
--   2. O lembrete para quem deu match numa vaga de contato direto e não chamou: o aviso 'chamar_empresa' (sino,
--      celular, e-mail e WhatsApp, pelo modelo de utilidade publike_chame_a_empresa), 3 horas ou mais depois do match,
--      das 9h às 19h de segunda a sábado; uma vez por candidatura, um por pessoa por dia e até 3 na semana. O "agora
--      não" não conta como chamar; o toque de qualquer lado, a mensagem da empresa no chat, a entrevista e as etapas
--      Entrevista, Contratado e Não seguiu tiram da lista. Liga e desliga em privado.config_lembrete_chamar.
--   3. O "Ainda não" de "A empresa te respondeu?": a resposta no WhatsApp leva o link para chamar de novo, e o aviso
--      "ainda espera" de quem publicou leva o link que abre o WhatsApp do candidato com a mensagem pronta (no sino, no
--      e-mail e no botão "Responder" do WhatsApp).
--   4. Admin › Retorno: quem chamou depois do match, por semana (public.equipe_quem_chamou).

-- 1. O link de um toque ---------------------------------------------------------------------------------------------

create table if not exists privado.links_de_chamar (
  codigo text primary key check (codigo ~ '^[0-9a-f]{24}$'),
  anuncio_id uuid not null,
  -- quem se candidatou
  perfil_id uuid not null,
  -- quem toca: a pessoa chama quem publicou; a empresa chama a pessoa
  lado text not null check (lado in ('pessoa', 'empresa')),
  -- lembrete (o aviso 'chamar_empresa'); ainda_nao (a pessoa disse que a empresa não respondeu); ainda_espera (o aviso
  -- de quem publicou)
  origem text not null check (origem in ('lembrete', 'ainda_nao', 'ainda_espera')),
  criado_em timestamptz not null default now(),
  vence_em timestamptz not null default now() + interval '14 days',
  toques integer not null default 0,
  primeiro_toque_em timestamptz,
  ultimo_toque_em timestamptz,
  -- o navegador do último toque (para conferir se não foi um leitor de link)
  agente text,
  unique (anuncio_id, perfil_id, lado, origem),
  foreign key (anuncio_id, perfil_id) references public.curtidas (anuncio_id, perfil_id) on delete cascade
);
create index if not exists links_de_chamar_criado_idx on privado.links_de_chamar (criado_em);
alter table privado.links_de_chamar enable row level security;
revoke all on privado.links_de_chamar from public, anon, authenticated;

-- O código da candidatura, do lado e da origem (o mesmo de antes, com o prazo renovado)
create or replace function privado.link_de_chamar(p_anuncio uuid, p_perfil uuid, p_lado text, p_origem text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v text;
begin
  update privado.links_de_chamar l
     set vence_em = greatest(l.vence_em, now() + interval '14 days')
   where l.anuncio_id = p_anuncio and l.perfil_id = p_perfil and l.lado = p_lado and l.origem = p_origem
  returning l.codigo into v;
  if v is null then
    insert into privado.links_de_chamar (codigo, anuncio_id, perfil_id, lado, origem)
    values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 24), p_anuncio, p_perfil, p_lado, p_origem)
    on conflict (anuncio_id, perfil_id, lado, origem)
      do update set vence_em = greatest(links_de_chamar.vence_em, now() + interval '14 days')
    returning codigo into v;
  end if;
  return v;
end
$$;
revoke execute on function privado.link_de_chamar(uuid, uuid, text, text) from public;

-- O WhatsApp do outro lado, se a candidatura deixa chamar: em match, a vaga no Publike (nem removida nem em análise),
-- a conta do outro lado não suspensa e, para a pessoa chamar quem publicou, a vaga que não é só pelo chat
create or replace function privado.whatsapp_para_chamar(p_anuncio uuid, p_perfil uuid, p_lado text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(ct.whatsapp), '')
    from public.curtidas c
    join public.anuncios a on a.id = c.anuncio_id
    join public.contatos ct on ct.perfil_id = case when p_lado = 'pessoa' then a.autor_id else c.perfil_id end
    join public.perfis p on p.id = ct.perfil_id
   where c.anuncio_id = p_anuncio and c.perfil_id = p_perfil and c.status = 'match'
     and a.status not in ('removido', 'em_analise')
     and c.perfil_id <> a.autor_id
     and (p_lado = 'empresa' or a.contato_por <> 'chat')
     and (p.suspenso_ate is null or p.suspenso_ate <= now())
$$;
revoke execute on function privado.whatsapp_para_chamar(uuid, uuid, text) from public;

-- A rota /ir/<código>: o número e o que vai na mensagem. Com p_tocar (um navegador de verdade abriu), conta o toque.
create or replace function public.servidor_link_de_chamar(p_chave text, p_codigo text, p_tocar boolean default false,
                                                          p_agente text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  l privado.links_de_chamar;
  v_numero text;
  v_o_que text;
  r record;
begin
  perform privado.exigir_servidor(p_chave);
  if coalesce(p_codigo, '') !~ '^[0-9a-f]{24}$' then
    return jsonb_build_object('ok', false, 'motivo', 'nao_existe');
  end if;
  select * into l from privado.links_de_chamar x where x.codigo = p_codigo;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'nao_existe');
  end if;
  if l.vence_em < now() then
    return jsonb_build_object('ok', false, 'motivo', 'venceu', 'lado', l.lado, 'anuncio_id', l.anuncio_id,
                              'perfil_id', l.perfil_id);
  end if;
  v_numero := privado.whatsapp_para_chamar(l.anuncio_id, l.perfil_id, l.lado);
  if v_numero is null then
    return jsonb_build_object('ok', false, 'motivo', 'fechado', 'lado', l.lado, 'anuncio_id', l.anuncio_id,
                              'perfil_id', l.perfil_id);
  end if;
  select a.titulo, a.tipo,
         case when a.contratante_confidencial then null
              else coalesce(nullif(btrim(a.contratante), ''), pa.nome) end as empresa,
         pp.nome as pessoa,
         exists (select 1 from public.curriculo_na_vitrine v where v.perfil_id = l.perfil_id) as com_curriculo
    into r
    from public.anuncios a
    join public.perfis pa on pa.id = a.autor_id
    join public.perfis pp on pp.id = l.perfil_id
   where a.id = l.anuncio_id;
  if coalesce(p_tocar, false) then
    update privado.links_de_chamar x
       set toques = x.toques + 1, primeiro_toque_em = coalesce(x.primeiro_toque_em, now()), ultimo_toque_em = now(),
           agente = left(nullif(btrim(p_agente), ''), 200)
     where x.codigo = l.codigo;
    -- o toque fica no histórico da candidatura, como o do botão do site (um por hora de cada lado)
    v_o_que := case l.lado when 'pessoa' then 'contato_pessoa:whatsapp' else 'contato:whatsapp' end;
    if not exists (select 1 from privado.historico_etapas h
                    where h.anuncio_id = l.anuncio_id and h.perfil_id = l.perfil_id
                      and h.o_que = v_o_que and h.em > now() - interval '1 hour') then
      insert into privado.historico_etapas (anuncio_id, perfil_id, o_que) values (l.anuncio_id, l.perfil_id, v_o_que);
    end if;
  end if;
  return jsonb_build_object(
    'ok', true, 'lado', l.lado, 'origem', l.origem, 'numero', v_numero,
    'anuncio_id', l.anuncio_id, 'perfil_id', l.perfil_id, 'titulo', r.titulo, 'servico', r.tipo = 'servico',
    'empresa', r.empresa, 'pessoa', r.pessoa, 'com_curriculo', coalesce(r.com_curriculo, false));
end
$$;
revoke execute on function public.servidor_link_de_chamar(text, text, boolean, text) from public;
-- o site usa a chave pública com a chave do servidor (como as outras funções do servidor)
grant execute on function public.servidor_link_de_chamar(text, text, boolean, text) to anon, authenticated, service_role;

-- O "Ainda não" no site: o link para a própria pessoa chamar de novo (null se a candidatura não deixa)
create or replace function public.meu_link_de_chamar(p_anuncio uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  conta uuid := (select public.conta_atual());
begin
  if conta is null or p_anuncio is null or privado.whatsapp_para_chamar(p_anuncio, conta, 'pessoa') is null then
    return null;
  end if;
  return '/ir/' || privado.link_de_chamar(p_anuncio, conta, 'pessoa', 'ainda_nao');
end
$$;
revoke execute on function public.meu_link_de_chamar(uuid) from public, anon;
grant execute on function public.meu_link_de_chamar(uuid) to authenticated;

-- 2. O aviso novo 'chamar_empresa' (grupo "Andamento das candidaturas"; sino, celular, e-mail e WhatsApp) -------------

do $$
declare
  d text;
  f text;
  t text;
  antes text;
begin
  select pg_get_constraintdef(c.oid) into d from pg_constraint c
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  if strpos(d, '''chamar_empresa''') = 0 then
    if strpos(d, '''vaga_encerrada''::text') = 0 then
      raise exception 'notificacoes_tipo_check sem vaga_encerrada: %', d;
    end if;
    d := replace(d, '''vaga_encerrada''::text', '''vaga_encerrada''::text, ''chamar_empresa''::text');
    alter table public.notificacoes drop constraint notificacoes_tipo_check;
    execute 'alter table public.notificacoes add constraint notificacoes_tipo_check ' || d;
  end if;

  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''chamar_empresa''') = 0 then
    antes := f;
    f := replace(f, '''vaga_suspensa'', ''vaga_encerrada'') then ''andamento''',
                 '''vaga_suspensa'', ''vaga_encerrada'', ''chamar_empresa'') then ''andamento''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista do andamento';
    end if;
    execute f;
  end if;

  f := pg_get_functiondef('privado.notificacao_por_email()'::regprocedure);
  if strpos(f, '''chamar_empresa''') = 0 then
    if array_length(string_to_array(f, '''curriculo_semana'', ''vaga_combina'','), 1) <> 2 then
      raise exception 'privado.notificacao_por_email mudou: a lista do motivo não está como antes';
    end if;
    f := replace(f, '''curriculo_semana'', ''vaga_combina'',', '''curriculo_semana'', ''vaga_combina'', ''chamar_empresa'',');
    antes := f;
    f := replace(f, 'when ''vaga_combina'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)',
                 'when ''vaga_combina'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)'
                 || chr(10) || '                 when ''chamar_empresa'' then coalesce(new.link, ''/anuncio/'' || new.anuncio_id)');
    if f = antes then
      raise exception 'privado.notificacao_por_email mudou: não achei o caminho do vaga_combina';
    end if;
    execute f;
  end if;

  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if strpos(t, '''chamar_empresa''') = 0 then
    if strpos(t, '''vaga_encerrada''::text]') = 0 then
      raise exception 'notificacoes_para_celular mudou: %', t;
    end if;
    t := replace(t, '''vaga_encerrada''::text]', '''vaga_encerrada''::text, ''chamar_empresa''::text]');
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;

  -- o WhatsApp: o gatilho, as Preferências (dá para desligar) e a escolha dos avisos
  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_whatsapp';
  if strpos(t, '''chamar_empresa''') = 0 then
    if strpos(t, '''procura_na_regiao''::text]') = 0 then
      raise exception 'notificacoes_para_whatsapp mudou: %', t;
    end if;
    t := replace(t, '''procura_na_regiao''::text]', '''procura_na_regiao''::text, ''chamar_empresa''::text]');
    drop trigger notificacoes_para_whatsapp on public.notificacoes;
    execute t;
  end if;

  select pg_get_constraintdef(c.oid) into d from pg_constraint c
   where c.conrelid = 'privado.whatsapp_permissoes'::regclass and c.conname = 'whatsapp_permissoes_tipos_desligados_check';
  if d is not null and strpos(d, '''chamar_empresa''') = 0 then
    if strpos(d, '''procura_na_regiao''::text]') = 0 then
      raise exception 'whatsapp_permissoes_tipos_desligados_check mudou: %', d;
    end if;
    d := replace(d, '''procura_na_regiao''::text]', '''procura_na_regiao''::text, ''chamar_empresa''::text]');
    alter table privado.whatsapp_permissoes drop constraint whatsapp_permissoes_tipos_desligados_check;
    execute 'alter table privado.whatsapp_permissoes add constraint whatsapp_permissoes_tipos_desligados_check ' || d;
  end if;

  f := pg_get_functiondef('public.mudar_whatsapp_avisos(text[])'::regprocedure);
  if strpos(f, '''chamar_empresa''') = 0 then
    antes := f;
    f := replace(f, '''quem_contratou'', ''procura_na_regiao'']::text[]',
                 '''quem_contratou'', ''procura_na_regiao'', ''chamar_empresa'']::text[]');
    if f = antes then
      raise exception 'public.mudar_whatsapp_avisos mudou: não achei a lista dos avisos';
    end if;
    execute f;
  end if;
end
$$;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('chamar_empresa', 'usuarios', 56, 'Chame a empresa no WhatsApp',
     'Para quem deu match numa vaga de contato direto e ainda não chamou quem publicou: uma vez, 3 horas ou mais depois do match. O botão abre o WhatsApp da empresa com a mensagem pronta.',
     array['nome', 'titulo', 'motivo', 'link'],
     'Vaga “{{titulo}}”: chame a empresa no WhatsApp',
     E'Oi, {{nome}}.\n\n{{motivo}}',
     'Chamar no WhatsApp')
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

-- o "ainda espera" de quem publicou: o botão do e-mail passa a responder (no WhatsApp do candidato, pelo link)
update public.modelos_email m
   set botao = case when m.botao = m.botao_padrao then 'Responder' else m.botao end,
       botao_padrao = 'Responder'
 where m.chave = 'ainda_espera' and m.botao_padrao is distinct from 'Responder';

-- 3. O lembrete para quem deu match e não chamou ---------------------------------------------------------------------

create table if not exists privado.config_lembrete_chamar (
  id boolean primary key default true check (id),
  ligado boolean not null default true,
  -- o teto do dia (os lembretes do dia, de todo mundo)
  por_dia integer not null default 150 check (por_dia between 0 and 2000),
  -- quantas horas depois do match
  horas_depois integer not null default 3 check (horas_depois between 1 and 48),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into privado.config_lembrete_chamar (id) values (true) on conflict (id) do nothing;
alter table privado.config_lembrete_chamar enable row level security;
revoke all on privado.config_lembrete_chamar from public, anon, authenticated;

create table if not exists privado.lembretes_de_chamar (
  anuncio_id uuid not null,
  perfil_id uuid not null,
  codigo text,
  criado_em timestamptz not null default now(),
  primary key (anuncio_id, perfil_id),
  foreign key (anuncio_id, perfil_id) references public.curtidas (anuncio_id, perfil_id) on delete cascade
);
create index if not exists lembretes_de_chamar_pessoa_idx on privado.lembretes_de_chamar (perfil_id, criado_em);
create index if not exists lembretes_de_chamar_criado_idx on privado.lembretes_de_chamar (criado_em);
alter table privado.lembretes_de_chamar enable row level security;
revoke all on privado.lembretes_de_chamar from public, anon, authenticated;

-- O robô das filas: quem deu match de 3 horas a 3 dias atrás numa vaga de contato direto no ar e ninguém chamou.
-- p_agora: fora do horário também (os testes)
drop function if exists public.servidor_lembrar_de_chamar(text, integer);
create or replace function public.servidor_lembrar_de_chamar(p_chave text, p_limite integer default 50,
                                                             p_agora boolean default false)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  cfg privado.config_lembrete_chamar;
  hora integer := extract(hour from now() at time zone 'America/Sao_Paulo');
  dia integer := extract(isodow from now() at time zone 'America/Sao_Paulo');
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_feitos integer;
  v_codigo text;
  n integer := 0;
  r record;
begin
  perform privado.exigir_servidor(p_chave);
  select * into cfg from privado.config_lembrete_chamar c where c.id;
  if not found or not cfg.ligado then
    return 0;
  end if;
  -- das 9h às 19h, de segunda a sábado
  if not coalesce(p_agora, false) and (hora < 9 or hora >= 19 or dia = 7) then
    return 0;
  end if;
  select count(*) into v_feitos from privado.lembretes_de_chamar x where x.criado_em >= hoje;
  if v_feitos >= cfg.por_dia then
    return 0;
  end if;
  for r in
    select y.*
      from (
        -- de cada pessoa, o match mais novo
        select distinct on (c.perfil_id)
               c.anuncio_id, c.perfil_id, a.titulo, a.autor_id, coalesce(c.aceita_em, c.criado_em) as match_em,
               case when a.contratante_confidencial then null
                    else coalesce(nullif(btrim(a.contratante), ''), pa.nome) end as empresa,
               exists (select 1 from public.curriculo_na_vitrine v where v.perfil_id = c.perfil_id) as com_curriculo
          from public.curtidas c
          join public.anuncios a on a.id = c.anuncio_id
          join public.perfis pa on pa.id = a.autor_id
          join public.perfis pp on pp.id = c.perfil_id
         where c.status = 'match'
           and coalesce(c.aceita_em, c.criado_em) between now() - interval '3 days'
                                                       and now() - make_interval(hours => cfg.horas_depois)
           and a.tipo = 'vaga' and a.status = 'ativo' and (a.expira_em is null or a.expira_em > now())
           and coalesce(a.contato_direto, false) and a.contato_por <> 'chat'
           and c.perfil_id <> a.autor_id and pp.tipo = 'pessoa'
           and (pp.suspenso_ate is null or pp.suspenso_ate <= now())
           and privado.whatsapp_para_chamar(c.anuncio_id, c.perfil_id, 'pessoa') is not null
           -- uma vez por candidatura; um por pessoa por dia, até 3 na semana
           and not exists (select 1 from privado.lembretes_de_chamar x
                            where x.anuncio_id = c.anuncio_id and x.perfil_id = c.perfil_id)
           and not exists (select 1 from privado.lembretes_de_chamar x where x.perfil_id = c.perfil_id and x.criado_em >= hoje)
           and (select count(*) from privado.lembretes_de_chamar x
                 where x.perfil_id = c.perfil_id and x.criado_em > now() - interval '7 days') < 3
           -- ninguém chamou: nem a pessoa (o "agora não" não conta), nem quem publicou
           and not exists (select 1 from privado.historico_etapas h
                            where h.anuncio_id = c.anuncio_id and h.perfil_id = c.perfil_id
                              and (h.o_que like 'contato:%'
                                   or (h.o_que like 'contato_pessoa:%' and h.o_que <> 'contato_pessoa:descartou')))
           -- quem publicou já escreveu no chat do Publike depois do match
           and not exists (select 1 from public.mensagens m
                            where m.criado_em >= coalesce(c.aceita_em, c.criado_em) - interval '1 minute'
                              and coalesce(m.automatica, false) = false and m.autor_id <> c.perfil_id
                              and ((m.anuncio_id = c.anuncio_id and m.perfil_id = c.perfil_id)
                                   or m.conversa_id in (select cv.id from public.conversas cv
                                                         where (cv.conta_a = c.perfil_id and cv.conta_b = a.autor_id)
                                                            or (cv.conta_a = a.autor_id and cv.conta_b = c.perfil_id))))
           -- já andou: entrevista marcada, ou a etapa Entrevista, Contratado ou Não seguiu
           and not exists (select 1 from public.etapas_candidatos e
                            where e.anuncio_id = c.anuncio_id and e.perfil_id = c.perfil_id
                              and e.etapa in ('entrevista', 'contratado', 'nao_seguiu'))
           and not exists (select 1 from public.entrevistas e where e.anuncio_id = c.anuncio_id and e.perfil_id = c.perfil_id)
         order by c.perfil_id, coalesce(c.aceita_em, c.criado_em) desc
      ) y
     order by y.match_em desc
     limit least(greatest(coalesce(p_limite, 50), 1), cfg.por_dia - v_feitos)
  loop
    v_codigo := privado.link_de_chamar(r.anuncio_id, r.perfil_id, 'pessoa', 'lembrete');
    insert into privado.lembretes_de_chamar (anuncio_id, perfil_id, codigo)
    values (r.anuncio_id, r.perfil_id, v_codigo)
    on conflict (anuncio_id, perfil_id) do nothing;
    if not found then
      continue;
    end if;
    insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto, link)
    values (r.perfil_id, 'chamar_empresa', r.anuncio_id, r.autor_id,
            'Sobre a sua candidatura para a vaga “' || r.titulo || '”: ' || coalesce(r.empresa, 'a empresa')
            || ' recebe os candidatos direto no WhatsApp, e o contato já está liberado para você. Chame e se '
            || 'apresente: a mensagem já vai pronta'
            || case when r.com_curriculo then ', com o link do seu currículo.' else '.' end,
            '/ir/' || v_codigo);
    n := n + 1;
  end loop;
  return n;
end
$$;
revoke execute on function public.servidor_lembrar_de_chamar(text, integer, boolean) from public;
grant execute on function public.servidor_lembrar_de_chamar(text, integer, boolean) to anon, authenticated, service_role;

-- 4. O "Ainda não" ---------------------------------------------------------------------------------------------------

-- o aviso "ainda espera" de quem publicou: o link que abre o WhatsApp do candidato com a mensagem pronta
create or replace function privado.responder_se_respondeu_por(p_conta uuid, p_anuncio uuid, p_resposta text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  conta uuid := p_conta;
  x privado.te_respondeu;
  v_titulo text;
  v_autor uuid;
  v_nome text;
  v_codigo text;
begin
  if conta is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;
  if p_resposta is null or p_resposta not in ('sim', 'ainda_nao', 'desisti') then
    raise exception 'Resposta inválida.' using errcode = '22023';
  end if;
  select * into x from privado.te_respondeu t where t.anuncio_id = p_anuncio and t.perfil_id = conta for update;
  if not found then
    raise exception 'Não achamos essa vaga nas suas.' using errcode = 'P0002';
  end if;
  update privado.te_respondeu t
     set resposta = p_resposta, respondida_em = now(),
         proxima_pergunta_em = case when p_resposta = 'ainda_nao' then now() + interval '3 days' else t.proxima_pergunta_em end
   where t.anuncio_id = p_anuncio and t.perfil_id = conta;
  update public.notificacoes nt set lida = true
   where nt.destinatario_id = conta and nt.anuncio_id = p_anuncio and nt.tipo = 'te_respondeu';
  -- "Ainda não": quem publicou fica sabendo (no máximo um aviso a cada 3 dias por pessoa)
  if p_resposta = 'ainda_nao' and (x.empresa_avisada_em is null or x.empresa_avisada_em < now() - interval '3 days') then
    select a.titulo, a.autor_id into v_titulo, v_autor from public.anuncios a where a.id = p_anuncio;
    select p.nome into v_nome from public.perfis p where p.id = conta;
    if v_autor is not null and v_autor <> conta then
      -- com o WhatsApp do candidato liberado, o aviso abre a conversa com ele (migração 20271109120000)
      if privado.whatsapp_para_chamar(p_anuncio, conta, 'empresa') is not null then
        v_codigo := privado.link_de_chamar(p_anuncio, conta, 'empresa', 'ainda_espera');
      end if;
      delete from public.notificacoes nt
       where nt.destinatario_id = v_autor and nt.anuncio_id = p_anuncio and nt.ator_id = conta and nt.tipo = 'ainda_espera';
      insert into public.notificacoes (destinatario_id, tipo, anuncio_id, ator_id, texto, link)
      values (v_autor, 'ainda_espera', p_anuncio, conta,
              coalesce(privado.nome_da_conquista(v_nome), 'Uma pessoa') || ' ainda espera o seu retorno sobre a vaga “'
              || v_titulo || '”. Uma resposta rápida, mesmo que seja não, ajuda quem procura trabalho.'
              || case when v_codigo is not null then ' Toque para responder no WhatsApp: a mensagem já vai pronta.' else '' end,
              coalesce('/ir/' || v_codigo, '/painel/anuncio/' || p_anuncio || '/quadro?candidato=' || conta));
      update privado.te_respondeu t set empresa_avisada_em = now()
       where t.anuncio_id = p_anuncio and t.perfil_id = conta;
    end if;
  end if;
end
$$;

-- a resposta do "Ainda não" pelo WhatsApp: o link para chamar de novo, se a candidatura deixa
create or replace function privado.chamar_de_novo(p_perfil uuid, p_anuncio uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if privado.whatsapp_para_chamar(p_anuncio, p_perfil, 'pessoa') is null then
    return null;
  end if;
  return 'https://publike.org/ir/' || privado.link_de_chamar(p_anuncio, p_perfil, 'pessoa', 'ainda_nao');
end
$$;
revoke execute on function privado.chamar_de_novo(uuid, uuid) from public;

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_whatsapp_recebida(text, text, text, text, text)'::regprocedure);
  if strpos(f, 'privado.chamar_de_novo') = 0 then
    antes := f;
    f := replace(f,
      'when ''ainda_nao'' then ''Obrigado por contar. Avisamos a empresa que você ainda espera. Enquanto isso, veja vagas '''
      || chr(10) || '                                || ''parecidas perto de você: https://publike.org/anuncio/'' || f.anuncio_id || ''/parecidas''',
      'when ''ainda_nao'' then ''Obrigado por contar. Avisamos a empresa que você ainda espera. '''
      || chr(10) || '                                || coalesce(''Às vezes a mensagem se perde: vale chamar de novo, e a mensagem já vai pronta: '''
      || chr(10) || '                                            || privado.chamar_de_novo(f.conta_id, f.anuncio_id) || chr(10) || chr(10), '''')'
      || chr(10) || '                                || ''Enquanto isso, veja vagas parecidas perto de você: https://publike.org/anuncio/'''
      || chr(10) || '                                || f.anuncio_id || ''/parecidas''');
    if f = antes then
      raise exception 'public.servidor_whatsapp_recebida mudou: não achei a resposta do "Ainda não"';
    end if;
    execute f;
  end if;
end
$$;

-- 5. Admin › Retorno: quem chamou depois do match --------------------------------------------------------------------

-- Os matches de vaga de contato direto das últimas semanas (a semana começa na segunda, no horário de Goiânia): quem
-- tocou para chamar (a pessoa, quem publicou), quem ninguém chamou, os lembretes e o que veio depois deles, e os toques
-- nos links de um toque. "Chamou" é o toque no WhatsApp, no telefone ou no e-mail (no site ou no link): o que acontece
-- dentro do WhatsApp o Publike não vê.
create or replace function public.equipe_quem_chamou(p_semanas integer default 6)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_inicio timestamptz := (date_trunc('week', now() at time zone 'America/Sao_Paulo')
                           - make_interval(weeks => least(greatest(coalesce(p_semanas, 6), 1), 26) - 1))
                          at time zone 'America/Sao_Paulo';
  v_semanas jsonb;
  v_links jsonb;
  v_lembrete jsonb;
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike vê o retorno.' using errcode = '42501';
  end if;
  with m as (
    select c.anuncio_id, c.perfil_id, a.autor_id, coalesce(c.aceita_em, c.criado_em) as em
      from public.curtidas c
      join public.anuncios a on a.id = c.anuncio_id and a.tipo = 'vaga' and coalesce(a.contato_direto, false)
     where c.status = 'match' and coalesce(c.aceita_em, c.criado_em) >= v_inicio and c.perfil_id <> a.autor_id
  ), h as (
    select m.anuncio_id, m.perfil_id, m.em,
           date_trunc('week', m.em at time zone 'America/Sao_Paulo')::date as semana,
           bool_or(h.o_que like 'contato_pessoa:%' and h.o_que <> 'contato_pessoa:descartou') as pessoa,
           bool_or(h.o_que like 'contato_pessoa:%' and h.o_que <> 'contato_pessoa:descartou'
                   and h.em <= m.em + interval '15 minutes') as na_hora,
           bool_or(h.o_que like 'contato:%') as empresa,
           bool_or(h.o_que = 'contato_pessoa:descartou') as agora_nao
      from m
      left join privado.historico_etapas h on h.anuncio_id = m.anuncio_id and h.perfil_id = m.perfil_id
     group by 1, 2, 3, 4
  ), l as (
    select x.anuncio_id, x.perfil_id, x.criado_em
      from privado.lembretes_de_chamar x
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'semana', s.semana, 'matches', s.matches, 'pessoa', s.pessoa, 'na_hora', s.na_hora, 'empresa', s.empresa,
           'ninguem', s.ninguem, 'agora_nao', s.agora_nao, 'lembretes', s.lembretes,
           'chamou_depois', s.chamou_depois, 'respondeu_sim', s.respondeu_sim, 'ainda_nao', s.ainda_nao)
         order by s.semana desc), '[]'::jsonb)
    into v_semanas
    from (
      select h.semana, count(*) as matches,
             count(*) filter (where h.pessoa) as pessoa,
             count(*) filter (where h.na_hora) as na_hora,
             count(*) filter (where h.empresa) as empresa,
             count(*) filter (where not coalesce(h.pessoa, false) and not coalesce(h.empresa, false)) as ninguem,
             count(*) filter (where h.agora_nao and not coalesce(h.pessoa, false)) as agora_nao,
             count(l.anuncio_id) as lembretes,
             count(*) filter (where l.anuncio_id is not null and exists (
                 select 1 from privado.historico_etapas hh
                  where hh.anuncio_id = h.anuncio_id and hh.perfil_id = h.perfil_id and hh.em >= l.criado_em
                    and hh.o_que like 'contato_pessoa:%' and hh.o_que <> 'contato_pessoa:descartou')) as chamou_depois,
             count(*) filter (where t.resposta = 'sim') as respondeu_sim,
             count(*) filter (where t.resposta = 'ainda_nao') as ainda_nao
        from h
        left join l on l.anuncio_id = h.anuncio_id and l.perfil_id = h.perfil_id
        left join privado.te_respondeu t on t.anuncio_id = h.anuncio_id and t.perfil_id = h.perfil_id
       group by h.semana
    ) s;

  select coalesce(jsonb_agg(jsonb_build_object('origem', z.origem, 'links', z.links, 'tocados', z.tocados,
                                               'toques', z.toques) order by z.origem), '[]'::jsonb)
    into v_links
    from (
      select k.origem, count(*) as links, count(*) filter (where k.toques > 0) as tocados, coalesce(sum(k.toques), 0) as toques
        from privado.links_de_chamar k
       where k.criado_em >= v_inicio
       group by k.origem
    ) z;

  select jsonb_build_object('ligado', c.ligado, 'por_dia', c.por_dia, 'horas_depois', c.horas_depois,
           'hoje', (select count(*) from privado.lembretes_de_chamar x
                     where x.criado_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'))
    into v_lembrete
    from privado.config_lembrete_chamar c where c.id;

  return jsonb_build_object('semanas', v_semanas, 'links', v_links, 'lembrete', v_lembrete);
end
$$;
revoke execute on function public.equipe_quem_chamou(integer) from public, anon;
grant execute on function public.equipe_quem_chamou(integer) to authenticated, service_role;

-- Liga e desliga o lembrete (Admin › Retorno; só a equipe)
create or replace function public.equipe_lembrete_chamar(p_ligado boolean, p_por_dia integer default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike muda o lembrete.' using errcode = '42501';
  end if;
  if p_por_dia is not null and (p_por_dia < 0 or p_por_dia > 2000) then
    raise exception 'O teto do dia vai de 0 a 2000.' using errcode = '22023';
  end if;
  update privado.config_lembrete_chamar c
     set ligado = coalesce(p_ligado, c.ligado), por_dia = coalesce(p_por_dia, c.por_dia),
         atualizado_em = now(), atualizado_por = (select auth.uid())
   where c.id;
end
$$;
revoke execute on function public.equipe_lembrete_chamar(boolean, integer) from public, anon;
grant execute on function public.equipe_lembrete_chamar(boolean, integer) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271109120000_quem_chama_primeiro');
