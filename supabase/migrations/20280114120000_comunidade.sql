-- A comunidade do Publike (14/12/2026; claude/plano-comunidade.md, passo 3). Marcelo: "crie a comunidade dentro do
-- Publike, só precisamos pensar o que entregar para essas pessoas"; escolheu "Referências e equipe" para responder e,
-- vendo as telas (quadro "Comunidade Publike: telas"), "Parece legal".
-- - Uma comunidade só, com as 16 áreas do Desafio como filtro (e "geral", para o que vale para todas): perguntas de
--   trabalho respondidas por quem é da área. Em 30 dias, só 11 das 1.209 pessoas que procuram trabalho postaram: a
--   comunidade é feita para quem lê, e a conversa fica com quem tem o que dizer.
-- - Quem pergunta não aparece. Quem responde: as Referências da área (2 anos ou mais nela, pelo currículo:
--   privado.desafio_eh_referencia) e a equipe (Admin › Comunidade). A IA revisa cada pergunta e cada resposta.
-- - A comunidade mostra só as perguntas respondidas; quem perguntou vê a dela esperando; as Referências veem as da
--   área para responder.
-- - As perguntas sugeridas (as dúvidas que aparecem no WhatsApp: golpe, direitos, escala, primeiro emprego, entrevista)
--   vêm com a resposta da equipe e só vão ao ar quando a equipe aprova.
-- - O aviso "comunidade_resposta" (sino, celular e e-mail) para quem perguntou, quando sai a primeira resposta.
-- - A contagem de quem abre a comunidade (privado.visitas_tela), como a do Desafio, para saber se vale a pena.

-- 1. As tabelas -----------------------------------------------------------------------------------------------------

create table if not exists privado.comunidade_perguntas (
  id uuid primary key default gen_random_uuid(),
  -- quem perguntou (nunca aparece); null: a equipe sugeriu, ou a conta foi apagada
  autor_id uuid references public.perfis (id) on delete set null,
  area text not null check (area in ('geral', 'atendimento', 'cozinha', 'dp', 'vendas', 'saude', 'tecnologia',
                                      'logistica', 'producao', 'financas', 'administrativo', 'limpeza', 'beleza',
                                      'manutencao', 'portaria', 'marketing', 'rh')),
  -- o assunto, quando a pergunta vale para todas as áreas (a etiqueta no cartão)
  tema text check (tema in ('golpe', 'direitos', 'curriculo', 'entrevista', 'primeiro_emprego', 'horario')),
  texto text not null check (char_length(btrim(texto)) between 10 and 300),
  -- sugerida: a equipe escreveu e falta aprovar; pendente: a IA ainda não revisou; no_ar: as Referências respondem, e
  -- aparece com a primeira resposta; retida: a IA segurou, a equipe olha; removida: fora
  estado text not null default 'pendente' check (estado in ('sugerida', 'pendente', 'no_ar', 'retida', 'removida')),
  motivo text,
  criada_em timestamptz not null default now(),
  respondida_em timestamptz
);
create index if not exists comunidade_perguntas_no_ar
  on privado.comunidade_perguntas (area, respondida_em desc) where estado = 'no_ar';
create index if not exists comunidade_perguntas_autor on privado.comunidade_perguntas (autor_id, criada_em desc);
create index if not exists comunidade_perguntas_estado on privado.comunidade_perguntas (estado, criada_em);
alter table privado.comunidade_perguntas enable row level security;
revoke all on privado.comunidade_perguntas from public, anon, authenticated;

create table if not exists privado.comunidade_respostas (
  id uuid primary key default gen_random_uuid(),
  pergunta_id uuid not null references privado.comunidade_perguntas (id) on delete cascade,
  -- quem respondeu; a resposta da equipe pode não ter (a sugerida)
  autor_id uuid references public.perfis (id) on delete cascade,
  da_equipe boolean not null default false,
  texto text not null check (char_length(btrim(texto)) between 10 and 1200),
  estado text not null default 'pendente' check (estado in ('pendente', 'publicada', 'retida', 'removida')),
  motivo text,
  criada_em timestamptz not null default now(),
  check (da_equipe or autor_id is not null)
);
-- uma resposta por pessoa em cada pergunta
create unique index if not exists comunidade_respostas_uma_por_pessoa
  on privado.comunidade_respostas (pergunta_id, autor_id) where autor_id is not null and estado <> 'removida';
create index if not exists comunidade_respostas_pergunta on privado.comunidade_respostas (pergunta_id, estado);
create index if not exists comunidade_respostas_estado on privado.comunidade_respostas (estado, criada_em);
alter table privado.comunidade_respostas enable row level security;
revoke all on privado.comunidade_respostas from public, anon, authenticated;

-- o "Ajudou" de cada pessoa numa resposta
create table if not exists privado.comunidade_ajudou (
  resposta_id uuid not null references privado.comunidade_respostas (id) on delete cascade,
  perfil_id uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (resposta_id, perfil_id)
);
alter table privado.comunidade_ajudou enable row level security;
revoke all on privado.comunidade_ajudou from public, anon, authenticated;

-- 2. Os limites por dia (privado.conferir_limite) e o aviso novo ---------------------------------------------------

do $$
declare
  d text;
  t text;
begin
  select pg_get_constraintdef(c.oid) into d from pg_constraint c
   where c.conrelid = 'privado.limites_uso'::regclass and c.conname = 'limites_uso_acao_check';
  if strpos(d, '''comunidade_pergunta''') = 0 then
    if strpos(d, '''pergunta_continua''::text') = 0 then
      raise exception 'limites_uso_acao_check mudou: %', d;
    end if;
    d := replace(d, '''pergunta_continua''::text',
                 '''pergunta_continua''::text, ''comunidade_pergunta''::text, ''comunidade_resposta''::text');
    alter table privado.limites_uso drop constraint limites_uso_acao_check;
    execute 'alter table privado.limites_uso add constraint limites_uso_acao_check ' || d;
  end if;

  -- o aviso de resposta: no sino e no celular; o e-mail sai pela privado.comunidade_resposta_publicada
  select pg_get_constraintdef(c.oid) into t from pg_constraint c
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  if strpos(t, '''comunidade_resposta''') = 0 then
    if strpos(t, '''vaga_parada''::text') = 0 then
      raise exception 'notificacoes_tipo_check sem vaga_parada: %', t;
    end if;
    t := replace(t, '''vaga_parada''::text', '''vaga_parada''::text, ''comunidade_resposta''::text');
    alter table public.notificacoes drop constraint notificacoes_tipo_check;
    execute 'alter table public.notificacoes add constraint notificacoes_tipo_check ' || t;
  end if;

  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_por_email';
  if strpos(t, '''comunidade_resposta''') = 0 then
    if strpos(t, 'new.tipo <> ALL (ARRAY[''vaga_parada''::text') = 0 then
      raise exception 'notificacoes_por_email mudou: %', t;
    end if;
    t := replace(t, 'new.tipo <> ALL (ARRAY[''vaga_parada''::text',
                 'new.tipo <> ALL (ARRAY[''comunidade_resposta''::text, ''vaga_parada''::text');
    drop trigger notificacoes_por_email on public.notificacoes;
    execute t;
  end if;

  select pg_get_triggerdef(g.oid) into t from pg_trigger g
   where g.tgrelid = 'public.notificacoes'::regclass and g.tgname = 'notificacoes_para_celular';
  if strpos(t, '''comunidade_resposta''') = 0 then
    if strpos(t, '''vaga_parada''::text]') = 0 then
      raise exception 'notificacoes_para_celular mudou: %', t;
    end if;
    t := replace(t, '''vaga_parada''::text]', '''vaga_parada''::text, ''comunidade_resposta''::text]');
    drop trigger notificacoes_para_celular on public.notificacoes;
    execute t;
  end if;
end
$$;

-- o modelo do e-mail (Admin › E-mails)
insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('comunidade_resposta', 'usuarios', 6, 'Resposta na comunidade',
     'Para quem fez uma pergunta na comunidade: saiu a primeira resposta (de uma Referência da área ou da equipe). Uma vez por pergunta.',
     array['nome', 'motivo', 'link'],
     'Responderam a sua pergunta',
     E'Oi, {{nome}}.\n\n{{motivo}}',
     'Ver a resposta')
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

-- 3. As peças de dentro ---------------------------------------------------------------------------------------------

-- O texto limpo (espaços juntos) e sem contato: a comunidade é para ensinar, não para chamar para fora.
create or replace function privado.comunidade_texto(p_texto text, p_min integer, p_max integer, p_o_que text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(regexp_replace(coalesce(p_texto, ''), '\s+', ' ', 'g'));
begin
  if char_length(v) < p_min or char_length(v) > p_max then
    raise exception '% vai de % a % letras.', p_o_que, p_min, p_max using errcode = '22023';
  end if;
  if v ~* '(https?://|www\.|@[a-z0-9-]+\.|[0-9][0-9 ().-]{7,}[0-9])' then
    raise exception '% não pode ter telefone, e-mail nem link.', p_o_que using errcode = '22023';
  end if;
  return v;
end
$$;

-- Quem pode responder a pergunta: a Referência da área (de qualquer área, na pergunta geral) e a equipe.
create or replace function privado.comunidade_pode_responder(p_perfil uuid, p_area text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_perfil is not null
     and (privado.desafio_da_equipe()
          or (p_area = 'geral' and exists (select 1 from privado.desafio_meses_por_funcao(p_perfil) m where m.meses >= 24))
          or privado.desafio_eh_referencia(p_perfil, p_area))
$$;

-- Os meses de quem respondeu na área da pergunta (na geral, a área em que tem mais tempo), para o "N anos na função".
create or replace function privado.comunidade_meses(p_perfil uuid, p_area text)
returns table (funcao text, meses integer)
language sql
stable
set search_path = ''
as $$
  select m.funcao, m.meses
    from privado.desafio_meses_por_funcao(p_perfil) m
   where m.meses >= 24 and (p_area = 'geral' or m.funcao = p_area)
   order by m.meses desc
   limit 1
$$;

-- A resposta foi publicada: a pergunta fica respondida e, na primeira, quem perguntou recebe o aviso (sino, celular e
-- e-mail), uma vez por pergunta.
create or replace function privado.comunidade_resposta_publicada(p_resposta uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r privado.comunidade_respostas;
  p privado.comunidade_perguntas;
  v_aviso text;
begin
  select * into r from privado.comunidade_respostas where id = p_resposta and estado = 'publicada';
  if r.id is null then
    return;
  end if;
  select * into p from privado.comunidade_perguntas where id = r.pergunta_id;
  if p.respondida_em is not null then
    return;
  end if;
  update privado.comunidade_perguntas set respondida_em = now() where id = p.id;
  if p.autor_id is null or p.autor_id = r.autor_id or p.estado <> 'no_ar' then
    return;
  end if;
  v_aviso := 'Responderam a sua pergunta na comunidade: "' || left(p.texto, 120)
             || case when char_length(p.texto) > 120 then '…' else '' end || '"';
  insert into public.notificacoes (destinatario_id, tipo, texto, link)
  values (p.autor_id, 'comunidade_resposta', v_aviso, '/comunidade/' || p.id);
  perform privado.enfileirar_email(p.autor_id, 'comunidade_resposta', jsonb_build_object(
    'quem', 'Publike', 'titulo', '', 'motivo', v_aviso, 'depois', '', 'caminho', '/comunidade/' || p.id));
end
$$;

-- 4. O que o site lê e faz ------------------------------------------------------------------------------------------

-- As perguntas respondidas (as da área e as gerais; sem área, todas), da resposta mais nova para a mais velha, com
-- quem respondeu primeiro. Aberta a quem não entrou.
create or replace function public.comunidade_perguntas(p_area text default null, p_limite integer default 30)
returns table (id uuid, area text, tema text, texto text, respondida_em timestamptz, respostas integer,
               quem text, da_equipe boolean, funcao text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.area, p.tema, p.texto, p.respondida_em,
         (select count(*)::integer from privado.comunidade_respostas r
           where r.pergunta_id = p.id and r.estado = 'publicada'),
         case when pr.da_equipe then 'Equipe Publike' else privado.nome_curto(pe.nome) end,
         pr.da_equipe,
         case when pr.da_equipe then null else (select m.funcao from privado.comunidade_meses(pr.autor_id, p.area) m) end
    from privado.comunidade_perguntas p
    cross join lateral (select r.* from privado.comunidade_respostas r
                         where r.pergunta_id = p.id and r.estado = 'publicada'
                         order by r.da_equipe, r.criada_em limit 1) pr
    left join public.perfis pe on pe.id = pr.autor_id
   where p.estado = 'no_ar'
     and (nullif(btrim(coalesce(p_area, '')), '') is null or p.area in (p_area, 'geral'))
   order by (p.area = coalesce(nullif(btrim(coalesce(p_area, '')), ''), p.area)) desc, p.respondida_em desc
   limit least(greatest(coalesce(p_limite, 30), 1), 100)
$$;
revoke all on function public.comunidade_perguntas(text, integer) from public;
grant execute on function public.comunidade_perguntas(text, integer) to anon, authenticated;

-- Uma pergunta, com as respostas publicadas. Aberta a quem não entrou quando já tem resposta; quem perguntou vê a
-- dela em qualquer estado (menos removida); a Referência da área vê a que espera resposta, para responder.
create or replace function public.comunidade_pergunta(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  p privado.comunidade_perguntas;
  v_minha boolean;
  v_pode boolean;
  v_respostas jsonb;
begin
  select * into p from privado.comunidade_perguntas where id = p_id;
  if p.id is null or p.estado = 'removida' then
    return null;
  end if;
  v_minha := v_eu is not null and p.autor_id = v_eu;
  v_pode := p.estado = 'no_ar' and not v_minha and privado.comunidade_pode_responder(v_eu, p.area)
            and not exists (select 1 from privado.comunidade_respostas r
                             where r.pergunta_id = p.id and r.autor_id = v_eu and r.estado <> 'removida');
  if not v_minha and not privado.desafio_da_equipe()
     and not (p.estado = 'no_ar' and (p.respondida_em is not null or privado.comunidade_pode_responder(v_eu, p.area))) then
    return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id,
           'texto', r.texto,
           'da_equipe', r.da_equipe,
           'quem', case when r.da_equipe then 'Equipe Publike' else privado.nome_curto(pe.nome) end,
           'funcao', m.funcao,
           'meses', m.meses,
           'ajudou', (select count(*) from privado.comunidade_ajudou a where a.resposta_id = r.id),
           'eu_ajudei', v_eu is not null and exists (select 1 from privado.comunidade_ajudou a
                                                      where a.resposta_id = r.id and a.perfil_id = v_eu),
           'minha', v_eu is not null and r.autor_id = v_eu,
           'estado', r.estado,
           'criada_em', r.criada_em)
           order by r.da_equipe, r.criada_em), '[]'::jsonb)
    into v_respostas
    from privado.comunidade_respostas r
    left join public.perfis pe on pe.id = r.autor_id
    left join lateral (select x.funcao, x.meses from privado.comunidade_meses(r.autor_id, p.area) x) m
      on not r.da_equipe
   where r.pergunta_id = p.id
     and (r.estado = 'publicada' or (v_eu is not null and r.autor_id = v_eu and r.estado in ('pendente', 'retida')));
  return jsonb_build_object(
    'id', p.id, 'area', p.area, 'tema', p.tema, 'texto', p.texto, 'estado', p.estado,
    'criada_em', p.criada_em, 'respondida_em', p.respondida_em,
    'minha', v_minha, 'posso_responder', v_pode, 'respostas', v_respostas);
end
$$;
revoke all on function public.comunidade_pergunta(uuid) from public;
grant execute on function public.comunidade_pergunta(uuid) to anon, authenticated;

-- Fazer uma pergunta: até 3 por dia; a IA revisa antes de as Referências verem.
create or replace function public.comunidade_fazer_pergunta(p_area text, p_texto text, p_tema text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  v_texto text;
  v_id uuid;
begin
  if v_eu is null then
    raise exception 'Entre para fazer uma pergunta.' using errcode = '42501';
  end if;
  if p_area is null or p_area not in ('geral', 'atendimento', 'cozinha', 'dp', 'vendas', 'saude', 'tecnologia',
                                      'logistica', 'producao', 'financas', 'administrativo', 'limpeza', 'beleza',
                                      'manutencao', 'portaria', 'marketing', 'rh') then
    raise exception 'Escolha a área da pergunta.' using errcode = '22023';
  end if;
  v_texto := privado.comunidade_texto(p_texto, 10, 300, 'A pergunta');
  perform privado.conferir_limite('comunidade_pergunta', 3, 'Você já fez 3 perguntas hoje. Amanhã dá para fazer mais.');
  insert into privado.comunidade_perguntas (autor_id, area, tema, texto)
  values (v_eu, p_area,
          case when p_tema in ('golpe', 'direitos', 'curriculo', 'entrevista', 'primeiro_emprego', 'horario')
               then p_tema end,
          v_texto)
  returning id into v_id;
  return v_id;
end
$$;
revoke all on function public.comunidade_fazer_pergunta(text, text, text) from public, anon;
grant execute on function public.comunidade_fazer_pergunta(text, text, text) to authenticated;

-- Responder: só a Referência da área (e a equipe), uma vez por pergunta, até 10 por dia; a IA revisa antes de
-- aparecer. Quem é da equipe e não é Referência da área responde como "Equipe Publike", sem o nome, e a resposta vai
-- ao ar na hora.
create or replace function public.comunidade_responder(p_pergunta uuid, p_texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  p privado.comunidade_perguntas;
  v_texto text;
  v_referencia boolean;
  v_id uuid;
begin
  if v_eu is null then
    raise exception 'Entre para responder.' using errcode = '42501';
  end if;
  select * into p from privado.comunidade_perguntas where id = p_pergunta;
  if p.id is null or p.estado <> 'no_ar' then
    raise exception 'Pergunta não encontrada.' using errcode = 'P0002';
  end if;
  if p.autor_id = v_eu then
    raise exception 'Você não pode responder a própria pergunta.' using errcode = 'P0001';
  end if;
  v_referencia := (p.area = 'geral'
                   and exists (select 1 from privado.desafio_meses_por_funcao(v_eu) m where m.meses >= 24))
                  or privado.desafio_eh_referencia(v_eu, p.area);
  if not v_referencia and not privado.desafio_da_equipe() then
    raise exception 'Quem responde são as Referências: quem tem 2 anos ou mais na área, pelo currículo.'
      using errcode = '42501';
  end if;
  v_texto := privado.comunidade_texto(p_texto, 10, 1200, 'A resposta');
  perform privado.conferir_limite('comunidade_resposta', 10, 'Você já respondeu 10 perguntas hoje. Obrigado! Amanhã tem mais.');
  insert into privado.comunidade_respostas (pergunta_id, autor_id, da_equipe, texto, estado)
  values (p.id, v_eu, not v_referencia, v_texto, case when v_referencia then 'pendente' else 'publicada' end)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'Você já respondeu esta pergunta.' using errcode = '23505';
  end if;
  if not v_referencia then
    perform privado.comunidade_resposta_publicada(v_id);
  end if;
  return v_id;
end
$$;
revoke all on function public.comunidade_responder(uuid, text) from public, anon;
grant execute on function public.comunidade_responder(uuid, text) to authenticated;

-- "Ajudou": marca ou desmarca; não vale na própria resposta.
create or replace function public.comunidade_ajudou(p_resposta uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_eu uuid := (select auth.uid());
  r privado.comunidade_respostas;
  v_marcou boolean;
begin
  if v_eu is null then
    raise exception 'Entre para marcar que ajudou.' using errcode = '42501';
  end if;
  select * into r from privado.comunidade_respostas where id = p_resposta and estado = 'publicada';
  if r.id is null then
    raise exception 'Resposta não encontrada.' using errcode = 'P0002';
  end if;
  if r.autor_id = v_eu then
    raise exception 'A resposta é sua.' using errcode = 'P0001';
  end if;
  delete from privado.comunidade_ajudou where resposta_id = r.id and perfil_id = v_eu;
  v_marcou := not found;
  if v_marcou then
    insert into privado.comunidade_ajudou (resposta_id, perfil_id) values (r.id, v_eu);
  end if;
  return jsonb_build_object('ajudou', v_marcou,
                            'total', (select count(*) from privado.comunidade_ajudou a where a.resposta_id = r.id));
end
$$;
revoke all on function public.comunidade_ajudou(uuid) from public, anon;
grant execute on function public.comunidade_ajudou(uuid) to authenticated;

-- As perguntas de quem entrou (a que espera resposta aparece no alto da comunidade).
create or replace function public.comunidade_minhas_perguntas()
returns table (id uuid, area text, texto text, estado text, criada_em timestamptz, respostas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.area, p.texto, p.estado, p.criada_em,
         (select count(*)::integer from privado.comunidade_respostas r
           where r.pergunta_id = p.id and r.estado = 'publicada')
    from privado.comunidade_perguntas p
   where p.autor_id = (select auth.uid()) and p.estado <> 'removida'
   order by p.criada_em desc
   limit 20
$$;
revoke all on function public.comunidade_minhas_perguntas() from public, anon;
grant execute on function public.comunidade_minhas_perguntas() to authenticated;

-- Para a Referência: as perguntas das áreas dela que ela ainda não respondeu (as sem resposta primeiro).
create or replace function public.comunidade_para_responder(p_limite integer default 10)
returns table (id uuid, area text, tema text, texto text, criada_em timestamptz, respostas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.area, p.tema, p.texto, p.criada_em,
         (select count(*)::integer from privado.comunidade_respostas r
           where r.pergunta_id = p.id and r.estado = 'publicada') as n
    from privado.comunidade_perguntas p
   where p.estado = 'no_ar'
     and p.autor_id is distinct from (select auth.uid())
     and privado.comunidade_pode_responder((select auth.uid()), p.area)
     and not exists (select 1 from privado.comunidade_respostas r
                      where r.pergunta_id = p.id and r.autor_id = (select auth.uid()) and r.estado <> 'removida')
   order by (p.respondida_em is null) desc, p.criada_em desc
   limit least(greatest(coalesce(p_limite, 10), 1), 30)
$$;
revoke all on function public.comunidade_para_responder(integer) from public, anon;
grant execute on function public.comunidade_para_responder(integer) to authenticated;

-- 5. A revisão da IA (o servidor) ----------------------------------------------------------------------------------

create or replace function public.servidor_comunidade_item(p_chave text, p_tipo text, p_id uuid)
returns table (texto text, pergunta text, area text, estado text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  if p_tipo = 'pergunta' then
    return query select p.texto, p.texto, p.area, p.estado from privado.comunidade_perguntas p where p.id = p_id;
  elsif p_tipo = 'resposta' then
    return query select r.texto, p.texto, p.area, r.estado
                   from privado.comunidade_respostas r
                   join privado.comunidade_perguntas p on p.id = r.pergunta_id
                  where r.id = p_id;
  end if;
end
$$;
revoke all on function public.servidor_comunidade_item(text, text, uuid) from public;
grant execute on function public.servidor_comunidade_item(text, text, uuid) to anon, authenticated, service_role;

create or replace function public.servidor_comunidade_moderar(p_chave text, p_tipo text, p_id uuid, p_publicar boolean,
                                                              p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  if p_tipo = 'pergunta' then
    update privado.comunidade_perguntas
       set estado = case when p_publicar then 'no_ar' else 'retida' end, motivo = left(p_motivo, 300)
     where id = p_id and estado = 'pendente';
  elsif p_tipo = 'resposta' then
    update privado.comunidade_respostas
       set estado = case when p_publicar then 'publicada' else 'retida' end, motivo = left(p_motivo, 300)
     where id = p_id and estado = 'pendente';
    if p_publicar then
      perform privado.comunidade_resposta_publicada(p_id);
    end if;
  end if;
end
$$;
revoke all on function public.servidor_comunidade_moderar(text, text, uuid, boolean, text) from public;
grant execute on function public.servidor_comunidade_moderar(text, text, uuid, boolean, text)
  to anon, authenticated, service_role;

-- As perguntas respondidas para o atendimento do WhatsApp responder com elas (o título, a primeira resposta e a área).
create or replace function public.servidor_comunidade_respondidas(p_chave text, p_limite integer default 60)
returns table (id uuid, area text, texto text, resposta text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select p.id, p.area, p.texto,
           (select r.texto from privado.comunidade_respostas r
             where r.pergunta_id = p.id and r.estado = 'publicada'
             order by r.da_equipe desc, r.criada_em limit 1)
      from privado.comunidade_perguntas p
     where p.estado = 'no_ar' and p.respondida_em is not null
     order by p.respondida_em desc
     limit least(greatest(coalesce(p_limite, 60), 1), 120);
end
$$;
revoke all on function public.servidor_comunidade_respondidas(text, integer) from public;
grant execute on function public.servidor_comunidade_respondidas(text, integer) to anon, authenticated, service_role;

-- 6. Admin › Comunidade --------------------------------------------------------------------------------------------

create or replace function public.admin_comunidade()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_equipe();
  return jsonb_build_object(
    'perguntas', coalesce((
      select jsonb_agg(x order by x.ordem, x.criada_em desc)
        from (select p.id, p.area, p.tema, p.texto, p.estado, p.motivo, p.criada_em, p.respondida_em,
                     p.autor_id is null as da_equipe,
                     case p.estado when 'retida' then 0 when 'sugerida' then 1 when 'pendente' then 2
                                   when 'no_ar' then case when p.respondida_em is null then 3 else 4 end end as ordem,
                     coalesce((select jsonb_agg(jsonb_build_object(
                                 'id', r.id, 'texto', r.texto, 'estado', r.estado, 'motivo', r.motivo,
                                 'da_equipe', r.da_equipe,
                                 'quem', case when r.da_equipe then 'Equipe Publike' else privado.nome_curto(pe.nome) end,
                                 'ajudou', (select count(*) from privado.comunidade_ajudou a where a.resposta_id = r.id),
                                 'criada_em', r.criada_em) order by r.criada_em)
                                 from privado.comunidade_respostas r
                                 left join public.perfis pe on pe.id = r.autor_id
                                where r.pergunta_id = p.id and r.estado <> 'removida'), '[]'::jsonb) as respostas
                from privado.comunidade_perguntas p
               where p.estado <> 'removida'
               order by p.criada_em desc
               limit 300) x), '[]'::jsonb),
    'perguntas_7d', (select count(*) from privado.comunidade_perguntas p
                      where p.autor_id is not null and p.criada_em > now() - interval '7 days'),
    'respostas_7d', (select count(*) from privado.comunidade_respostas r
                      where not r.da_equipe and r.criada_em > now() - interval '7 days'),
    'ajudou_7d', (select count(*) from privado.comunidade_ajudou a where a.criado_em > now() - interval '7 days'));
end
$$;
revoke all on function public.admin_comunidade() from public, anon;
grant execute on function public.admin_comunidade() to authenticated;

-- Aprovar, reter ou tirar uma pergunta (e corrigir o texto, a área e o assunto). Aprovar uma sugerida publica a
-- resposta da equipe junto.
create or replace function public.admin_comunidade_pergunta(p_id uuid, p_estado text, p_texto text default null,
                                                            p_area text default null, p_tema text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p privado.comunidade_perguntas;
  r record;
begin
  perform privado.exigir_equipe();
  if p_estado not in ('no_ar', 'retida', 'removida') then
    raise exception 'Estado inválido.' using errcode = '22023';
  end if;
  select * into p from privado.comunidade_perguntas where id = p_id;
  if p.id is null then
    raise exception 'Pergunta não encontrada.' using errcode = 'P0002';
  end if;
  update privado.comunidade_perguntas
     set estado = p_estado,
         texto = case when btrim(coalesce(p_texto, '')) = '' then texto
                      else privado.comunidade_texto(p_texto, 10, 300, 'A pergunta') end,
         area = coalesce(nullif(btrim(coalesce(p_area, '')), ''), area),
         tema = case when p_tema is null then tema when p_tema = '' then null else p_tema end,
         motivo = case when p_estado = 'no_ar' then null else motivo end
   where id = p_id;
  if p_estado = 'no_ar' then
    -- a resposta da equipe que veio com a sugerida
    update privado.comunidade_respostas set estado = 'publicada'
     where pergunta_id = p_id and da_equipe and estado = 'pendente';
    for r in select x.id from privado.comunidade_respostas x
              where x.pergunta_id = p_id and x.estado = 'publicada' order by x.criada_em limit 1 loop
      perform privado.comunidade_resposta_publicada(r.id);
    end loop;
  end if;
end
$$;
revoke all on function public.admin_comunidade_pergunta(uuid, text, text, text, text) from public, anon;
grant execute on function public.admin_comunidade_pergunta(uuid, text, text, text, text) to authenticated;

-- A resposta da equipe: vai ao ar na hora (e a pergunta, se ainda não estava).
create or replace function public.admin_comunidade_responder(p_pergunta uuid, p_texto text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  p privado.comunidade_perguntas;
  v_id uuid;
begin
  perform privado.exigir_equipe();
  select * into p from privado.comunidade_perguntas where id = p_pergunta;
  if p.id is null or p.estado = 'removida' then
    raise exception 'Pergunta não encontrada.' using errcode = 'P0002';
  end if;
  insert into privado.comunidade_respostas (pergunta_id, autor_id, da_equipe, texto, estado)
  values (p.id, null, true, privado.comunidade_texto(p_texto, 10, 1200, 'A resposta'), 'publicada')
  returning id into v_id;
  if p.estado <> 'no_ar' then
    update privado.comunidade_perguntas set estado = 'no_ar', motivo = null where id = p.id;
  end if;
  perform privado.comunidade_resposta_publicada(v_id);
  return v_id;
end
$$;
revoke all on function public.admin_comunidade_responder(uuid, text) from public, anon;
grant execute on function public.admin_comunidade_responder(uuid, text) to authenticated;

-- Publicar, reter ou tirar uma resposta (e corrigir o texto).
create or replace function public.admin_comunidade_resposta(p_id uuid, p_estado text, p_texto text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_equipe();
  if p_estado not in ('publicada', 'retida', 'removida') then
    raise exception 'Estado inválido.' using errcode = '22023';
  end if;
  update privado.comunidade_respostas
     set estado = p_estado,
         texto = case when btrim(coalesce(p_texto, '')) = '' then texto
                      else privado.comunidade_texto(p_texto, 10, 1200, 'A resposta') end,
         motivo = case when p_estado = 'publicada' then null else motivo end
   where id = p_id;
  if not found then
    raise exception 'Resposta não encontrada.' using errcode = 'P0002';
  end if;
  if p_estado = 'publicada' then
    perform privado.comunidade_resposta_publicada(p_id);
  end if;
end
$$;
revoke all on function public.admin_comunidade_resposta(uuid, text, text) from public, anon;
grant execute on function public.admin_comunidade_resposta(uuid, text, text) to authenticated;

-- 7. As perguntas sugeridas (as dúvidas do WhatsApp), com a resposta da equipe; vão ao ar quando a equipe aprova ------

insert into privado.comunidade_perguntas (id, autor_id, area, tema, texto, estado, criada_em)
values
  ('c0de0001-0000-4000-8000-000000000001', null, 'geral', 'direitos',
   'Pedi demissão. Tenho direito ao seguro-desemprego?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000002', null, 'geral', 'golpe',
   'Pediram dinheiro pelo curso do Jovem Aprendiz. É normal?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000003', null, 'cozinha', 'entrevista',
   'Como é a entrevista para auxiliar de cozinha?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000004', null, 'geral', 'horario',
   'Como funciona a escala 12x36?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000005', null, 'geral', 'primeiro_emprego',
   'Nunca trabalhei de carteira assinada. O que coloco no currículo?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000006', null, 'geral', 'direitos',
   'O que é contrato de experiência?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000007', null, 'atendimento', null,
   'Precisa de experiência para ser operador de caixa?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000008', null, 'vendas', null,
   'Vendedor recebe comissão além do salário?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000009', null, 'saude', null,
   'Técnico de enfermagem precisa do registro no Coren para trabalhar?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000010', null, 'limpeza', 'direitos',
   'Diarista tem direito a carteira assinada?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000011', null, 'logistica', null,
   'Motorista entregador precisa de qual CNH?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000012', null, 'manutencao', null,
   'Servente de obras precisa de experiência?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000013', null, 'portaria', null,
   'Precisa de curso para ser vigilante?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000014', null, 'beleza', null,
   'Manicure trabalha de carteira ou por comissão?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000015', null, 'administrativo', null,
   'O que estudar para uma vaga de auxiliar administrativo?', 'sugerida', now()),
  ('c0de0001-0000-4000-8000-000000000016', null, 'geral', 'entrevista',
   'O que levar na entrevista de emprego?', 'sugerida', now())
on conflict (id) do nothing;

insert into privado.comunidade_respostas (id, pergunta_id, autor_id, da_equipe, texto, estado)
values
  ('c0de0002-0000-4000-8000-000000000001', 'c0de0001-0000-4000-8000-000000000001', null, true,
   'Não. O seguro-desemprego é para quem foi dispensado sem justa causa. Quem pede demissão recebe o saldo de salário, as férias (vencidas e proporcionais, com mais 1/3) e o 13º proporcional, mas não saca o FGTS nem recebe o seguro.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000002', 'c0de0001-0000-4000-8000-000000000002', null, true,
   'Não é normal. No Jovem Aprendiz de verdade, o curso não é cobrado do jovem. Vaga que pede Pix, taxa, uniforme ou exame pago para "garantir" o lugar é golpe: não pague e denuncie a vaga no Publike.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000003', 'c0de0001-0000-4000-8000-000000000003', null, true,
   'Costuma ser rápida e no próprio restaurante: perguntam onde você já trabalhou, o que sabe fazer e se pode no horário. Muitas cozinhas pedem um teste prático, preparando algo simples na hora. Vá de cabelo preso, unhas curtas e sem perfume forte, e leve o currículo.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000004', 'c0de0001-0000-4000-8000-000000000004', null, true,
   'Você trabalha 12 horas seguidas e descansa as 36 horas seguintes. É comum em hospital, portaria e segurança. No mês, são menos dias de trabalho, mas cada plantão é longo. A empresa precisa dar ou pagar o intervalo para a refeição.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000005', 'c0de0001-0000-4000-8000-000000000005', null, true,
   'Conte o que você já fez, mesmo sem carteira: bicos, ajuda no comércio da família, trabalho voluntário e cursos. Diga em uma ou duas frases o que fazia em cada um e os horários em que pode trabalhar. No Publike, dá para montar o currículo pelo WhatsApp, até por áudio.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000006', 'c0de0001-0000-4000-8000-000000000006', null, true,
   'É o começo do contrato com carteira, para os dois lados se conhecerem. Dura no máximo 90 dias e pode ser dividido em dois períodos, como 45 mais 45. É carteira assinada desde o primeiro dia, com salário, FGTS e INSS.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000007', 'c0de0001-0000-4000-8000-000000000007', null, true,
   'Nem sempre. Várias vagas de caixa aceitam quem está começando: o que mais pesa é atenção com o dinheiro, simpatia e fazer conta rápido. Se você já trabalhou com atendimento ou vendas, conte isso no currículo. Um curso grátis de atendimento também ajuda.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000008', 'c0de0001-0000-4000-8000-000000000008', null, true,
   'Depende da vaga: muitas pagam um salário fixo mais comissão sobre o que você vende. A vaga deve dizer o fixo e como é a comissão. Com carteira, mesmo quem ganha só comissão recebe pelo menos o salário mínimo no mês.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000009', 'c0de0001-0000-4000-8000-000000000009', null, true,
   'Sim. Para trabalhar como técnico ou auxiliar de enfermagem, é preciso ter o registro no Coren do estado (em Goiás, o Coren-GO). As vagas costumam pedir o número do registro no currículo.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000010', 'c0de0001-0000-4000-8000-000000000010', null, true,
   'Quem trabalha até 2 dias por semana na mesma casa é diarista, sem carteira. A partir de 3 dias por semana na mesma casa, é empregada doméstica e tem direito a carteira assinada (Lei Complementar 150, de 2015).',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000011', 'c0de0001-0000-4000-8000-000000000011', null, true,
   'Depende do veículo: moto pede a categoria A; carro e utilitário pequeno, a B; caminhão, a C ou maior. Quem dirige como trabalho precisa também da observação EAR (exerce atividade remunerada) na CNH.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000012', 'c0de0001-0000-4000-8000-000000000012', null, true,
   'Geralmente não: servente é a porta de entrada da obra, para ajudar o pedreiro a carregar material, fazer massa e limpar. A empresa precisa dar de graça os equipamentos de proteção, como bota, capacete e luvas.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000013', 'c0de0001-0000-4000-8000-000000000013', null, true,
   'Sim. O vigilante precisa do curso de formação, feito em escola autorizada pela Polícia Federal, e da reciclagem a cada 2 anos. Para porteiro e controlador de acesso, esse curso não é obrigatório.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000014', 'c0de0001-0000-4000-8000-000000000014', null, true,
   'Os dois existem. Muitos salões trabalham por parceria: a manicure fica com uma parte de cada atendimento, com contrato de parceria (a Lei do Salão Parceiro, de 2016). Outros contratam com carteira. A vaga precisa dizer como é.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000015', 'c0de0001-0000-4000-8000-000000000015', null, true,
   'Pacote Office, principalmente o Excel, digitação e atendimento por telefone e e-mail. Há cursos grátis com certificado, como os da Fundação Bradesco e do Sebrae, na página Cursos grátis do Publike. No currículo, ponha o nome do curso e onde fez.',
   'pendente'),
  ('c0de0002-0000-4000-8000-000000000016', 'c0de0001-0000-4000-8000-000000000016', null, true,
   'Um documento com foto, o currículo impresso ou no celular e uma caneta. Chegue uns 10 minutos antes. Se pedirem dinheiro para a entrevista, o exame ou o uniforme, é golpe: não pague.',
   'pendente')
on conflict (id) do nothing;

-- 8. Contar quem abre a comunidade, como o Desafio e o Descobrir (migração 20271219120000) -----------------------------

alter table privado.visitas_tela drop constraint if exists visitas_tela_tela_check;
alter table privado.visitas_tela add constraint visitas_tela_tela_check
  check (tela in ('desafio', 'descobrir', 'comunidade'));

create or replace function public.contar_visita_tela(p_tela text, p_ip text, p_navegador text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  s text;
begin
  if p_tela not in ('desafio', 'descobrir', 'comunidade') or coalesce(p_ip, '') = '' or length(p_ip) > 64 then
    return;
  end if;
  insert into privado.sorteio_acessos (dia) values (hoje) on conflict (dia) do nothing;
  select a.sorteio into s from privado.sorteio_acessos a where a.dia = hoje;
  -- trava contra enxurrada: um dia normal fica muito abaixo disso
  if (select count(*) from privado.visitas_tela v where v.dia = hoje and v.tela = p_tela) >= 50000 then
    return;
  end if;
  insert into privado.visitas_tela as v (dia, tela, visitante, com_conta)
  values (hoje, p_tela, sha256(convert_to(s || '|' || p_ip || '|' || left(coalesce(p_navegador, ''), 300), 'UTF8')),
          (select auth.uid()) is not null)
  on conflict (dia, tela, visitante) do update
    set vezes = least(v.vezes + 1, 1000),
        com_conta = v.com_conta or excluded.com_conta;
end
$$;
revoke execute on function public.contar_visita_tela(text, text, text) from public;
grant execute on function public.contar_visita_tela(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20280114120000_comunidade');
